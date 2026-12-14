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

const summaryChangeCount = count => Number.isSafeInteger(count) && count >= 0;

function summaryForgePanelSource(checkout) {
  if (!summaryRecord(checkout) || checkout.state !== 'ready' ||
      typeof checkout.checkout?.linked !== 'boolean') return null;
  return checkout.checkout.linked ? 'worktree' : 'branch';
}

function summaryPathName(value) {
  if (!summaryText(value)) return null;
  const name = value.replace(/[\\/]+$/, '').split(/[\\/]/).filter(Boolean).at(-1);
  return name || null;
}

function summaryForgePanelTitle(panel, checkout, source) {
  const repository = summaryText(panel.repository?.name) ? panel.repository.name
    : summaryPathName(panel.worktree?.created?.repositoryRoot) ?? summaryPathName(checkout.checkout.root);
  const branch = summaryText(checkout.checkout.branch) ? checkout.checkout.branch
    : summaryText(panel.worktree?.created?.branch) ? panel.worktree.created.branch : null;
  return { kind: source, title: [repository, branch].filter(Boolean).join(' · ') || null };
}

function decodeForgeSummaryPanel(panel) {
  if (!summaryRecord(panel) || !summaryRecord(panel.checkout)) return null;
  const source = summaryForgePanelSource(panel.checkout);
  if (panel.checkout.state === 'pending') return { state: 'pending', source: null, data: null };
  if (source === null) {
    return panel.checkout.state === 'none' || panel.checkout.state === 'failed'
      ? { state: 'unavailable', source: null, data: null } : null;
  }
  const context = summaryForgePanelTitle(panel, panel.checkout, source);
  const local = panel.local;
  if (local === null) return { state: 'ready', source, context, data: null };
  if (!summaryRecord(local) || !summaryText(local.base) || !Array.isArray(local.files)) return null;
  const files = [];
  let added = 0, deleted = 0;
  for (const [index, file] of local.files.entries()) {
    if (!summaryRecord(file) || !summaryText(file.path) || file.path.includes('\0') ||
        !summaryChangeCount(file.additions) || !summaryChangeCount(file.deletions) ||
        typeof file.binary !== 'boolean' ||
        !Number.isSafeInteger(added + file.additions) ||
        !Number.isSafeInteger(deleted + file.deletions)) return null;
    added += file.additions;
    deleted += file.deletions;
    files.push({
      index,
      path: file.path,
      display: file.path,
      added: file.additions,
      deleted: file.deletions,
      binary: file.binary
    });
  }
  return {
    state: 'ready',
    source,
    context,
    data: { base: local.base, files, total: files.length, added, deleted }
  };
}

function selectSummaryWorkspaceChange(chat) {
  let latest = null;
  for (const turn of chat?.timeline?.turnOrder ?? []) {
    if (!Number.isSafeInteger(turn) || turn < 1 || (latest && turn <= latest.turn)) continue;
    const seq = chat.timeline.turns.get(turn)?.data.get('deliverables')?.changes?.seq;
    if (Number.isSafeInteger(seq) && seq >= 0) latest = { turn, seq };
  }
  return latest;
}

function decodeSummaryWorkspaceChanges(value, turn) {
  if (!summaryRecord(value) || value.turn !== turn || !Array.isArray(value.files) ||
      ![value.total, value.added, value.deleted].every(summaryChangeCount) ||
      value.total < value.files.length) return null;
  const files = [];
  for (const [index, file] of value.files.entries()) {
    if (!summaryRecord(file) || !summaryText(file.path) || !summaryText(file.display) ||
        ![file.added, file.deleted].every(summaryChangeCount) ||
        (file.binary !== undefined && typeof file.binary !== 'boolean') ||
        (file.oversized !== undefined && typeof file.oversized !== 'boolean')) return null;
    const { path, display, added, deleted, binary, oversized } = file;
    files.push({ path, display, added, deleted, binary, oversized, index });
  }
  return { turn, files, total: value.total, added: value.added, deleted: value.deleted };
}

async function readSummaryWorkspaceChanges(request, signal) {
  if (signal.aborted) return null;
  const query = new URLSearchParams({ sessionId: request.scope.sessionId, seq: String(request.announced.seq) });
  try {
    const response = await fetch('api/changes.summary?' + query, { method: 'GET', signal });
    if (signal.aborted) return null;
    if (response.status === 404) return { state: 'missing' };
    if (response.ok) {
      const data = decodeSummaryWorkspaceChanges(await response.json(), request.announced.turn);
      if (signal.aborted) return null;
      if (data) return { state: 'ready', data };
    }
  } catch {
    if (signal.aborted) return null;
  }
  return { state: 'unavailable' };
}

function decodeForgeSummaryChanges(value) {
  if (!summaryRecord(value) || (value.base !== null && typeof value.base !== 'string') ||
      !Array.isArray(value.files) || !summaryChangeCount(value.omitted)) return null;
  const files = [];
  for (const [index, file] of value.files.entries()) {
    if (!summaryRecord(file) || !summaryText(file.path) || file.path.includes('\0') ||
        (file.previousPath !== null && typeof file.previousPath !== 'string') ||
        !['added', 'deleted', 'modified', 'renamed'].includes(file.status) ||
        !['binary', 'oversized', 'untracked'].every(key => typeof file[key] === 'boolean') ||
        !Array.isArray(file.hunks) || !summaryText(file.layer) || !summaryText(file.digest) ||
        !['additions', 'deletions'].every(key => !Object.hasOwn(file, key) || summaryChangeCount(file[key]))) return null;
    const { path, previousPath, status, binary, oversized, untracked, additions, deletions, hunks, layer, digest } = file;
    files.push({ path, display: path, previousPath, status, binary, oversized, untracked,
      additions, deletions, added: additions, deleted: deletions, hunks, layer, digest, index });
  }
  const aggregate = key => files.every(file => summaryChangeCount(file[key]))
    ? files.reduce((sum, file) => sum + file[key], 0) : undefined;
  const total = files.length + value.omitted, added = aggregate('added'), deleted = aggregate('deleted');
  if (!summaryChangeCount(total) || [added, deleted].some(count => count !== undefined && !summaryChangeCount(count))) return null;
  return { base: value.base, files, omitted: value.omitted, total, added, deleted };
}

async function readForgeSummaryChanges(forgePanel, sessionId, signal) {
  if (signal.aborted) return null;
  try {
    if (typeof forgePanel?.localDiff !== 'function') return { state: 'unavailable' };
    const result = await forgePanel.localDiff(sessionId, { kind: 'branch', base: null, commits: null }, signal);
    if (signal.aborted) return null;
    if (summaryRecord(result) && result.ok === true) {
      const data = decodeForgeSummaryChanges(result.value);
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

function summaryImageAttachmentName(name) {
  const displayName = imageAnnotationIntegrationStripCarrier(name);
  // The local attachment store clips names to 255 UTF-16 code units.
  if (displayName !== name || name.length !== 255) return displayName;
  const marker = imageAnnotationIntegrationCarrierMarker;
  const start = name.lastIndexOf(marker);
  if (start <= 0) return name;
  const tail = name.slice(start + marker.length);
  const shape = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx__.';
  // Require at least the UUID version digit, then match every surviving character.
  if (tail.length < 15 || tail.length > shape.length) return name;
  for (let i = 0; i < tail.length; i++) {
    const part = shape[i], char = tail[i];
    if (!(part === 'x' ? /[0-9a-f]/.test(char) : part === 'y' ? /[89ab]/.test(char) : char === part)) return name;
  }
  return name.slice(0, start);
}

const SUMMARY_EMPTY_FACTS = Object.freeze({
  outputs: Object.freeze([]),
  workspaceChange: null,
  attachments: Object.freeze([]),
  webSources: Object.freeze([]),
  hasWebSearch: false,
  webTruncated: false
});

const summarySourceUsable = source =>
  typeof source?.subscribe === 'function' && typeof source?.getSnapshot === 'function';

function summaryNodeAttachments(node) {
  if (!node || (node.kind !== 'user' && node.kind !== 'steering')) return [];
  const attachments = [];
  const content = Array.isArray(node.data?.content) ? node.data.content : [];
  for (const block of content) {
    const id = block?.attachment?.attachmentId;
    if ((block?.type !== 'file' && block?.type !== 'image') || !summaryText(id)) continue;
    const rawName = block.attachment.name;
    const displayName = summaryText(rawName) && block.type === 'image'
      ? summaryImageAttachmentName(rawName) : rawName;
    attachments.push({
      id,
      type: block.type,
      name: summaryText(displayName) ? displayName : undefined
    });
  }
  return attachments;
}

function summaryNodeWeb(node) {
  if (!node || node.kind !== 'tool-call') return null;
  return summaryWebResult(node.data?.root);
}

function summaryTurnOutputs(turn) {
  const presented = turn?.data?.get?.('deliverables')?.presented;
  if (!Array.isArray(presented)) return [];
  const rows = [];
  for (const row of presented) {
    if (!summaryText(row?.path) || !Number.isSafeInteger(row.seq) || row.seq < 0 ||
        !Number.isSafeInteger(row.index) || row.index < 0) continue;
    rows.push({ path: row.path, seq: row.seq, index: row.index });
  }
  return rows;
}

function summaryTurnContribution(turnNumber, value) {
  const outputs = summaryTurnOutputs(value ? { data: { get: () => value } } : undefined);
  const seq = value?.changes?.seq;
  const validTurn = Number.isSafeInteger(turnNumber) && turnNumber >= 1;
  return {
    outputs,
    workspaceChange: validTurn && Number.isSafeInteger(seq) && seq >= 0 ? { turn: turnNumber, seq } : null
  };
}

function sameSummaryRows(left, right, keys) {
  return left.length === right.length && left.every((row, index) =>
    keys.every(key => row[key] === right[index][key]));
}

function sameNodeContribution(left, right) {
  if (left === right) return true;
  if (!left || !right) return false;
  return left.index === right.index && left.anchorSeq === right.anchorSeq
    && left.hasWebSearch === right.hasWebSearch && left.webTruncated === right.webTruncated
    && sameSummaryRows(left.attachments, right.attachments, ['id', 'type', 'name'])
    && sameSummaryRows(left.webSources, right.webSources, ['url', 'key', 'title']);
}

function sameTurnContribution(left, right) {
  if (left === right) return true;
  if (!left || !right) return false;
  return sameSummaryRows(left.outputs, right.outputs, ['path', 'seq', 'index'])
    && left.workspaceChange?.turn === right.workspaceChange?.turn
    && left.workspaceChange?.seq === right.workspaceChange?.seq;
}

function sameSummaryFacts(left, right) {
  if (left === right) return true;
  if (left.hasWebSearch !== right.hasWebSearch || left.webTruncated !== right.webTruncated) return false;
  if (left.workspaceChange?.turn !== right.workspaceChange?.turn ||
      left.workspaceChange?.seq !== right.workspaceChange?.seq) return false;
  return sameSummaryRows(left.outputs, right.outputs, ['path', 'seq', 'index'])
    && sameSummaryRows(left.attachments, right.attachments, ['id', 'type', 'name'])
    && sameSummaryRows(left.webSources, right.webSources, ['url', 'title']);
}

function collectSummaryChatFacts(chat) {
  const attachments = new Map(), webSources = new Map();
  const messages = [];
  let hasWebSearch = false, webTruncated = false;
  for (const node of chat?.nodes?.values() ?? []) {
    if (node.kind === 'user' || node.kind === 'steering') messages.push(node);
    const result = summaryNodeWeb(node);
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
    for (const row of summaryNodeAttachments(message)) {
      const previous = attachments.get(row.id);
      if (!previous) attachments.set(row.id, row);
      else if (!previous.name && row.name) attachments.set(row.id, { ...previous, name: row.name });
    }
  }
  return {
    outputs: collectSummaryOutputs(chat),
    workspaceChange: selectSummaryWorkspaceChange(chat),
    attachments: [...attachments.values()],
    webSources: [...webSources.values()],
    hasWebSearch,
    webTruncated
  };
}

function createSummaryFactsProjector(chatSource) {
  const listeners = new Set();
  let facts = SUMMARY_EMPTY_FACTS;
  let chat;
  let order;
  let turnOrder;
  let updating = false;
  let disposed = false;
  let keyedMode = false;
  const nodeSubs = new Map();
  const turnSubs = new Map();
  const nodeContribs = new Map();
  const turnContribs = new Map();

  const publish = next => {
    if (sameSummaryFacts(facts, next)) return;
    facts = next;
    for (const listener of [...listeners]) {
      try { listener(); } catch (error) { console.error('codex-style: summary facts listener failed', error); }
    }
  };

  const build = () => {
    const byOrder = [...nodeContribs.values()].sort((a, b) => a.index - b.index);
    const byAnchor = [...nodeContribs.values()].sort((a, b) =>
      a.anchorSeq - b.anchorSeq || a.index - b.index);
    const attachmentById = new Map();
    const webByUrl = new Map();
    let hasWebSearch = false;
    let webTruncated = false;
    for (const contribution of byAnchor) {
      for (const row of contribution.attachments) {
        const previous = attachmentById.get(row.id);
        if (!previous) attachmentById.set(row.id, { ...row });
        else if (!previous.name && row.name) attachmentById.set(row.id, { ...previous, name: row.name });
      }
    }
    for (const contribution of byOrder) {
      for (const row of contribution.webSources) {
        if (!webByUrl.has(row.key)) webByUrl.set(row.key, { url: row.url, title: row.title });
      }
      hasWebSearch ||= contribution.hasWebSearch;
      webTruncated ||= contribution.webTruncated;
    }
    const outputsByPath = new Map();
    let workspaceChange = null;
    for (const turn of turnOrder ?? []) {
      const contribution = turnContribs.get(turn);
      for (const row of contribution?.outputs ?? []) {
        const previous = outputsByPath.get(row.path);
        if (!previous || row.seq > previous.seq || (row.seq === previous.seq && row.index > previous.index)) {
          outputsByPath.set(row.path, row);
        }
      }
      const change = contribution?.workspaceChange;
      if (change && (!workspaceChange || change.turn > workspaceChange.turn)) workspaceChange = change;
    }
    return {
      outputs: [...outputsByPath.values()].sort((a, b) => b.seq - a.seq || b.index - a.index),
      workspaceChange,
      attachments: [...attachmentById.values()],
      webSources: [...webByUrl.values()],
      hasWebSearch,
      webTruncated
    };
  };

  const clearKeyedSubscriptions = () => {
    for (const sub of nodeSubs.values()) sub.off?.();
    for (const sub of turnSubs.values()) sub.off?.();
    nodeSubs.clear();
    turnSubs.clear();
    nodeContribs.clear();
    turnContribs.clear();
    order = undefined;
    turnOrder = undefined;
  };

  const republish = () => {
    if (updating || disposed) return;
    publish(build());
  };

  const syncNode = (key, index) => {
    const node = chat?.nodes?.get?.(key);
    let contribution = null;
    if (node) {
      const attachments = summaryNodeAttachments(node);
      const web = summaryNodeWeb(node);
      const webSources = [];
      for (const entry of web?.sources ?? []) {
        const target = summaryWebUrl(entry.url);
        if (!target) continue;
        const url = target.href;
        target.hash = '';
        webSources.push({ url, key: target.href, title: entry.title });
      }
      if (attachments.length || web !== null) {
        contribution = {
          index,
          anchorSeq: Number.isFinite(node.anchorSeq) ? node.anchorSeq : 0,
          attachments,
          webSources,
          hasWebSearch: web?.search === true,
          webTruncated: web?.truncated === true
        };
      }
    }
    if (sameNodeContribution(nodeContribs.get(key), contribution)) return;
    if (contribution) nodeContribs.set(key, contribution);
    else nodeContribs.delete(key);
    republish();
  };

  const reconcileNodes = next => {
    const nextOrder = next.order ?? [];
    if (nextOrder === order) return true;
    order = nextOrder;
    const wanted = new Set(nextOrder);
    for (const [key, sub] of [...nodeSubs]) {
      if (wanted.has(key)) continue;
      sub.off?.();
      nodeSubs.delete(key);
      nodeContribs.delete(key);
    }
    const values = next.nodes?.values?.() ?? nextOrder
      .map(key => next.nodes?.get?.(key))
      .filter(Boolean);
    const indexByKey = new Map(values.map((node, index) => [node.key, index]));
    nextOrder.forEach(key => {
      const index = indexByKey.has(key) ? indexByKey.get(key) : nextOrder.indexOf(key);
      const existing = nodeSubs.get(key);
      if (existing) {
        existing.index = index;
        syncNode(key, index);
        return;
      }
      const node = next.nodes?.get?.(key);
      if (!node) return;
      const relevant = (node.kind === 'user' || node.kind === 'steering' || node.kind === 'tool-call');
      if (!relevant) return;
      let upstream;
      try {
        upstream = next.nodes.source(key);
      } catch {
        return false;
      }
      if (!summarySourceUsable(upstream)) return false;
      const subscription = { off: null, index };
      nodeSubs.set(key, subscription);
      subscription.off = upstream.subscribe(() =>
        syncNode(key, nodeSubs.get(key)?.index ?? index));
      syncNode(key, index);
    });
    return true;
  };

  const syncTurn = turn => {
    const value = chat?.timeline?.turns?.get?.(turn)?.data?.source?.('deliverables')?.getSnapshot?.();
    const nextContribution = summaryTurnContribution(turn, value);
    if (sameTurnContribution(turnContribs.get(turn), nextContribution)) return;
    turnContribs.set(turn, nextContribution);
    republish();
  };

  const reconcileTurns = next => {
    const nextOrder = next.timeline?.turnOrder ?? [];
    if (nextOrder === turnOrder) return true;
    turnOrder = nextOrder;
    const wanted = new Set(nextOrder);
    for (const [turn, sub] of [...turnSubs]) {
      if (wanted.has(turn)) continue;
      sub.off?.();
      turnSubs.delete(turn);
      turnContribs.delete(turn);
    }
    for (const turn of nextOrder) {
      if (turnSubs.has(turn)) continue;
      const location = next.timeline?.turns?.get?.(turn);
      let upstream;
      try {
        upstream = location?.data?.source?.('deliverables');
      } catch {
        return false;
      }
      if (!summarySourceUsable(upstream)) return false;
      const sub = { off: null };
      turnSubs.set(turn, sub);
      sub.off = upstream.subscribe(() => syncTurn(turn));
      syncTurn(turn);
    }
    return true;
  };

  const turnSourceMissing = next => {
    const turns = next.timeline?.turns;
    if (!turns || typeof turns.values !== 'function') return true;
    for (const location of turns.values()) {
      if (typeof location?.data?.source !== 'function') return true;
      let source;
      try {
        source = location.data.source('deliverables');
      } catch {
        return true;
      }
      if (!summarySourceUsable(source)) return true;
    }
    return false;
  };

  const nodeSourceMissing = next => {
    for (const key of next.order ?? []) {
      const node = next.nodes?.get?.(key);
      if (!node || (node.kind !== 'user' && node.kind !== 'steering' && node.kind !== 'tool-call')) continue;
      let source;
      try {
        source = next.nodes.source(key);
      } catch {
        return true;
      }
      if (!summarySourceUsable(source)) return true;
    }
    return false;
  };

  const enterFallback = next => {
    keyedMode = false;
    chat = next;
    clearKeyedSubscriptions();
    publish(collectSummaryChatFacts(next));
  };

  const update = () => {
    if (disposed) return;
    const next = chatSource?.getSnapshot?.();
    if (!next) {
      keyedMode = false;
      chat = undefined;
      clearKeyedSubscriptions();
      publish(SUMMARY_EMPTY_FACTS);
      return;
    }
    const nextTurnOrder = next.timeline?.turnOrder ?? [];
    const supported = typeof next.nodes?.source === 'function'
      && typeof next.nodes?.get === 'function'
      && typeof next.timeline?.turns?.get === 'function'
      && !nodeSourceMissing(next)
      && !turnSourceMissing(next);
    if (keyedMode && supported && chat && next.order === order && nextTurnOrder === turnOrder) {
      chat = next;
      return;
    }
    if (!supported) {
      enterFallback(next);
      return;
    }
    keyedMode = true;
    chat = next;
    updating = true;
    let complete = false;
    try {
      complete = reconcileNodes(next) && reconcileTurns(next);
    } catch {
      complete = false;
    }
    updating = false;
    if (!complete) {
      enterFallback(next);
      return;
    }
    republish();
  };

  let started = false;
  let offRoot;
  const start = () => {
    if (started || disposed) return;
    started = true;
    offRoot = chatSource?.subscribe?.(update) ?? (() => {});
    update();
  };
  const stop = () => {
    if (!started) return;
    started = false;
    offRoot?.();
    offRoot = undefined;
    clearKeyedSubscriptions();
    chat = undefined;
    keyedMode = false;
  };

  const initial = chatSource?.getSnapshot?.();
  if (initial) facts = collectSummaryChatFacts(initial);

  return {
    getSnapshot: () => facts,
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1) start();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) stop();
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stop();
      listeners.clear();
    }
  };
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
      title: [entry.label, entry.name, id].find(summaryText),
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

function useSummaryFacts(source) {
  const projector = useMemo(() => createSummaryFactsProjector(source), [source]);
  useEffect(() => () => projector.dispose(), [projector]);
  return useSource(projector);
}

const SUMMARY_CHAT_PRESENT = snapshot => snapshot !== undefined;

// Reuse the bound durable event delta, never Chat token revisions or a second follow stream.
function summaryForgeRefreshSource(scope) {
  const source = scope.binding?.eventSource;
  if (typeof source?.getSnapshot !== 'function' || typeof source.subscribe !== 'function') return SUMMARY_ABSENT;
  let revision = 0, previous = source.getSnapshot(), off;
  const listeners = new Set();
  const stop = () => {
    off?.();
    off = undefined;
    scope.signal.removeEventListener('abort', stop);
  };
  const sync = () => {
    if (!scope.isCurrent()) { stop(); return; }
    const snapshot = source.getSnapshot();
    if (snapshot === previous) return;
    previous = snapshot;
    const change = snapshot?.change;
    if (change?.kind !== 'replace' && !(change?.kind === 'append' && Array.isArray(change.entries) && change.entries.some(entry =>
      entry?.type === 'event' && ['tool/result', 'working-directory/change', 'sandbox/mode'].includes(entry.event?.type)))) return;
    revision++;
    for (const listener of [...listeners]) listener();
  };
  return {
    getSnapshot: () => revision,
    subscribe(listener) {
      if (!scope.isCurrent()) return () => {};
      listeners.add(listener);
      if (!off) {
        off = source.subscribe(sync);
        scope.signal.addEventListener('abort', stop, { once: true });
        sync();
      }
      return () => { listeners.delete(listener); if (!listeners.size) stop(); };
    }
  };
}

function isCurrentSummaryChange(capabilities, request) {
  const { scope, forge, refreshSource, refresh } = request ?? {};
  return Boolean(scope?.isCurrent() && forge && !forge.signal.aborted &&
    capabilities?.forge?.getSnapshot() === forge && (!refreshSource || refreshSource.getSnapshot() === refresh));
}

function useSummaryChanges(scope, capabilities) {
  const forge = useSource(capabilities?.forge ?? SUMMARY_ABSENT);
  const registry = useSource(capabilities?.tabs ?? SUMMARY_ABSENT);
  const address = summaryChangeReviewAddress({ scope });
  const reviewType = useSource(useMemo(() => registry?.subscribe ? {
    subscribe: listener => registry.subscribe(listener),
    getSnapshot: () => summaryChangeReviewType(registry, address)
  } : SUMMARY_ABSENT, [registry, address]));
  const followAvailable = typeof forge?.remote?.follow === 'function';
  const refreshSource = useMemo(() => followAvailable ? SUMMARY_ABSENT : summaryForgeRefreshSource(scope),
    [followAvailable, scope]);
  const refresh = useSource(refreshSource);
  const canRead = scope.isCurrent() && forge && !forge.signal.aborted;
  const panelRequest = useMemo(() => canRead && followAvailable ? { scope, forge } : null,
    [canRead, followAvailable, scope, forge]);
  const request = useMemo(() => canRead && !followAvailable ? { scope, forge, refreshSource, refresh } : null,
    [canRead, followAvailable, scope, forge, refreshSource, refresh]);
  const [loaded, setLoaded] = useState(null);
  const [panelLoaded, setPanelLoaded] = useState(null);
  useEffect(() => {
    if (!request || !isCurrentSummaryChange(capabilities, request)) return;
    const controller = new AbortController();
    const abort = () => controller.abort();
    const signals = [scope.signal, request.forge.signal];
    for (const signal of signals) signal.addEventListener('abort', abort, { once: true });
    void readForgeSummaryChanges(request.forge.remote, scope.sessionId, controller.signal).then(result => {
      if (result && !controller.signal.aborted && isCurrentSummaryChange(capabilities, request)) {
        setLoaded({ request, result });
      }
    });
    return () => {
      abort();
      for (const signal of signals) signal.removeEventListener('abort', abort);
    };
  }, [request, scope, capabilities, address]);
  useEffect(() => {
    if (!panelRequest || !followAvailable) return;
    const controller = new AbortController();
    const abort = () => controller.abort();
    const signals = [scope.signal, panelRequest.forge.signal];
    for (const signal of signals) signal.addEventListener('abort', abort, { once: true });
    void (async () => {
      try {
        for await (const panel of panelRequest.forge.remote.follow(scope.sessionId, controller.signal)) {
          if (controller.signal.aborted || !isCurrentSummaryChange(capabilities, panelRequest)) return;
          const result = decodeForgeSummaryPanel(panel) ??
            { state: 'unavailable', source: null, data: null };
          setPanelLoaded({ request: panelRequest, result });
        }
      } catch {
        // Scope and capability lifetimes own visibility; the summary never shows follow errors.
      } finally {
        if (!controller.signal.aborted && isCurrentSummaryChange(capabilities, panelRequest)) {
          setPanelLoaded({
            request: panelRequest,
            result: { state: 'unavailable', source: null, data: null }
          });
        }
      }
    })();
    return () => {
      abort();
      for (const signal of signals) signal.removeEventListener('abort', abort);
    };
  }, [panelRequest, followAvailable, scope, capabilities]);
  const result = followAvailable
    ? (panelLoaded?.request === panelRequest ? panelLoaded.result : undefined)
    : (loaded?.request === request ? loaded.result : undefined);
  return { kind: 'forge', forge, request: followAvailable ? panelRequest : request, reviewType, result };
}

function useSummaryWorkspaceChanges(scope, capabilities, announced) {
  const registry = useSource(capabilities?.tabs ?? SUMMARY_ABSENT);
  const address = announced ? summaryWorkspaceChangeReviewAddress({ scope }, announced) : null;
  const reviewType = useSource(useMemo(() => registry?.subscribe && address ? {
    subscribe: listener => registry.subscribe(listener),
    getSnapshot: () => summaryChangeReviewType(registry, address, SUMMARY_WORKSPACE_REVIEW_KIND)
  } : SUMMARY_ABSENT, [registry, address]));
  const request = useMemo(() => scope.isCurrent() && announced ? { scope, announced } : null,
    [scope, announced]);
  const [loaded, setLoaded] = useState(null);
  useEffect(() => {
    if (!request || !scope.isCurrent()) return;
    const controller = new AbortController();
    const abort = () => controller.abort();
    scope.signal.addEventListener('abort', abort, { once: true });
    void readSummaryWorkspaceChanges(request, controller.signal).then(result => {
      if (result && !controller.signal.aborted && scope.isCurrent()) setLoaded({ request, result });
    });
    return () => {
      abort();
      scope.signal.removeEventListener('abort', abort);
    };
  }, [request, scope]);
  return { kind: 'workspace', request, reviewType,
    result: loaded?.request === request ? loaded.result : undefined };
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
  // Only the header root's own content (legacy) or direct content factory can own the main seat.
  const main = marker?.closest('[data-slot="conversation.header"]')?.parentElement;
  const content = [...(main?.children ?? [])].flatMap(node =>
    node.matches('[data-slot-factory="conversation.content"]') ? [...node.children] : [node]).find(node =>
    node.matches('[data-conversation-content]') &&
    node.getAttribute('data-conversation-variant') === 'main' &&
    node.getAttribute('data-conversation-session') === sessionId);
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

function useSummaryRemovedControlFocus(scope, panelRef) {
  const removed = useRef(null);
  useLayoutEffect(() => {
    const node = removed.current;
    removed.current = null;
    if (node && !node.isConnected && document.activeElement === document.body && scope.isCurrent()) {
      panelRef.current?.focus({ preventScroll: true });
    }
  });
  return navigationRef => {
    let current;
    return node => {
      if (!node && current && current === document.activeElement) removed.current = current;
      current = node;
      if (navigationRef) navigationRef.current = node;
    };
  };
}

function summarySection(t, label, action, ...rows) {
  return h('section', { className: 'dsc-summary-section', 'aria-label': t(label) },
    h('div', { className: 'dsc-summary-section-heading' },
      h('h2', { tabIndex: label === 'subagents' || label === 'subagentDetails' ? -1 : undefined }, t(label)), action),
    ...rows);
}

function summaryPlus(t, key, onClick, ref) {
  return h('button', {
    ref, type: 'button', className: 'dsc-summary-plus', title: t(key), 'aria-label': t(key), onClick
  }, h(Icon, { name: 'plus', size: 14 }));
}

const SUMMARY_CHANGE_PREVIEW = 3;
const SUMMARY_REVIEW_KIND = 'forge-changes';
const SUMMARY_WORKSPACE_REVIEW_KIND = 'changes-review';

function summaryChangeReviewAddress({ scope }) {
  return 'dsh-resource://forge-changes/' + encodeURIComponent(scope.sessionId) + '/local';
}

function summaryWorkspaceChangeReviewAddress({ scope }, announced) {
  return 'dsh-resource://changes-review/session/' + encodeURIComponent(scope.sessionId) + '/' +
    announced.seq + '/' + announced.turn;
}

function summaryChangeReviewType(registry, address, kind = SUMMARY_REVIEW_KIND) {
  try {
    const type = registry?.get(kind);
    return type && type.canOpen?.(address) !== false ? type : undefined;
  } catch {
    return undefined;
  }
}

function openSummaryChange(ctx, capabilities, request, data, file) {
  if (!file || !summaryChangeCount(file.index) || data?.files?.[file.index] !== file ||
      !isCurrentSummaryChange(capabilities, request)) return;
  const address = summaryChangeReviewAddress(request);
  if (!summaryChangeReviewType(capabilities.tabs?.getSnapshot(), address)) return 'changeReviewUnavailable';
  try {
    ctx.sidebarRight.openResource(address, { params: { path: file.path } });
  } catch {
    if (isCurrentSummaryChange(capabilities, request)) return 'changeReviewError';
  }
}

function openSummaryWorkspaceChange(ctx, capabilities, request, data, file) {
  if (!file || !summaryChangeCount(file.index) || data?.files?.[file.index] !== file ||
      !request?.scope.isCurrent()) return;
  const address = summaryWorkspaceChangeReviewAddress(request, request.announced);
  if (!summaryChangeReviewType(capabilities.tabs?.getSnapshot(), address, SUMMARY_WORKSPACE_REVIEW_KIND)) {
    return 'changeReviewUnavailable';
  }
  try {
    ctx.sidebarRight.openResource(address, { params: { index: file.index } });
  } catch {
    if (request.scope.isCurrent()) return 'changeReviewError';
  }
}

function SummaryBranchIcon({ size = 16 } = {}) {
  return h('svg', {
    xmlns: 'http://www.w3.org/2000/svg', width: size, height: size, viewBox: '0 0 20 20',
    fill: 'none', 'aria-hidden': true, focusable: 'false'
  }, h('g', { transform: 'translate(2.87695 2.45996)' },
    h('path', { d: 'M2.54004 0C3.94284 0 5.08008 1.13724 5.08008 2.54004C5.08008 3.71238 4.28484 4.69567 3.20508 4.98828V10.0908C4.28496 10.3833 5.08008 11.3676 5.08008 12.54C5.08008 13.9428 3.94284 15.0801 2.54004 15.0801C1.13724 15.0801 0 13.9428 0 12.54C0 11.3676 0.795113 10.3833 1.875 10.0908V4.98828C0.795239 4.69567 0 3.71238 0 2.54004C0 1.13724 1.13724 0 2.54004 0ZM2.54004 11.3301C1.87177 11.3301 1.33008 11.8718 1.33008 12.54C1.33008 13.2083 1.87177 13.75 2.54004 13.75C3.2083 13.75 3.75 13.2083 3.75 12.54C3.75 11.8718 3.2083 11.3301 2.54004 11.3301ZM2.54004 1.33008C1.87177 1.33008 1.33008 1.87177 1.33008 2.54004C1.33008 3.2083 1.87177 3.75 2.54004 3.75C3.2083 3.75 3.75 3.2083 3.75 2.54004C3.75 1.87177 3.2083 1.33008 2.54004 1.33008Z', fill: 'currentColor' }),
    h('path', { d: 'M11.707 10C13.1096 10.0003 14.2471 11.1374 14.2471 12.54C14.2471 13.9427 13.1096 15.0798 11.707 15.0801C10.3042 15.0801 9.16699 13.9428 9.16699 12.54C9.16699 11.1372 10.3042 10 11.707 10ZM11.707 11.3301C11.0388 11.3301 10.4971 11.8718 10.4971 12.54C10.4971 13.2083 11.0388 13.75 11.707 13.75C12.3751 13.7497 12.917 13.2081 12.917 12.54C12.917 11.8719 12.3751 11.3303 11.707 11.3301Z', fill: 'currentColor' }),
    h('path', { d: 'M11.7031 5.79004C12.2554 5.79004 12.7031 6.23775 12.7031 6.79004C12.7031 7.34232 12.2554 7.79004 11.7031 7.79004C11.1508 7.79004 10.7031 7.34232 10.7031 6.79004C10.7031 6.23775 11.1508 5.79004 11.7031 5.79004Z', fill: 'currentColor' }),
    h('path', { d: 'M11.7031 1.54004C12.2554 1.54004 12.7031 1.98775 12.7031 2.54004C12.7031 3.09232 12.2554 3.54004 11.7031 3.54004C11.1508 3.54004 10.7031 3.09232 10.7031 2.54004C10.7031 1.98775 11.1508 1.54004 11.7031 1.54004Z', fill: 'currentColor' })));
}

function summaryChangeStats(t, row) {
  if (row.binary || row.oversized) return h('span', { className: 'dsc-summary-meta' },
    t(row.binary ? 'changeBinary' : 'changeOversized'));
  const addedKnown = summaryChangeCount(row.added);
  const deletedKnown = summaryChangeCount(row.deleted);
  if (!addedKnown && !deletedKnown) return null;
  const title = [addedKnown && '+' + row.added,
    deletedKnown && '−' + row.deleted].filter(Boolean).join(' / ');
  return h('span', { className: 'dsc-summary-meta dsc-summary-change-stats', title },
    addedKnown && h('span', { className: 'dsc-summary-change-add' }, '+' + row.added),
    deletedKnown && h('span', { className: 'dsc-summary-change-del' }, '−' + row.deleted));
}

function hasRenderableSummaryChanges({ request, result }) {
  if (!request?.scope.isCurrent() || result?.state !== 'ready' || !summaryRecord(result.data)) return false;
  return Array.isArray(result.data.files) && result.data.files.length > 0;
}

function summarySessionChangeContext(sessions, sessionId) {
  const title = summaryPathName(sessions?.byId?.[sessionId]?.cwd);
  return title ? { kind: 'branch', title } : null;
}

function SummaryChangesSection({ ctx, capabilities, t, scope, panelRef, changes }) {
  const { request, result, reviewType } = changes;
  const rememberFocus = useSummaryRemovedControlFocus(scope, panelRef);
  if (!hasRenderableSummaryChanges(changes)) return null;
  const { data } = result;
  const files = Array.isArray(data.files) ? data.files : [];
  const stats = summaryChangeStats(t, data);
  const review = file => {
    if (changes.kind === 'workspace') openSummaryWorkspaceChange(ctx, capabilities, request, data, file);
    else openSummaryChange(ctx, capabilities, request, data, file);
  };
  const rows = files.slice(0, SUMMARY_CHANGE_PREVIEW).map(file => {
    const statusKey = file.untracked ? 'changeUntracked' : {
      renamed: 'changeRenamed', deleted: 'changeDeleted', added: 'changeAdded', modified: 'changeModified'
    }[file.status];
    const previousPath = file.previousPath ? t('changePreviousPath').replace('{path}', () => file.previousPath) : null;
    const title = previousPath ? file.path + '\n' + previousPath : file.path;
    const description = [statusKey && t(statusKey), previousPath,
      file.binary && t('changeBinary'), file.oversized && t('changeOversized')].filter(Boolean).join(' · ');
    const props = { className: 'dsc-summary-row dsc-summary-change-row', title, key: file.index,
      'aria-description': description || undefined };
    const children = [h(Icon, { name: 'file', size: 14, key: 'icon' }),
      h('span', { className: 'dsc-summary-label', key: 'file' }, file.display),
      statusKey && h('span', { className: 'dsc-summary-meta', key: 'status' }, t(statusKey))];
    return reviewType ? h('button', { ...props, type: 'button', ref: rememberFocus(),
      'aria-label': t('reviewChange').replace('{name}', () => file.display), onClick: () => review(file)
    }, ...children, summaryChangeStats(t, file))
      : h('div', props, ...children, summaryChangeStats(t, file));
  });
  const sourceTitle = result.context?.title || t('changes');
  return summarySection(t, 'changes', null,
    h('div', { className: 'dsc-summary-row dsc-summary-change-row',
      'data-dsc-summary-change-source': result.context?.kind },
    h(SummaryBranchIcon, { size: 16 }),
    h('span', { className: 'dsc-summary-label', title: sourceTitle }, sourceTitle),
    stats),
    ...rows,
    reviewType && files.length > SUMMARY_CHANGE_PREVIEW && h('button', {
      className: 'dsc-summary-row dsc-summary-details', type: 'button', ref: rememberFocus(),
      onClick: () => review(files[SUMMARY_CHANGE_PREVIEW])
    }, t('reviewMoreChanges').replace('{count}', String(files.length - SUMMARY_CHANGE_PREVIEW))));
}

const SUMMARY_AGENT_GLYPHS = [
  ['M8 8V1.5C11.6 1.5 14.5 4.4 14.5 8ZM8 8v6.5A6.5 6.5 0 0 1 1.5 8Z',
   'M8 8H1.5A6.5 6.5 0 0 1 8 1.5ZM8 8h6.5A6.5 6.5 0 0 1 8 14.5Z'],
  ['M8 8C2.8 7.6 2.7 2.3 5.6 2.3 7.4 2.3 8 5.6 8 8Zm0 0c5.2.4 5.3 5.7 2.4 5.7C8.6 13.7 8 10.4 8 8Z',
   'M8 8c.4-5.2 5.7-5.3 5.7-2.4C13.7 7.4 10.4 8 8 8Zm0 0c-.4 5.2-5.7 5.3-5.7 2.4C2.3 8.6 5.6 8 8 8Z'],
  ['M2 12A6 6 0 0 1 8 6v6Zm7 0 4.8-4.8A6.8 6.8 0 0 1 15 12Z',
   'M8 12V2a10 10 0 0 1 6.2 2.1Z'],
  ['M2 2h5.5v5.5H2Zm6.5 6.5H14V14H8.5Z',
   'M8.5 2H14v5.5H8.5ZM2 8.5h5.5V14H2Z'],
  ['M8 1.5 9.8 6.2 14.5 8l-4.7 1.8L8 14.5 6.2 9.8 1.5 8l4.7-1.8Z',
   'M8 4.8 9.2 6.8 11.2 8 9.2 9.2 8 11.2 6.8 9.2 4.8 8 6.8 6.8Z']
];

function summaryAgentAvatar(id) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  const variant = hash % SUMMARY_AGENT_GLYPHS.length;
  const [ink, soft] = SUMMARY_AGENT_GLYPHS[variant];
  return h('svg', {
    key: id, className: 'dsc-summary-agent-avatar', 'data-variant': variant,
    width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true, focusable: 'false'
  }, h('path', { d: ink, fill: 'currentColor' }),
  h('path', { d: soft, fill: 'var(--dsc-summary-agent-soft)' }));
}

function SessionSummaryContent({ ctx, scope, marker, panelRef, t, useSessionStatus, editable, changesCapabilities,
  renderPanel, onPanelPresence }) {
  const { binding, sessionId } = scope;
  const views = useSource(useMemo(() => summaryRegistrySource(ctx.uiConversation.views), [ctx.uiConversation.views]));
  const events = useSource(useMemo(() => summaryRegistrySource(ctx.uiConversation.events), [ctx.uiConversation.events]));
  const chatRegistered = views.some(entry => entry.target === 'chat');
  const deliverables = events.some(entry => entry.kind === 'deliverables');
  const source = useMemo(() => summaryChatSource(ctx, binding, chatRegistered), [ctx, binding, chatRegistered]);
  const chatPresent = useDerivedSource(source, SUMMARY_CHAT_PRESENT);
  const facts = useSummaryFacts(source);
  const session = useSource(binding?.session ?? SUMMARY_ABSENT);
  const sessions = useSource(ctx.sessions.list);
  const statuses = useSessionStatus(value => value);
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
    if (!scope.isCurrent()) return;
    focusSourceNavigation.current = true;
    setPage(visible ? 'sources' : 'overview');
  };
  useLayoutEffect(() => {
    if (!focusSourceNavigation.current) return;
    focusSourceNavigation.current = false;
    if (!scope.isCurrent()) return;
    if (sourceNavigation.current) sourceNavigation.current.focus();
    else panelRef.current?.focus({ preventScroll: true });
  }, [page, panelRef, scope]);
  const rememberFocus = useSummaryRemovedControlFocus(scope, panelRef);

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
  const coverage = summaryHistoryCoverage(session, source !== SUMMARY_ABSENT, chatPresent);
  const forgeChanges = useSummaryChanges(scope, changesCapabilities);
  const announcedWorkspaceChange = facts.workspaceChange;
  const workspaceChanges = useSummaryWorkspaceChanges(scope, changesCapabilities, announcedWorkspaceChange);
  const changes = hasRenderableSummaryChanges(forgeChanges) ? forgeChanges
    : hasRenderableSummaryChanges(workspaceChanges) ? {
      ...workspaceChanges,
      result: {
        ...workspaceChanges.result,
        context: forgeChanges.result?.context ?? summarySessionChangeContext(sessions, sessionId)
      }
    } : forgeChanges;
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
    if (result === 'blocked') setInputNotice({ section: 'outputs', key: 'draftBlocked' });
    else setInputNotice(focusComposer() ? null : { section: 'outputs', key: 'unavailable' });
  };
  const sourceHandoff = () => setInputNotice(focusComposer() ? null : { section: 'sources', key: 'unavailable' });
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
        type: 'button', className: 'dsc-summary-row', title: row.path, ref: rememberFocus(),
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
      const name = row.name || t('unnamedAttachment');
      return h('div', { key: 'file:' + row.id, className: 'dsc-summary-row', title: name },
        h(Icon, { name: 'file', size: 14 }), h('span', { className: 'dsc-summary-label' }, name));
    }),
    ...facts.webSources.map(row => h('a', {
      key: 'web:' + row.url, className: 'dsc-summary-row', ref: rememberFocus(),
      href: row.url, title: row.url, target: '_blank', rel: 'noopener noreferrer',
      onClick: event => { if (!scope.isCurrent()) event.preventDefault(); }
    }, h(Icon, { name: 'link', size: 14 }), h('span', { className: 'dsc-summary-label' }, row.title || row.url)))
  ] : [];
  const search = coverage !== 'unavailable' && facts.hasWebSearch;
  const hasOutputs = outputs.length > 0;
  const hasSubagents = catalog !== 'unavailable' && subagents.length > 0;
  const hasSources = sourceRows.length > 0 || search;
  const composerNotice = section => inputNotice?.section === section &&
    h('div', { className: 'dsc-summary-notice', role: 'status' }, t(inputNotice.key));

  const hasData = scope.isCurrent() && (hasRenderableSummaryChanges(changes) || hasOutputs || hasSubagents || hasSources);
  useLayoutEffect(() => {
    onPanelPresence(scope, hasData);
    if (!hasData && page !== 'overview') {
      focusSourceNavigation.current = false;
      focusAgentNavigation.current = null;
      setPage('overview');
    }
  }, [scope, hasData, page, onPanelPresence]);

  if (!hasData) return null;
  if (page === 'subagents') return renderPanel(summarySection(t, 'subagentDetails', h('button', {
    ref: agentBack, className: 'dsc-summary-plus', type: 'button',
    title: t('back'), 'aria-label': t('back'), onClick: hideAgentDetail
  }, h(Icon, { name: 'back', size: 14 })),
    renderAgentList(detailAgents, detailLimit, setDetailLimit, agentListId + '-detail')));

  if (page === 'sources') return renderPanel(summarySection(t, 'sourceDetails', h('button', {
    ref: rememberFocus(sourceNavigation), className: 'dsc-summary-plus', type: 'button',
    title: t('back'), 'aria-label': t('back'), onClick: () => showSourceDetail(false)
  }, h(Icon, { name: 'back', size: 14 })), ...sourceRows,
    search && sourceRows.length === 0 && h('div', { className: 'dsc-summary-row' }, t('webSearch'))));

  return renderPanel(h(React.Fragment, null,
    h(SummaryChangesSection, { ctx, capabilities: changesCapabilities, t, scope, panelRef, changes }),
    hasOutputs && summarySection(t, 'outputs', outputs.length > 0 && composerAvailable &&
      typeof ctx.conversation.input.requestDraftInitialization === 'function' &&
      summaryPlus(t, 'createOutput', createOutput, rememberFocus()),
      ...outputRows, composerNotice('outputs')),
    hasSubagents && summarySection(t, 'subagents', null,
      renderAgentList(overviewAgents, overviewLimit, setOverviewLimit, agentListId + '-overview'),
      renderAgentAggregate('completed'),
      renderAgentAggregate('unknownStatus')),
    hasSources && summarySection(t, 'sources', composerAvailable && summaryPlus(t, 'addSource', sourceHandoff, rememberFocus()),
      ...sourceRows.slice(0, 3), search && h('div', { className: 'dsc-summary-row' },
        h(IconGlobeOutlineRegular, { size: 14, 'aria-hidden': true }), h('span', { className: 'dsc-summary-label' }, t('webSearch'))),
      composerNotice('sources'),
      (sourceRows.length > 3 || search && sourceRows.length > 0) && h('button', {
        ref: rememberFocus(sourceNavigation), className: 'dsc-summary-row dsc-summary-details', type: 'button', onClick: () => showSourceDetail(true)
      }, h(Icon, { name: 'link', size: 14 }), t('viewAll')))));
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

function SummaryPanel({ ctx, sessionId, anchor, panelRef, ...props }) {
  useLayoutEffect(() => {
    const panel = panelRef.current;
    return () => {
      if (!panel?.contains(document.activeElement)) return;
      const trigger = anchor.current;
      queueMicrotask(() => {
        if (trigger?.isConnected && ctx.sidebarRight.mounted.getSnapshot() === sessionId &&
            document.activeElement === document.body) trigger.focus({ preventScroll: true });
      });
    };
  }, [ctx, sessionId, anchor, panelRef]);
  return h(Popover, { ...props, anchor, panelRef });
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
  const [panelScope, setPanelScope] = useState(null);
  const [choice, setChoice] = useState(() => choices.get(sessionId));
  const fallbackOpen = useSource(defaultOpen);
  const open = choice ?? fallbackOpen;
  const visible = target !== undefined && !lifetime.aborted;
  const wantsOpen = visible && open;
  const showPanel = wantsOpen && Boolean(display && panelScope === display.scope);
  const onPanelPresence = useCallback((scope, present) => {
    setPanelScope(previous => present && scope.isCurrent() ? scope : previous === scope ? null : previous);
  }, []);
  const { seat, editable } = useSummaryComposer(marker, wantsOpen ? sessionId : undefined);
  useLayoutEffect(() => {
    if (!wantsOpen) {
      setDisplay(null);
      setPanelScope(null);
      return;
    }
    const stop = watchSessionSummaryScope(ctx, sessionId, lifetime, scope => {
      setDisplay(scope ? { scope, key: ++revision.current } : null);
    });
    stopScope.current = stop;
    return () => { stopScope.current = null; stop(); };
  }, [ctx, sessionId, lifetime, wantsOpen]);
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
    wantsOpen && display && h(SessionSummaryContent, {
      key: display.key, ctx, scope: display.scope, marker, panelRef, t, useSessionStatus, editable, changesCapabilities,
      onPanelPresence,
      renderPanel: children => h(SummaryPanel, {
        ctx, sessionId, id, anchor, label, panelRef, role: 'dialog', placement: 'bottom-end',
        keyboardMode: 'dialog', fitAnchorViewport: true, pinned: true, initialFocus,
        anchorRevision: target, avoidElement: seat, className: 'dsc-session-summary'
      }, children)
    }));
}

function mountSummaryChangesCapabilities(ctx) {
  const forge = createSnapshotStore(undefined);
  const tabs = createSnapshotStore(undefined);
  // The existing Forge contribution owns the namespace; this optional consumer never mounts it.
  ctx.inject(['remote'], scope => {
    scope.inject(['remote.forgePanel'], inner => inner.effect(() => {
      const controller = new AbortController();
      const entry = { remote: inner.remote.forgePanel, signal: controller.signal };
      forge.set(entry);
      return () => {
        controller.abort();
        if (forge.getSnapshot() === entry) forge.set(undefined);
      };
    }, 'codex-style: summary Forge service'));
  });
  ctx.inject(['sidebarRightTabs'], inner => {
    inner.effect(() => {
      const registry = inner.sidebarRightTabs;
      tabs.set(registry);
      return () => { if (tabs.getSnapshot() === registry) tabs.set(undefined); };
    }, 'codex-style: summary changes review registry');
  });
  return { forge, tabs };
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
