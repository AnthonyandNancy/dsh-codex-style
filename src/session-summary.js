const SESSION_SUMMARY_LOCALE = 'codexStyleSessionSummary';
let summaryPrimitives = {};
try { summaryPrimitives = require('@deepseek-ai/dsh-client-ui-primitives'); } catch {}
const SummaryTerminalBlock = summaryPrimitives.TerminalBlock;
const SUMMARY_ABSENT = { getSnapshot: () => undefined, subscribe: () => () => {} };
const SUMMARY_AGENT_PREVIEW = 6;
const SUMMARY_AGENT_REVEAL = 50;
const SUMMARY_AGENT_STATUSES = ['running', 'completed', 'unknownStatus'];
const EMPTY_SUMMARY_ACTIVITY_ITEMS = Object.freeze([]);
const SUMMARY_NATIVE_MODULES = Object.freeze({
  activity: '@deepseek-ai/dsh-client-ui-session-panel',
  forge: '@deepseek-ai/dsh-experimental-client-ui-forge',
  jobs: '@deepseek-ai/dsh-client-ui-jobs'
});
const SUMMARY_NATIVE_SLOTS = Object.freeze([
  'conversation.chat.aside',
  'conversation.session.panel.section',
  'conversation.session.panel.environment.row',
  'conversation.session.panel.activity.item.content'
]);
const SUMMARY_NATIVE_EMPTY_CAPABILITIES = Object.freeze({
  activityEntry: undefined,
  forgeLocalEntry: undefined,
  forgeCheckoutEntry: undefined,
  changeRequestsEntry: undefined,
  forgeConnectionEntry: undefined,
  jobOutputEntry: undefined
});
const EMPTY_SUMMARY_ACTIVITY_SELECTION = Object.freeze({
  available: false,
  subagentRegistered: false,
  jobsRegistered: false,
  subagentItems: EMPTY_SUMMARY_ACTIVITY_ITEMS,
  jobsItems: EMPTY_SUMMARY_ACTIVITY_ITEMS
});
const SUMMARY_NATIVE_ABSENT_STATE = Object.freeze({
  activityEntry: undefined,
  forgeEntries: undefined,
  jobOutputEntry: undefined,
  activityItems: SUMMARY_ABSENT,
  sections: SUMMARY_ABSENT,
  activitySelection: EMPTY_SUMMARY_ACTIVITY_SELECTION,
  panel: SUMMARY_ABSENT,
  jobs: SUMMARY_ABSENT,
  actions: Object.freeze({})
});
const SUMMARY_NATIVE_LEGACY_EMPTY = Object.freeze({
  getSnapshot: () => SUMMARY_NATIVE_ABSENT_STATE,
  subscribe: () => () => {},
  dispose() {}
});
const sameSummaryActionValue = (left, right) => left === right || (
  !left || !right ? left === right : (() => {
    const l = Object.keys(left), r = Object.keys(right);
    return l.length === r.length && l.every(key => Object.prototype.hasOwnProperty.call(right, key) && left[key] === right[key]);
  })()
);
const sameSummaryActions = (left, right) => left === right || ['activity', 'forge', 'jobs'].every(key =>
  left?.[key] === right?.[key]
  || (summaryRecord(left?.[key]) && summaryRecord(right?.[key]) && sameSummaryActionValue(left[key], right[key]))
);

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

const SUMMARY_NATIVE_FORGE_EMPTY = Object.freeze({
  state: 'loading',
  source: null,
  data: null,
  context: null,
  disconnected: false,
  changeRequests: Object.freeze([]),
  readiness: null,
  repository: null
});

function summaryNativeSignInNeed(state) {
  if (!summaryRecord(state) || state.repository === null || state.readiness === null ||
      !summaryRecord(state.readiness) || state.readiness.state === 'ready') return null;
  return {
    host: summaryText(state.repository.host) ? state.repository.host : null,
    forge: summaryText(state.repository.forge) ? state.repository.forge : null,
    readiness: {
      state: state.readiness.state,
      message: typeof state.readiness.message === 'string' ? state.readiness.message : null,
      command: typeof state.readiness.signIn?.command === 'string' ? state.readiness.signIn.command : null
    }
  };
}

function summaryNativeChangeRequestRows(value) {
  const list = summaryRecord(value) && Array.isArray(value.changeRequests) ? value.changeRequests : [];
  const rows = [];
  for (const entry of list) {
    if (!summaryRecord(entry) || !summaryText(entry.url)) continue;
    rows.push(entry);
  }
  return rows;
}

function decodeSummaryNativeForgePanel(snapshot) {
  if (!summaryRecord(snapshot)) return null;
  const disconnected = snapshot.disconnected === true;
  const state = summaryRecord(snapshot.state) ? snapshot.state : null;
  if (!state) {
    return {
      ...SUMMARY_NATIVE_FORGE_EMPTY,
      disconnected
    };
  }
  const decoded = decodeForgeSummaryPanel(state);
  const checkout = summaryRecord(state.checkout) ? state.checkout : null;
  const base = decoded ?? (
    checkout?.state === 'pending' ? { state: 'pending', source: null, data: null }
      : checkout?.state === 'none' || checkout?.state === 'failed'
        ? { state: 'unavailable', source: null, data: null }
        : { state: 'loading', source: null, data: null });
  return {
    state: base.state,
    source: base.source,
    data: base.data,
    context: base.context ?? null,
    disconnected,
    changeRequests: summaryNativeChangeRequestRows(state),
    readiness: state.readiness === undefined ? null : state.readiness,
    repository: state.repository === undefined ? null : state.repository,
    signIn: summaryNativeSignInNeed(state)
  };
}

function hasRenderableSummaryNativeChanges(decoded, snapshot) {
  if (!decoded || (snapshot && snapshot.disconnected === true && !decoded.context && !decoded.changeRequests?.length && !decoded.signIn)) {
    return Boolean(decoded?.context || decoded?.changeRequests?.length || decoded?.signIn);
  }
  if (decoded.state === 'ready' && summaryRecord(decoded.context)) return true;
  return Array.isArray(decoded.changeRequests) && decoded.changeRequests.length > 0;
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

function selectSummaryActivityItems(bySession, sessionId, activityId) {
  return bySession?.get(sessionId)?.get(activityId) ?? EMPTY_SUMMARY_ACTIVITY_ITEMS;
}

function groupSummaryActivityItems(items) {
  const tier = { attention: 0, running: 1, waiting: 2 };
  const latest = (left, right) => {
    const a = typeof left.time === 'number' ? left.time : undefined;
    const b = typeof right.time === 'number' ? right.time : undefined;
    if (a === b) return 0;
    if (a === undefined) return 1;
    if (b === undefined) return -1;
    return b - a;
  };
  const ongoing = [], settled = [];
  for (const item of items) {
    (Object.hasOwn(tier, item.status) ? ongoing : settled).push(item);
  }
  ongoing.sort((a, b) => tier[a.status] - tier[b.status] || latest(a, b));
  settled.sort(latest);
  return { ongoing, settled };
}

function summarySlotWinner(entries, predicate) {
  if (!entries || typeof entries[Symbol.iterator] !== 'function') return undefined;
  for (const entry of entries) if (predicate(entry)) return entry;
  return undefined;
}

function summaryNativeEntryModule(entry, moduleName) {
  return entry?.module === moduleName && typeof entry?.inject === 'function';
}

function createSummaryNativeCapabilities(ctx, lifetimeSignal) {
  const listeners = new Set();
  let snapshot = SUMMARY_NATIVE_EMPTY_CAPABILITIES;
  let disposed = false;
  let scheduled = false;
  let offs = [];
  const slots = ctx?.slots;
  const supported = typeof slots?.entriesOfSlot === 'function'
    && typeof slots?.subscribe === 'function' && typeof slots?.getVersion === 'function';

  const sameCapabilities = (left, right) => left === right || (
    left.activityEntry === right.activityEntry
    && left.forgeLocalEntry === right.forgeLocalEntry
    && left.forgeCheckoutEntry === right.forgeCheckoutEntry
    && left.changeRequestsEntry === right.changeRequestsEntry
    && left.forgeConnectionEntry === right.forgeConnectionEntry
    && left.jobOutputEntry === right.jobOutputEntry
  );

  const read = () => {
    if (!supported) return SUMMARY_NATIVE_EMPTY_CAPABILITIES;
    const aside = slots.entriesOfSlot('conversation.chat.aside');
    const sections = slots.entriesOfSlot('conversation.session.panel.section');
    const environment = slots.entriesOfSlot('conversation.session.panel.environment.row');
    const content = slots.entriesOfSlot('conversation.session.panel.activity.item.content');
    const activityEntry = summarySlotWinner(aside, entry =>
      summaryNativeEntryModule(entry, SUMMARY_NATIVE_MODULES.activity)
      && entry.options?.id === undefined);
    const changeRequestsEntry = summarySlotWinner(sections, entry =>
      summaryNativeEntryModule(entry, SUMMARY_NATIVE_MODULES.forge) && entry.options?.id === 'change-requests');
    const forgeLocalEntry = summarySlotWinner(environment, entry =>
      summaryNativeEntryModule(entry, SUMMARY_NATIVE_MODULES.forge) && entry.options?.id === 'forge.local');
    const forgeCheckoutEntry = summarySlotWinner(environment, entry =>
      summaryNativeEntryModule(entry, SUMMARY_NATIVE_MODULES.forge) && entry.options?.id === 'forge.checkout');
    const forgeConnectionEntry = summarySlotWinner(environment, entry =>
      summaryNativeEntryModule(entry, SUMMARY_NATIVE_MODULES.forge) && entry.options?.id === 'forge.connection');
    const jobOutputEntry = summarySlotWinner(content, entry =>
      summaryNativeEntryModule(entry, SUMMARY_NATIVE_MODULES.jobs) && entry.options?.key === 'background-jobs');
    return {
      activityEntry,
      forgeLocalEntry,
      forgeCheckoutEntry,
      changeRequestsEntry,
      forgeConnectionEntry,
      jobOutputEntry
    };
  };

  const publish = () => {
    if (disposed) return;
    const next = read();
    if (sameCapabilities(snapshot, next)) return;
    snapshot = next;
    for (const listener of [...listeners]) {
      try { listener(); } catch (error) { console.error('codex-style: summary capability listener failed', error); }
    }
  };

  const schedule = () => {
    if (scheduled || disposed) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      publish();
    });
  };

  if (supported) {
    offs = SUMMARY_NATIVE_SLOTS.map(name => slots.subscribe(name, schedule));
  }
  snapshot = read();
  const abort = () => capabilities.dispose();
  lifetimeSignal?.addEventListener?.('abort', abort, { once: true });

  const capabilities = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      lifetimeSignal?.removeEventListener?.('abort', abort);
      for (const off of offs) { try { off?.(); } catch {} }
      offs = [];
      listeners.clear();
    }
  };
  return capabilities;
}

function summaryNativeFaceIsUsable(entry) {
  return summaryRecord(entry) && typeof entry.inject === 'function';
}

function summaryNativeInject(entry, args) {
  if (!summaryNativeFaceIsUsable(entry)) return undefined;
  try { return entry.inject(...args); } catch { return undefined; }
}

function summaryPanelObservable(face) {
  return summaryRecord(face?.hooks) && typeof face.hooks.panel?.getSnapshot === 'function'
    && typeof face.hooks.panel?.subscribe === 'function' ? face.hooks.panel : undefined;
}

function summaryNativeActivityObservable(face) {
  const items = face?.hooks?.activityItems;
  const sections = face?.hooks?.sections;
  return typeof items?.getSnapshot === 'function' && typeof items?.subscribe === 'function'
    && typeof sections?.getSnapshot === 'function' && typeof sections?.subscribe === 'function'
    ? { items, sections } : undefined;
}

function createSummaryNativeScope(scope, capabilities) {
  const domain = { activity: undefined, forge: undefined, jobs: undefined };
  let snapshot = SUMMARY_NATIVE_ABSENT_STATE;
  let holdRelease;
  let disposed = false;
  const listeners = new Set();
  const slots = scope?.ctx?.slots;

  let activityRelease = [];
  const releaseActivityObservers = () => {
    for (const off of activityRelease) { try { off?.(); } catch {} }
    activityRelease = [];
  };

  const selectActivity = () => {
    const activity = domain.activity;
    const items = activity ? activity.items : undefined;
    const sections = activity ? activity.sections : undefined;
    if (!items || !sections) return SUMMARY_NATIVE_ABSENT_STATE.activitySelection;
    let bySession, roster;
    try { bySession = items.getSnapshot(); } catch { return SUMMARY_NATIVE_ABSENT_STATE.activitySelection; }
    try { roster = sections.getSnapshot(); } catch { roster = undefined; }
    const subagentRegistered = summaryActivityRosterContains(roster, 'subagents');
    const jobsRegistered = summaryActivityRosterContains(roster, 'background-jobs');
    const subagentItems = subagentRegistered
      ? selectSummaryActivityItems(bySession, scope.sessionId, 'subagents') : EMPTY_SUMMARY_ACTIVITY_ITEMS;
    const jobsItems = jobsRegistered
      ? selectSummaryActivityItems(bySession, scope.sessionId, 'background-jobs') : EMPTY_SUMMARY_ACTIVITY_ITEMS;
    return {
      available: true,
      subagentRegistered,
      jobsRegistered,
      subagentItems,
      jobsItems
    };
  };

  const summary = () => {
    const caps = capabilities.getSnapshot();
    const activity = domain.activity;
    const forge = domain.forge;
    const jobs = domain.jobs;
    return {
      activityEntry: caps.activityEntry,
      forgeEntries: caps,
      jobOutputEntry: caps.jobOutputEntry,
      activityItems: activity ? activity.items : SUMMARY_ABSENT,
      sections: activity ? activity.sections : SUMMARY_ABSENT,
      activitySelection: selectActivity(),
      panel: forge ? forge.panel : SUMMARY_ABSENT,
      jobs: jobs ? jobs.jobs : SUMMARY_ABSENT,
      actions: Object.freeze({
        ...(activity ? { activity: activity.actions } : {}),
        ...(forge ? { forge: forge.actions } : {}),
        ...(jobs ? { jobs: jobs.actions } : {})
      })
    };
  };

  const publish = () => {
    if (disposed) return;
    const next = summary();
    const a = next.activitySelection, b = snapshot.activitySelection;
    if (next.panel === snapshot.panel && next.activityItems === snapshot.activityItems
        && next.sections === snapshot.sections && next.jobs === snapshot.jobs
        && a.available === b.available && a.subagentRegistered === b.subagentRegistered
        && a.jobsRegistered === b.jobsRegistered
        && a.subagentItems === b.subagentItems && a.jobsItems === b.jobsItems
        && sameSummaryActions(next.actions, snapshot.actions)) return;
    snapshot = next;
    for (const listener of [...listeners]) {
      try { listener(); } catch (error) { console.error('codex-style: summary native scope listener failed', error); }
    }
  };

  const releaseActivity = () => {
    releaseActivityObservers();
    const release = holdRelease;
    holdRelease = undefined;
    try { release?.(); } catch {}
  };

  const rebuildActivity = entry => {
    releaseActivity();
    if (!entry || disposed) { domain.activity = undefined; return; }
    const face = summaryNativeInject(entry, []);
    const obs = summaryNativeActivityObservable(face);
    if (!obs) { domain.activity = undefined; return; }
    const actions = { watchActivityItems: typeof face.watchActivityItems === 'function' ? face.watchActivityItems : undefined };
    domain.activity = { ...obs, actions };
    activityRelease = [
      obs.items.subscribe(() => publish()),
      obs.sections.subscribe(() => publish())
    ];
    if (typeof actions.watchActivityItems === 'function') {
      try { holdRelease = actions.watchActivityItems(scope.sessionId); } catch { holdRelease = undefined; }
    }
  };

  const forgeActionsOf = face => ({
    refresh: typeof face?.refresh === 'function' ? face.refresh : undefined,
    remove: typeof face?.remove === 'function' ? face.remove : undefined,
    markReady: typeof face?.markReady === 'function' ? face.markReady : undefined,
    merge: typeof face?.merge === 'function' ? face.merge : undefined,
    autoMerge: typeof face?.autoMerge === 'function' ? face.autoMerge : undefined,
    readChecks: typeof face?.readChecks === 'function' ? face.readChecks : undefined,
    rerunChecks: typeof face?.rerunChecks === 'function' ? face.rerunChecks : undefined,
    requestReviews: typeof face?.requestReviews === 'function' ? face.requestReviews : undefined,
    reviewerCandidates: typeof face?.reviewerCandidates === 'function' ? face.reviewerCandidates : undefined,
    updateBranch: typeof face?.updateBranch === 'function' ? face.updateBranch : undefined,
    openLink: typeof face?.openLink === 'function' ? face.openLink : undefined,
    copyText: typeof face?.copyText === 'function' ? face.copyText : undefined,
    viewChanges: typeof face?.viewChanges === 'function' ? face.viewChanges : undefined
  });

  const rebuildForge = caps => {
    const sessionId = scope.sessionId;
    const entries = [caps.changeRequestsEntry, caps.forgeLocalEntry, caps.forgeCheckoutEntry, caps.forgeConnectionEntry];
    const faces = [];
    for (const entry of entries) {
      if (!summaryNativeFaceIsUsable(entry)) continue;
      const face = summaryNativeInject(entry, [sessionId]);
      const panel = summaryPanelObservable(face);
      if (face !== undefined && panel !== undefined) faces.push({ entry, face, panel });
    }
    if (faces.length === 0 || faces.some(item => item.panel !== faces[0].panel)) {
      domain.forge = undefined;
      return;
    }
    const primary = faces.find(item => item.entry === caps.changeRequestsEntry) ?? faces[0];
    domain.forge = {
      panel: faces[0].panel,
      actions: forgeActionsOf(primary.face)
    };
  };

  const rebuildJobs = entry => {
    if (!entry) { domain.jobs = undefined; return; }
    const face = summaryNativeInject(entry, [scope.sessionId]);
    const jobs = face?.hooks?.jobs;
    if (typeof jobs?.getSnapshot !== 'function' || typeof jobs?.subscribe !== 'function'
        || typeof face.observe !== 'function') { domain.jobs = undefined; return; }
    domain.jobs = { jobs, actions: { observe: face.observe } };
  };

  const reconcile = (next, previous) => {
    if (disposed || !scope.isCurrent()) return;
    if (!previous || next.activityEntry !== previous.activityEntry) rebuildActivity(next.activityEntry);
    const forgeEntries = [next.changeRequestsEntry, next.forgeLocalEntry, next.forgeCheckoutEntry, next.forgeConnectionEntry];
    const previousForge = previous
      ? [previous.changeRequestsEntry, previous.forgeLocalEntry, previous.forgeCheckoutEntry, previous.forgeConnectionEntry] : [];
    if (!previous || forgeEntries.some((entry, index) => entry !== previousForge[index])) rebuildForge(next);
    if (!previous || next.jobOutputEntry !== previous.jobOutputEntry) rebuildJobs(next.jobOutputEntry);
  };

  let previousCaps;
  const offCaps = capabilities.subscribe(() => {
    if (disposed || !scope.isCurrent()) return;
    const next = capabilities.getSnapshot();
    reconcile(next, previousCaps);
    previousCaps = next;
    publish();
  });
  previousCaps = capabilities.getSnapshot();
  reconcile(previousCaps, undefined);
  snapshot = summary();

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scope.signal?.removeEventListener?.('abort', dispose);
    releaseActivity();
    offCaps?.();
    listeners.clear();
    domain.activity = domain.forge = domain.jobs = undefined;
  };
  scope.signal?.addEventListener?.('abort', dispose, { once: true });
  const native = {
    getSnapshot: () => snapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    dispose,
    isCurrent: () => !disposed && scope.isCurrent()
  };
  Object.defineProperty(native, 'slots', { value: slots, enumerable: false });
  return native;
}

function isCurrentSummaryNativeAction(scope, native, activityId, itemId) {
  if (!scope?.isCurrent?.() || !native?.isCurrent?.()) return undefined;
  const snapshot = native.getSnapshot();
  if (snapshot.activityItems === SUMMARY_ABSENT) return undefined;
  const rows = selectSummaryActivityItems(snapshot.activityItems.getSnapshot(), scope.sessionId, activityId);
  return rows.find(item => item.id === itemId);
}

function summaryActivityPanelAvailable(nativeSnapshot) {
  const panel = nativeSnapshot?.panel;
  return Boolean(panel && panel !== SUMMARY_ABSENT
    && typeof panel.getSnapshot === 'function' && typeof panel.subscribe === 'function');
}

function useSummaryNativeScope(scope, capabilities) {
  const native = useMemo(() => capabilities
    ? createSummaryNativeScope(scope, capabilities)
    : SUMMARY_NATIVE_LEGACY_EMPTY, [scope, capabilities]);
  useEffect(() => () => native.dispose?.(), [native]);
  const snapshot = useSource(native);
  return { native, snapshot };
}

function summaryNativeActivityAvailable(nativeSnapshot, activityId) {
  const items = nativeSnapshot?.activityItems;
  if (!items || items === SUMMARY_ABSENT || typeof items.getSnapshot !== 'function') return false;
  const sections = nativeSnapshot.sections;
  if (!sections || sections === SUMMARY_ABSENT || typeof sections.getSnapshot !== 'function') return true;
  try {
    const roster = sections.getSnapshot();
    if (!Array.isArray(roster)) return true;
    return roster.some(section => section?.kind === 'activity' && section.id === activityId);
  } catch {
    return true;
  }
}

function summaryNativeActivityItems(nativeSnapshot, sessionId, activityId) {
  const items = nativeSnapshot?.activityItems;
  if (!items || items === SUMMARY_ABSENT || typeof items.getSnapshot !== 'function') return undefined;
  return selectSummaryActivityItems(items.getSnapshot(), sessionId, activityId);
}

function summaryNativeActivityMeta(nativeSnapshot, activityId) {
  const sections = nativeSnapshot?.sections;
  if (!sections || sections === SUMMARY_ABSENT || typeof sections.getSnapshot !== 'function') return undefined;
  try {
    const roster = sections.getSnapshot();
    return Array.isArray(roster) ? roster.find(section => section?.kind === 'activity' && section.id === activityId) : undefined;
  } catch {
    return undefined;
  }
}

function selectSummaryNativeSubagents(nativeSnapshot, sessionId) {
  return summaryNativeActivityAvailable(nativeSnapshot, 'subagents')
    ? summaryNativeActivityItems(nativeSnapshot, sessionId, 'subagents') : undefined;
}

function summaryActivityItemIsGoto(item) {
  return item?.action?.kind === 'goto' && typeof item.action.onClick === 'function';
}

function summaryNativeActivityRoster(nativeSnapshot, activityId) {
  const sections = nativeSnapshot?.sections;
  if (!sections || sections === SUMMARY_ABSENT || typeof sections.getSnapshot !== 'function') return true;
  const roster = sections.getSnapshot();
  if (!Array.isArray(roster)) return true;
  return roster.some(section => section?.kind === 'activity' && section.id === activityId);
}

function summaryActivityRosterContains(roster, activityId) {
  if (!Array.isArray(roster)) return true;
  return roster.some(section => section?.kind === 'activity' && section.id === activityId);
}

function summaryNativeActivityItemsSource(nativeSnapshot) {
  const items = nativeSnapshot?.activityItems;
  return items && items !== SUMMARY_ABSENT && typeof items.getSnapshot === 'function' && typeof items.subscribe === 'function'
    ? items : SUMMARY_ABSENT;
}

function summaryNativeActivityRows(nativeSnapshot, sessionId, activityId) {
  const items = nativeSnapshot?.activityItems;
  if (!items || items === SUMMARY_ABSENT || typeof items.getSnapshot !== 'function') return undefined;
  if (!summaryNativeActivityRoster(nativeSnapshot, activityId)) return EMPTY_SUMMARY_ACTIVITY_ITEMS;
  return selectSummaryActivityItems(items.getSnapshot(), sessionId, activityId);
}

function summaryNativeActivityGroups(items) {
  const groups = { ongoing: [], settled: [] };
  const tier = { attention: 0, running: 1, waiting: 2 };
  const ongoing = [], settled = [];
  for (const item of items) (Object.hasOwn(tier, item.status) ? ongoing : settled).push(item);
  ongoing.sort((a, b) => tier[a.status] - tier[b.status]);
  settled.sort((a, b) => {
    const ta = typeof a.time === 'number' ? a.time : undefined;
    const tb = typeof b.time === 'number' ? b.time : undefined;
    if (ta === tb) return 0;
    if (ta === undefined) return 1;
    if (tb === undefined) return -1;
    return tb - ta;
  });
  return { ongoing, settled };
}

function summaryNativeItemStatusKey(status) {
  switch (status) {
    case 'attention': return 'statusAttention';
    case 'running': return 'statusRunning';
    case 'waiting': return 'statusWaiting';
    case 'done': return 'statusDone';
    case 'failed': return 'statusFailed';
    case 'canceled': return 'statusCanceled';
    case 'inactive': return 'statusInactive';
    default: return 'unknownStatus';
  }
}

function summaryNativeStatusTimeText(time) {
  if (typeof time === 'string') return time;
  return null;
}

function summaryNativeTimeIsLive(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function summaryNativeItemSummaryText(item) {
  return { title: summaryText(item?.text) ? item.text : (summaryText(item?.id) ? item.id : '') };
}

function summaryNativeChangeRequestUrl(value) {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function summaryNativeChangeRequestNumber(entry) {
  const ref = entry?.ref;
  if (summaryRecord(ref) && Number.isSafeInteger(ref.number) && ref.number >= 0) return ref.number;
  return null;
}

function summaryNativeChangeRequestFailure(entry) {
  const update = entry?.update;
  if (summaryRecord(update) && summaryRecord(update.failure)) return update.failure;
  return null;
}

function summaryNativeChangeRequestSnapshot(entry) {
  return summaryRecord(entry?.snapshot) ? entry.snapshot : null;
}

function summaryNativeChangeRequestStatusText(snapshot, failure, entry, t) {
  if (entry?.ref === null) return t('changeRequestUnserved');
  if (failure) return t('changeRequestFailure', { code: failure.code || 'unavailable' });
  if (!snapshot) return t('changeRequestUnread');
  if (snapshot.state === 'open') return snapshot.draft ? t('changeRequestDraft') : t('changeRequestOpen');
  if (snapshot.state === 'merged') return t('changeRequestMerged');
  if (snapshot.state === 'closed') return t('changeRequestClosed');
  return t('unknownStatus');
}

function summaryNativeChangeRequestTitle(entry, snapshot, t) {
  if (summaryText(snapshot?.title)) return snapshot.title;
  if (summaryText(entry?.url)) return entry.url;
  return t('changeRequests');
}

function summaryNativeRerunnable(checks) {
  const pending = new Set(checks.flatMap(check => check?.state === 'pending' && check.rerun !== null && check.rerun !== undefined ? [check.rerun] : []));
  return checks.some(check => check?.state === 'failure' && check.rerun !== null && check.rerun !== undefined && !pending.has(check.rerun));
}

function summaryNativeChecksRollup(snapshot) {
  const checks = Array.isArray(snapshot?.checks) ? snapshot.checks : [];
  const failed = checks.filter(check => check?.state === 'failure').length;
  const pending = checks.filter(check => check?.state === 'pending').length;
  const cancelled = checks.filter(check => check?.state === 'cancelled').length;
  if (snapshot?.checksTruncated) return { kind: 'truncated', count: checks.length, failed, pending, cancelled };
  if (failed > 0) return { kind: 'failed', count: failed, failed, pending, cancelled };
  if (pending > 0) return { kind: 'pending', count: pending, failed, pending, cancelled };
  if (cancelled > 0) return { kind: 'cancelled', count: cancelled, failed, pending, cancelled };
  return { kind: 'passed', count: checks.length, failed, pending, cancelled };
}

function summaryNativeJobOutputView(jobsSnapshot, sessionId, jobId) {
  const observed = jobsSnapshot?.observed;
  if (!summaryRecord(observed)) return undefined;
  return observed[String(jobId)];
}

function summaryNativeJobsRows(jobsSnapshot, sessionId) {
  const rows = jobsSnapshot?.rows;
  if (!summaryRecord(rows)) return EMPTY_SUMMARY_ACTIVITY_ITEMS;
  const sessionRows = rows[String(sessionId)];
  return Array.isArray(sessionRows) ? sessionRows : EMPTY_SUMMARY_ACTIVITY_ITEMS;
}

function summaryNativeJobById(jobsSnapshot, sessionId, item) {
  const id = item?.id;
  if (!summaryText(id)) return undefined;
  return summaryNativeJobsRows(jobsSnapshot, sessionId).find(job => String(job.id) === id);
}

function summaryNativeJobObservable(job) {
  if (!summaryRecord(job)) return false;
  return job.status === 'running' || job.status === 'stopping' || (Number.isSafeInteger(job.output?.total) && job.output.total > 0);
}

function summaryNativeJobStopAvailable(item) {
  if (!summaryRecord(item) || typeof item.onStop !== 'function') return false;
  return ['running', 'attention', 'waiting'].includes(item.status);
}

function summaryNativeJobStopFailureText(error) {
  if (error && typeof error.message === 'string' && error.message.trim()) return error.message;
  return null;
}

function summaryNativeChangeRequestFailureText(failure, t) {
  if (!summaryRecord(failure)) return t('changeRequestFailure', { code: 'unavailable' });
  return t('changeRequestFailure', { code: summaryText(failure.code) ? failure.code : 'unavailable' });
}

function summaryNativeChangeRequestCanView(entry, snapshot) {
  return Boolean(snapshot && entry?.ref !== null && entry?.ref !== undefined);
}

function summaryNativeChangeRequestCanMarkReady(snapshot) {
  return Boolean(snapshot && snapshot.state === 'open' && snapshot.draft === true);
}

function summaryNativeMergeMethods(snapshot) {
  return Array.isArray(snapshot?.mergeMethods) ? snapshot.mergeMethods.filter(method =>
    method === 'merge' || method === 'squash' || method === 'rebase') : [];
}

function summaryNativeMergeMethodValid(snapshot, method) {
  return summaryNativeMergeMethods(snapshot).includes(method);
}

function summaryNativeMergeAvailable(snapshot) {
  return Boolean(snapshot && snapshot.state === 'open' && snapshot.draft === false &&
    snapshot.mergeReady === true && summaryNativeMergeMethods(snapshot).length > 0);
}

function summaryNativeAutoMergeEnableAvailable(snapshot) {
  return Boolean(snapshot && snapshot.state === 'open' && snapshot.draft === false &&
    snapshot.autoMerge?.canEnable === true && summaryNativeMergeMethods(snapshot).length > 0);
}

function summaryNativeAutoMergeDisableAvailable(snapshot) {
  return Boolean(snapshot && snapshot.autoMerge?.enabled === true && snapshot.autoMerge?.canDisable === true);
}

function summaryNativeRerunChecksAvailable(snapshot) {
  return Boolean(snapshot && snapshot.state === 'open' && snapshot.canRerunChecks === true &&
    Array.isArray(snapshot.checks) && summaryNativeRerunnable(snapshot.checks));
}

function summaryNativeUpdateBranchAvailable(snapshot) {
  return Boolean(snapshot && Array.isArray(snapshot.branchUpdates) && snapshot.branchUpdates.length > 0);
}

function summaryNativeReviewersAvailable(snapshot) {
  return Boolean(snapshot && snapshot.canRequestReviews === true && snapshot.state === 'open');
}

function summaryNativeRequestReviewsMethod(snapshot, reviewer) {
  if (!summaryNativeReviewersAvailable(snapshot) || !summaryRecord(reviewer)) return null;
  if (!['user', 'team', 'bot'].includes(reviewer.kind)) return null;
  if (!summaryText(reviewer.login)) return null;
  return { kind: reviewer.kind, login: reviewer.login };
}

function summaryNativeRerunGroupPending(checks, rerun) {
  return (Array.isArray(checks) ? checks : []).some(check =>
    check?.state === 'pending' && check?.rerun !== null && check?.rerun !== undefined && check.rerun === rerun);
}

function summaryNativeRerunCheck(snapshot, rerun) {
  if (!summaryNativeRerunChecksAvailable(snapshot)) return null;
  if (!summaryText(rerun) || summaryNativeRerunGroupPending(snapshot.checks, rerun)) return null;
  const exists = snapshot.checks.some(check => check?.state === 'failure' && check?.rerun === rerun);
  return exists ? rerun : null;
}

function summaryNativeReviewerCandidatesValid(value) {
  if (!Array.isArray(value)) return false;
  return value.every(candidate => summaryRecord(candidate) &&
    ['user', 'team', 'bot'].includes(candidate.kind) && summaryText(candidate.login));
}

function summaryNativeActionEntry(entry) {
  return {
    url: entry.url,
    ref: entry.ref ?? null,
    forge: entry.forge ?? null,
    snapshot: summaryNativeChangeRequestSnapshot(entry),
    reviewRevision: entry.reviewRevision ?? 0,
    update: entry.update ?? null
  };
}

function summaryNativeActionStillBound(panelSnapshot, url, snapshot, headSha) {
  const decoded = decodeSummaryNativeForgePanel(panelSnapshot);
  if (!decoded) return null;
  const entry = decoded.changeRequests.find(candidate => candidate.url === url);
  if (!entry) return null;
  const current = summaryNativeChangeRequestSnapshot(entry);
  if (!current) return null;
  if (headSha !== undefined && current.headSha !== headSha) return null;
  if (snapshot !== undefined && (current.ref?.number !== snapshot.ref?.number ||
      current.state !== snapshot.state || current.url !== snapshot.url)) return null;
  return entry;
}

function summaryNativeActionConfirmedHead(entry, snapshot) {
  return {
    url: entry.url,
    headSha: snapshot?.headSha,
    snapshot
  };
}

function useSummaryNativeForge(scope, nativeSnapshot, capabilities) {
  const panel = summaryActivityPanelAvailable(nativeSnapshot) ? nativeSnapshot.panel : SUMMARY_ABSENT;
  const snapshot = useSource(panel);
  const decoded = useMemo(() => panel === SUMMARY_ABSENT ? null : decodeSummaryNativeForgePanel(snapshot),
    [panel, snapshot]);
  const registry = useSource(capabilities?.tabs ?? SUMMARY_ABSENT);
  const address = summaryChangeReviewAddress({ scope });
  const reviewType = useSource(useMemo(() => registry?.subscribe ? {
    subscribe: listener => registry.subscribe(listener),
    getSnapshot: () => summaryChangeReviewType(registry, address)
  } : SUMMARY_ABSENT, [registry, address]));
  return {
    available: panel !== SUMMARY_ABSENT,
    panel,
    snapshot,
    decoded,
    reviewType,
    request: useMemo(() => panel === SUMMARY_ABSENT ? null : { kind: 'native', scope, panel, snapshot },
      [panel, scope, snapshot]),
    result: decoded
  };
}

function isCurrentSummaryNativeChange(native, request) {
  if (!request || request.kind !== 'native') return false;
  const { scope, panel, snapshot } = request;
  return Boolean(native?.isCurrent?.() && scope?.isCurrent?.()
    && native.getSnapshot().panel === panel
    && panel.getSnapshot() === snapshot);
}

function isCurrentSummaryChange(capabilities, request) {
  const { scope, forge, refreshSource, refresh } = request ?? {};
  return Boolean(scope?.isCurrent() && forge && !forge.signal.aborted &&
    capabilities?.forge?.getSnapshot() === forge && (!refreshSource || refreshSource.getSnapshot() === refresh));
}

function useSummaryChanges(scope, capabilities) {
  if (!capabilities) return { kind: 'forge', forge: undefined, request: null, reviewType: undefined, result: undefined };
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
  if (!capabilities) return { kind: 'workspace', request: null, reviewType: undefined, result: undefined };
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

function summaryNativeChangeStillCurrent(native, request, data, file) {
  if (!isCurrentSummaryNativeChange(native, request)) return false;
  if (!file || !summaryChangeCount(file.index)) return false;
  const current = decodeSummaryNativeForgePanel(request.panel.getSnapshot());
  const currentFile = current?.data?.files?.[file.index];
  if (!currentFile) return false;
  return currentFile.index === file.index
    && currentFile.path === file.path
    && currentFile.display === file.display
    && currentFile.added === file.added
    && currentFile.deleted === file.deleted
    && currentFile.binary === file.binary
    && current.data.base === data?.base;
}

function openSummaryChange(ctx, capabilities, request, data, file, native) {
  if (!file || !summaryChangeCount(file.index)) return;
  if (request?.kind === 'native') {
    if (!summaryNativeChangeStillCurrent(native, request, data, file)) return;
    const address = summaryChangeReviewAddress(request);
    if (!summaryChangeReviewType(capabilities?.tabs?.getSnapshot(), address)) return 'changeReviewUnavailable';
    try {
      ctx.sidebarRight.openResource(address, { params: { path: file.path } });
    } catch {
      if (summaryNativeChangeStillCurrent(native, request, data, file)) return 'changeReviewError';
    }
    return;
  }
  if (data?.files?.[file.index] !== file || !isCurrentSummaryChange(capabilities, request)) return;
  const address = summaryChangeReviewAddress(request);
  if (!summaryChangeReviewType(capabilities?.tabs?.getSnapshot(), address)) return 'changeReviewUnavailable';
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

function summaryNativeForgeActionsOf(native) {
  return native?.getSnapshot?.()?.actions?.forge ?? {};
}

function summaryNativeActionAllowed(scope, native, action) {
  return Boolean(scope?.isCurrent?.() && native?.isCurrent?.() && typeof action === 'function');
}

function summaryNativeForgeCall(scope, native, action, ...args) {
  if (!summaryNativeActionAllowed(scope, native, action)) return { ok: false, reason: 'stale' };
  try {
    const result = action(...args);
    return { ok: true, result };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

function summaryNativeForgeWrite(scope, native, action, ...args) {
  const called = summaryNativeForgeCall(scope, native, action, ...args);
  if (!called.ok) return Promise.resolve({ ok: false, reason: called.reason });
  let promise;
  try { promise = Promise.resolve(called.result); }
  catch { return Promise.resolve({ ok: false, reason: 'failed' }); }
  return promise.then(() => ({ ok: true }), error => ({ ok: false, reason: summaryNativeForgeFailureReason(error) }));
}

function summaryNativeForgeFailureReason(error) {
  if (error && typeof error.message === 'string' && error.message.trim()) return error.message;
  return 'failed';
}

function summaryNativeForgeAsync(scope, native, action, ...args) {
  const called = summaryNativeForgeCall(scope, native, action, ...args);
  if (!called.ok) return Promise.resolve({ ok: false, reason: called.reason });
  return Promise.resolve(called.result).then(value => ({ ok: true, value }),
    error => ({ ok: false, reason: summaryNativeForgeFailureReason(error) }));
}

function summaryNativeForgeForgetHead(confirmed) {
  return confirmed ? { ...confirmed, stale: true } : null;
}

function summaryNativeCopyText(scope, native, text, notify) {
  const action = summaryNativeForgeActionsOf(native).copyText;
  if (typeof action !== 'function') return false;
  if (!summaryNativeActionAllowed(scope, native, action)) return false;
  try { action(text); return true; }
  catch { return false; }
}

function summaryNativeOpenLink(scope, native, url) {
  const action = summaryNativeForgeActionsOf(native).openLink;
  if (typeof action !== 'function' || !summaryNativeActionAllowed(scope, native, action)) return false;
  try { action(url); return true; }
  catch { return false; }
}

function summaryNativeViewChanges(scope, native, entry) {
  const action = summaryNativeForgeActionsOf(native).viewChanges;
  if (typeof action !== 'function' || !summaryNativeActionAllowed(scope, native, action)) return false;
  const snapshot = summaryNativeChangeRequestSnapshot(entry);
  if (!summaryNativeChangeRequestCanView(entry, snapshot)) return false;
  try { action(summaryNativeActionEntry(entry)); return true; }
  catch { return false; }
}

function summaryNativePanelQuery(scope, native) {
  return native?.getSnapshot?.()?.panel?.getSnapshot?.() ?? null;
}

function summaryNativeForgeCurrentEntry(scope, native, url) {
  const snapshot = summaryNativePanelQuery(scope, native);
  const decoded = decodeSummaryNativeForgePanel(snapshot);
  if (!decoded || decoded.disconnected) return undefined;
  return decoded.changeRequests.find(entry => entry.url === url);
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

function hasRenderableSummaryChanges(changes) {
  if (changes?.kind === 'native') {
    return hasRenderableSummaryNativeChanges(changes.result, changes.request?.snapshot);
  }
  const { request, result } = changes ?? {};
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
  const data = summaryRecord(result?.data) ? result.data : null;
  const files = Array.isArray(data?.files) ? data.files : [];
  const stats = data ? summaryChangeStats(t, data) : null;
  const review = file => {
    if (changes.kind === 'workspace') openSummaryWorkspaceChange(ctx, capabilities, request, data, file);
    else openSummaryChange(ctx, capabilities, request, data, file, changes.native);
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
    changes.kind === 'native' && result.disconnected &&
      h('div', { className: 'dsc-summary-notice', role: 'status' }, t('nativeDisconnected')),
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

function summaryNativeAgentStatusLabelKey(status) {
  return summaryNativeItemStatusKey(status);
}

function summaryNativeAgentGroupKey(status) {
  switch (status) {
    case 'attention': return 'attention';
    case 'running': return 'running';
    case 'waiting': return 'waiting';
    case 'done': return 'completed';
    case 'failed': return 'failed';
    case 'canceled': return 'canceled';
    case 'inactive': return 'inactive';
    default: return 'unknownStatus';
  }
}

function summaryNativeAgentStatusOrder() {
  return ['attention', 'running', 'waiting', 'completed', 'failed', 'canceled', 'inactive', 'unknownStatus'];
}

function summaryNativeAgentGroupLabel(t, key, count, hasDetail) {
  const labels = {
    running: 'runningGroup', attention: 'attentionGroup', waiting: 'waitingGroup',
    completed: 'completedAgentsCount', failed: 'failedGroup', canceled: 'canceledGroup',
    inactive: 'inactiveGroup', unknownStatus: 'unknownGroup'
  };
  const text = t(labels[key] ?? 'unknownGroup').replace('{count}', String(count));
  return hasDetail ? text : text;
}

function summaryNativeAgentEntry(item, index) {
  const row = {
    id: item.id,
    title: summaryText(item.text) ? item.text : item.id,
    status: item.status,
    group: summaryNativeAgentGroupKey(item.status),
    time: item.time,
    action: item.action,
    onStop: item.onStop,
    details: item.details,
    index
  };
  return row;
}

function summaryNativeGroupAgents(rows) {
  const groups = {};
  for (const key of summaryNativeAgentStatusOrder()) groups[key] = [];
  for (const row of rows) (groups[row.group] ?? groups.unknownStatus).push(row);
  return groups;
}

function summaryNativeClockInterval(items) {
  let settled = false;
  for (const item of items ?? []) {
    if (typeof item?.time !== 'number' || !Number.isFinite(item.time)) continue;
    if (item.status === 'running' || item.status === 'attention' || item.status === 'waiting') return 1000;
    settled = true;
  }
  return settled ? 30000 : null;
}

function summaryNativeClockVisible(panelRef) {
  const panel = panelRef?.current;
  if (!panel) return true;
  if (typeof panel.getBoundingClientRect !== 'function') return true;
  const rect = panel.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

const SUMMARY_CLOCK_CONTEXT = typeof React.createContext === 'function' ? React.createContext(Date.now()) : null;

function summaryUseClock({ interval, scope, panelRef }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!interval || !scope?.isCurrent?.()) return undefined;
    let timer;
    const stop = () => { if (timer !== undefined) { clearInterval(timer); timer = undefined; } };
    const tick = () => {
      if (!scope.isCurrent() || document.visibilityState === 'hidden' || !summaryNativeClockVisible(panelRef)) {
        stop();
        return;
      }
      setNow(Date.now());
    };
    const start = () => {
      stop();
      if (!scope.isCurrent() || document.visibilityState === 'hidden' || !summaryNativeClockVisible(panelRef)) return;
      setNow(Date.now());
      timer = setInterval(tick, interval);
    };
    const onVisibility = () => { if (document.visibilityState === 'hidden') stop(); else start(); };
    const onAbort = () => stop();
    scope.signal?.addEventListener?.('abort', onAbort, { once: true });
    document.addEventListener('visibilitychange', onVisibility);
    start();
    return () => {
      stop();
      scope.signal?.removeEventListener?.('abort', onAbort);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [interval, scope, panelRef]);
  return now;
}

function SummaryClockProvider({ interval, scope, panelRef, children }) {
  const now = summaryUseClock({ interval, scope, panelRef });
  if (!SUMMARY_CLOCK_CONTEXT) return children;
  return h(SUMMARY_CLOCK_CONTEXT.Provider, { value: now }, children);
}

function SummaryTimeText({ row, className, children }) {
  const now = SUMMARY_CLOCK_CONTEXT ? React.useContext(SUMMARY_CLOCK_CONTEXT) : Date.now();
  const text = summaryNativeAgentTimeText(row, now);
  return text === null ? null : h('span', { className }, children ?? text);
}

function summaryNativeAgentTimeText(row, now) {
  const value = row.time;
  if (typeof value === 'string') return value;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const elapsed = Math.max(0, now - value);
  if (row.status === 'running') {
    const seconds = Math.floor(elapsed / 1000);
    return seconds < 60 ? seconds + 's' : Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's';
  }
  const seconds = Math.floor(elapsed / 1000);
  if (seconds < 60) return seconds + 's';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes + 'm';
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + 'h';
  return Math.floor(hours / 24) + 'd';
}

const SUMMARY_CHANGE_REQUEST_PREVIEW = 3;

function summaryNativeChangeRequestSummary(snapshot, t) {
  if (!snapshot) return t('changeRequestLoading');
  const checks = summaryNativeChecksRollup(snapshot);
  if (checks.kind === 'failed') return t('changeChecksFailed').replace('{count}', String(checks.count));
  if (checks.kind === 'pending') return t('changeChecksPending').replace('{count}', String(checks.count));
  if (checks.kind === 'cancelled') return t('changeChecksCancelled').replace('{count}', String(checks.count));
  if (checks.kind === 'truncated') return t('changeChecksTruncated').replace('{count}', String(checks.count));
  if (snapshot.checksRollup === 'success') return t('changeChecksPassed');
  return t('changeChecksNone');
}

function summaryNativeChangeRequestStats(t, snapshot) {
  if (!snapshot) return null;
  const added = summaryChangeCount(snapshot.additions) ? snapshot.additions : null;
  const deleted = summaryChangeCount(snapshot.deletions) ? snapshot.deletions : null;
  if (added === null && deleted === null) return null;
  return summaryChangeStats(t, { added, deleted });
}

function summaryNativeRequestStatus(t, entry, snapshot, failure) {
  const number = summaryNativeChangeRequestNumber(entry);
  const status = summaryNativeChangeRequestStatusText(snapshot, failure, entry, t);
  return number === null ? status : '#' + number + ' · ' + status;
}

function summaryNativeMergeMethodLabel(t, method) {
  return t(method === 'squash' ? 'mergeMethodSquash' : method === 'rebase' ? 'mergeMethodRebase' : 'mergeMethodMerge');
}

function summaryNativeSignInRow({ signIn, t, copyText, signInNotice }) {
  if (!signIn) return null;
  const host = signIn.host || signIn.forge || '';
  const state = signIn.readiness?.state ?? '';
  const reason = signIn.readiness?.message || '';
  const label = state === 'tool-missing' ? t('signInToolMissing').replace('{forge}', signIn.forge || host).replace('{reason}', reason || state)
    : state === 'unauthenticated' ? t('changeSignInNeeded').replace('{host}', host)
      : t('signInUnavailable').replace('{host}', host).replace('{reason}', reason || state);
  return h('div', { className: 'dsc-summary-request-item dsc-summary-signin', key: 'signin', 'data-dsc-summary-signin': state },
    h('div', { className: 'dsc-summary-row dsc-summary-request-row' },
      h(Icon, { name: 'shield', size: 14 }),
      h('span', { className: 'dsc-summary-label', title: reason || host }, label)),
    reason && h('div', { className: 'dsc-summary-notice' }, reason),
    signIn.readiness?.command && h('div', { className: 'dsc-summary-request-detail' },
      h('code', { className: 'dsc-summary-command' }, signIn.readiness.command),
      h('button', {
        type: 'button', className: 'dsc-summary-inline-action',
        onClick: () => copyText(signIn.readiness.command, 'signin')
      }, t(signInNotice === 'copied' ? 'copied' : signInNotice === 'copyFailed' ? 'copyFailed' : 'copyCommand'))));
}

function SummaryChangeRequestRow({ entry, t, scope, native, rememberFocus, openLink, viewChanges, copyText, onToggle, expanded, onAction, busy, checkOverride, reviewersOpen, reviewerQuery, onReviewerQuery, reviewerState, onReviewerSelect, onCloseReviewers }) {
  const url = entry.url;
  const snapshot = summaryNativeChangeRequestSnapshot(entry);
  const failure = summaryNativeChangeRequestFailure(entry);
  const title = summaryNativeChangeRequestTitle(entry, snapshot, t);
  const statusText = summaryNativeRequestStatus(t, entry, snapshot, failure);
  const canView = summaryNativeChangeRequestCanView(entry, snapshot);
  const stats = summaryNativeChangeRequestStats(t, snapshot);
  const detailSnapshot = checkOverride && checkOverride.url === url && checkOverride.headSha === snapshot?.headSha
    ? { ...snapshot, ...checkOverride.snapshot } : snapshot;
  const open = event => {
    const modified = Boolean(event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button === 1));
    if (event) event.preventDefault();
    if (!scope.isCurrent()) return;
    if (!modified && canView && viewChanges(entry)) return;
    openLink(url);
  };
  const details = [];
  if (expanded) {
    if (failure && entry.ref !== null) {
      details.push(h('div', { className: 'dsc-summary-notice dsc-summary-request-notice', role: 'alert', key: 'failure' },
        summaryNativeChangeRequestFailureText(failure, t),
        h('button', { type: 'button', className: 'dsc-summary-inline-action', onClick: () => onAction('retry', entry) }, t('retry'))));
    }
    if (entry.ref === null) {
      details.push(h('div', { className: 'dsc-summary-notice dsc-summary-request-notice', key: 'unserved' },
        t('changeRequestUnserved')));
    }
    if (detailSnapshot) {
      const branchText = [detailSnapshot.headBranch, detailSnapshot.baseBranch].filter(Boolean).join(' → ');
      details.push(h('div', { className: 'dsc-summary-request-detail', key: 'identity' },
        branchText + (detailSnapshot.headSha ? ' · ' + detailSnapshot.headSha.slice(0, 7) : '')));
      const checks = Array.isArray(detailSnapshot.checks) ? detailSnapshot.checks : [];
      const checksText = summaryNativeChangeRequestSummary(detailSnapshot, t);
      details.push(h('div', { className: 'dsc-summary-request-detail', key: 'checks' },
        h('span', null, t('changeChecks') + ': ' + checksText),
        checks.length > 0 && h('span', null, ' · ' + checks.slice(0, 3).map(check => check?.name).filter(Boolean).join(', ')),
        detailSnapshot.checksTruncated && h('button', {
          type: 'button', className: 'dsc-summary-inline-action', disabled: Boolean(busy[url + ':checks']),
          onClick: () => onAction('readChecks', entry)
        }, t('loadChecks'))));
      if (detailSnapshot.state === 'open') {
        const reviewKey = detailSnapshot.reviewDecision === 'approved' ? 'reviewApproved'
          : detailSnapshot.reviewDecision === 'changes-requested' ? 'reviewChangesRequested'
            : detailSnapshot.reviewDecision === 'review-required' ? 'reviewRequired' : 'reviewNone';
        const mergeKey = detailSnapshot.mergeability === 'mergeable' ? 'mergeClean'
          : detailSnapshot.mergeability === 'conflicting' ? 'mergeConflicting' : 'mergeUnknown';
        details.push(h('div', { className: 'dsc-summary-request-detail', key: 'review-merge' },
          h('span', null, t(reviewKey)),
          h('span', null, ' · ' + t(mergeKey)),
          summaryChangeCount(detailSnapshot.unresolvedThreads) && h('span', null,
            ' · ' + t('unresolvedThreads').replace('{count}', String(detailSnapshot.unresolvedThreads)))));
      }
      const actions = summaryNativeForgeActionsOf(native);
      const buttons = [];
      if (typeof actions.markReady === 'function' && summaryNativeChangeRequestCanMarkReady(detailSnapshot)) {
        buttons.push(h('button', { type: 'button', key: 'ready', className: 'dsc-summary-inline-action',
          disabled: Boolean(busy[url + ':ready']), onClick: () => onAction('markReady', entry) }, t('markReady')));
      }
      if (typeof actions.rerunChecks === 'function' && summaryNativeRerunChecksAvailable(detailSnapshot)) {
        buttons.push(h('button', { type: 'button', key: 'rerun', className: 'dsc-summary-inline-action',
          disabled: Boolean(busy[url + ':rerun']), onClick: () => onAction('rerunChecks', entry) }, t('rerunChecks')));
      }
      if (typeof actions.remove === 'function') {
        buttons.push(h('button', { type: 'button', key: 'remove', className: 'dsc-summary-inline-action',
          disabled: Boolean(busy[url + ':remove']), onClick: () => onAction('remove', entry) }, t('removeChangeRequest')));
      }
      if (typeof actions.copyText === 'function') {
        buttons.push(h('button', { type: 'button', key: 'copy', className: 'dsc-summary-inline-action',
          onClick: () => copyText(url, url) }, t('copyLink')));
      }
      if (buttons.length) details.push(h('div', { className: 'dsc-summary-request-actions', key: 'actions' }, ...buttons));
      if (summaryNativeMergeAvailable(detailSnapshot) && typeof actions.merge === 'function') {
        details.push(h('div', { className: 'dsc-summary-request-actions', key: 'merge' },
          detailSnapshot.mergeMethods.filter(method => summaryNativeMergeMethodValid(detailSnapshot, method)).map(method =>
            h('button', {
              type: 'button', key: method, className: 'dsc-summary-inline-action',
              disabled: Boolean(busy[url + ':merge']), onClick: () => onAction('merge', entry, method)
            }, t('mergeChangeRequest').replace('{method}', () => summaryNativeMergeMethodLabel(t, method))))));
      }
      const autoMerge = detailSnapshot.autoMerge;
      if (summaryNativeAutoMergeDisableAvailable(detailSnapshot) && typeof actions.autoMerge === 'function') {
        details.push(h('div', { className: 'dsc-summary-request-actions', key: 'auto-merge-off' },
          h('button', {
            type: 'button', className: 'dsc-summary-inline-action',
            disabled: Boolean(busy[url + ':autoMerge']), onClick: () => onAction('autoMergeOff', entry)
          }, t('disableAutoMerge'))));
      } else if (summaryNativeAutoMergeEnableAvailable(detailSnapshot) && typeof actions.autoMerge === 'function') {
        details.push(h('div', { className: 'dsc-summary-request-actions', key: 'auto-merge-on' },
          detailSnapshot.mergeMethods.filter(method => summaryNativeMergeMethodValid(detailSnapshot, method)).map(method =>
            h('button', {
              type: 'button', key: method, className: 'dsc-summary-inline-action',
              disabled: Boolean(busy[url + ':autoMerge']),
              onClick: () => onAction('autoMergeOn', entry, method)
            }, t('enableAutoMerge').replace('{method}', () => summaryNativeMergeMethodLabel(t, method))))));
      }
      if (autoMerge?.enabled === true) {
        details.push(h('div', { className: 'dsc-summary-request-detail', key: 'auto-merge-state' },
          t('autoMergeOn') + (autoMerge.method ? ' · ' + summaryNativeMergeMethodLabel(t, autoMerge.method) : '') +
          (autoMerge.enabledBy ? ' · ' + autoMerge.enabledBy : '')));
      }
      if (summaryNativeUpdateBranchAvailable(detailSnapshot) && typeof actions.updateBranch === 'function') {
        details.push(h('div', { className: 'dsc-summary-request-actions', key: 'branch' },
          detailSnapshot.branchUpdates.map(method => h('button', {
            type: 'button', key: method, className: 'dsc-summary-inline-action',
            disabled: Boolean(busy[url + ':updateBranch']),
            onClick: () => onAction('updateBranch', entry, method)
          }, t(method === 'rebase' ? 'updateBranchRebase' : 'updateBranchMerge')))));
      }
      if (typeof actions.reviewerCandidates === 'function' && typeof actions.requestReviews === 'function' &&
          summaryNativeReviewersAvailable(detailSnapshot)) {
        const reviewerRows = [];
        for (const reviewer of (Array.isArray(detailSnapshot.reviewers) ? detailSnapshot.reviewers : []).slice(0, 4)) {
          reviewerRows.push(h('span', { key: reviewer.kind + ':' + reviewer.login, className: 'dsc-summary-reviewer' },
            reviewer.login + (reviewer.requested ? ' (' + t('reviewPending') + ')' : '')));
        }
        reviewerRows.push(h('button', {
          type: 'button', key: 'find', className: 'dsc-summary-inline-action',
          disabled: Boolean(busy[url + ':candidates']), onClick: () => onAction('findReviewers', entry)
        }, t('findReviewers')));
        details.push(h('div', { className: 'dsc-summary-request-detail', key: 'reviewers' }, ...reviewerRows));
        if (reviewersOpen) {
          const candidates = reviewerState?.value ?? [];
          details.push(h('div', { className: 'dsc-summary-request-detail', key: 'reviewer-search' },
            h('input', {
              type: 'search', className: 'dsc-summary-request-input', value: reviewerQuery ?? '',
              placeholder: t('findReviewersPlaceholder'), 'aria-label': t('findReviewers'),
              onChange: event => onReviewerQuery(event.target.value)
            }),
            h('button', { type: 'button', className: 'dsc-summary-inline-action', onClick: onCloseReviewers }, t('cancelAction'))));
          if (reviewerState?.error) {
            details.push(h('div', { className: 'dsc-summary-notice', role: 'status', key: 'reviewer-error' }, t('actionFailed')));
          } else if (reviewerState?.value && candidates.length === 0) {
            details.push(h('div', { className: 'dsc-summary-notice', role: 'status', key: 'reviewer-empty' }, t('reviewerSearchEmpty')));
          } else if (candidates.length > 0) {
            details.push(h('div', { className: 'dsc-summary-request-actions', key: 'reviewer-candidates' },
              candidates.slice(0, 6).map(candidate => h('button', {
                type: 'button', key: candidate.kind + ':' + candidate.login, className: 'dsc-summary-inline-action',
                disabled: Boolean(busy[url + ':reviewers']),
                onClick: () => onReviewerSelect(entry, candidate)
              }, candidate.login))));
          }
        }
      }
    }
  }
  const notices = [];
  return h('div', { className: 'dsc-summary-request-item', key: url, 'data-dsc-summary-request': url },
    h('div', { className: 'dsc-summary-row dsc-summary-request-row' },
      h('button', {
        type: 'button', className: 'dsc-summary-request-main', ref: rememberFocus(),
        title, 'aria-label': statusText + ' · ' + title, onClick: open,
        onAuxClick: event => { if (event.button === 1) open(event); }
      }, h(Icon, { name: 'fork', size: 14 }),
      h('span', { className: 'dsc-summary-label' }, title)),
      h('button', {
        type: 'button', className: 'dsc-summary-plus dsc-summary-request-disclosure',
        'aria-expanded': expanded, title: expanded ? t('collapseChangeRequest') : t('expandChangeRequest'),
        'aria-label': expanded ? t('collapseChangeRequest') : t('expandChangeRequest'),
        onClick: () => onToggle(url)
      }, h(Icon, { name: 'chevron', size: 12 })),
      h('span', { className: 'dsc-summary-meta dsc-summary-request-status' }, statusText),
      stats),
    ...details,
    ...notices);
}

function SummaryChangeRequestsSection({ t, scope, native, result, panelRef, rememberFocus }) {
  const [openDetails, setOpenDetails] = useState(() => new Set());
  const [visibleCount, setVisibleCount] = useState(SUMMARY_CHANGE_REQUEST_PREVIEW);
  const [notices, setNotices] = useState({});
  const [busy, setBusy] = useState({});
  const [headConfirm, setHeadConfirm] = useState(null);
  const [reviewers, setReviewers] = useState(null);
  const [reviewerQuery, setReviewerQuery] = useState('');
  const [checkOverrides, setCheckOverrides] = useState({});
  const [signInNotice, setSignInNotice] = useState(null);
  const pendingRef = useRef(new Set());
  const controllersRef = useRef(new Map());
  const debounceRef = useRef(null);
  const entries = Array.isArray(result?.changeRequests) ? result.changeRequests : [];
  const signIn = result?.signIn ?? null;
  const setBusyKey = (key, value) => setBusy(previous => ({ ...previous, [key]: value }));
  const stopController = key => {
    const controller = controllersRef.current.get(key);
    if (controller) {
      controllersRef.current.delete(key);
      try { controller.abort(); } catch {}
    }
  };
  const abortAll = () => {
    for (const key of [...controllersRef.current.keys()]) stopController(key);
    clearTimeout(debounceRef.current);
    debounceRef.current = null;
  };
  useEffect(() => () => abortAll(), []);
  useEffect(() => {
    if (!scope.isCurrent()) abortAll();
  }, [scope]);
  // Abort pending reads when details close, request disappears, head changes, or scope dies.
  useEffect(() => {
    for (const [key, controller] of [...controllersRef.current]) {
      const [url, kind] = key.split('::');
      const entry = entries.find(candidate => candidate.url === url);
      const snapshot = summaryNativeChangeRequestSnapshot(entry);
      const closed = !openDetails.has(url);
      const staleHead = kind === 'checks'
        ? controller?.dataset?.headSha !== snapshot?.headSha
        : kind === 'reviewers' && controller?.dataset?.headSha !== snapshot?.headSha;
      if (closed || !entry || staleHead) stopController(key);
    }
  }, [entries, openDetails]);
  useEffect(() => () => {
    for (const [key, controller] of controllersRef.current) {
      if (controller?.dataset?.headSha && entries.some(entry => entry.url === key.split('::')[0] &&
          summaryNativeChangeRequestSnapshot(entry)?.headSha !== controller.dataset.headSha)) stopController(key);
    }
  }, [entries]);
  if (!entries.length && !signIn) return null;
  const visible = entries.slice(0, visibleCount);
  const more = entries.length > visible.length;
  const allShown = visibleCount >= entries.length;
  const toggle = url => {
    setOpenDetails(previous => {
      const next = new Set(previous);
      if (next.has(url)) {
        next.delete(url);
        stopController(url + '::checks');
        stopController(url + '::reviewers');
        if (reviewers?.url === url) setReviewers(null);
      } else next.add(url);
      return next;
    });
  };
  const openLink = url => { summaryNativeOpenLink(scope, native, url); };
  const viewChanges = entry => summaryNativeViewChanges(scope, native, entry);
  const copyText = (text, key) => {
    if (summaryNativeCopyText(scope, native, text)) {
      if (key === 'signin') setSignInNotice('copied');
      else setNotices(previous => ({ ...previous, [key]: 'copied' }));
    } else if (key === 'signin') setSignInNotice('copyFailed');
    else setNotices(previous => ({ ...previous, [key]: 'copyFailed' }));
  };
  const currentEntry = url => summaryNativeForgeCurrentEntry(scope, native, url);
  const notify = (url, message) => setNotices(previous => ({ ...previous, [url]: message }));
  const finish = (url, key, outcome) => {
    if (!scope.isCurrent()) return;
    pendingRef.current.delete(key);
    setBusyKey(key, false);
    // Promise resolution is transport completion only. Only transport rejection/staleness gets local feedback;
    // business failures are reported by the official Forge notices.
    if (!outcome.ok) notify(url, outcome.reason === 'stale' ? 'actionStale' : 'actionFailed');
    else notify(url, null);
  };
  const runWrite = (url, prefix, actionName, args) => {
    if (!scope.isCurrent()) return;
    const key = url + ':' + prefix;
    if (pendingRef.current.has(key)) return;
    const action = summaryNativeForgeActionsOf(native)[actionName];
    if (typeof action !== 'function') return;
    pendingRef.current.add(key);
    setBusyKey(key, true);
    notify(url, null);
    void summaryNativeForgeWrite(scope, native, action, ...args).then(outcome => finish(url, key, outcome));
  };
  const confirmHead = () => {
    if (!headConfirm || !scope.isCurrent()) return;
    const { kind, url, method, headSha } = headConfirm;
    setHeadConfirm(null);
    const entry = currentEntry(url);
    const snapshot = summaryNativeChangeRequestSnapshot(entry);
    if (!entry || !snapshot || snapshot.headSha !== headSha) { notify(url, 'actionHeadChanged'); return; }
    const actions = summaryNativeForgeActionsOf(native);
    if (kind === 'merge') {
      if (!summaryNativeMergeAvailable(snapshot) || !summaryNativeMergeMethodValid(snapshot, method) ||
          typeof actions.merge !== 'function') { notify(url, 'actionStale'); return; }
      runWrite(url, 'merge', 'merge', [summaryNativeActionEntry(entry), { method, headSha }]);
    } else if (kind === 'autoMergeOn') {
      if (!summaryNativeAutoMergeEnableAvailable(snapshot) || !summaryNativeMergeMethodValid(snapshot, method) ||
          typeof actions.autoMerge !== 'function') { notify(url, 'actionStale'); return; }
      runWrite(url, 'autoMerge', 'autoMerge', [summaryNativeActionEntry(entry), { enabled: true, method, headSha }]);
    } else if (kind === 'updateBranch') {
      if (!summaryNativeUpdateBranchAvailable(snapshot) || !snapshot.branchUpdates.includes(method) ||
          typeof actions.updateBranch !== 'function') { notify(url, 'actionStale'); return; }
      runWrite(url, 'updateBranch', 'updateBranch', [summaryNativeActionEntry(entry), { method, headSha }]);
    }
  };
  const startRead = (key, action, args, headSha, onDone) => {
    if (!scope.isCurrent() || pendingRef.current.has(key)) return;
    const actionFn = summaryNativeForgeActionsOf(native)[action];
    if (typeof actionFn !== 'function') return;
    stopController(key);
    const controller = new AbortController();
    controller.dataset = { headSha };
    controllersRef.current.set(key, controller);
    pendingRef.current.add(key);
    setBusyKey(key, true);
    const url = key.split('::')[0];
    const finishRead = outcome => {
      if (!scope.isCurrent()) return;
      pendingRef.current.delete(key);
      if (controllersRef.current.get(key) === controller) controllersRef.current.delete(key);
      setBusyKey(key, false);
      if (controller.signal.aborted) return;
      if (!outcome.ok) { notify(url, outcome.reason === 'stale' ? 'actionStale' : 'actionFailed'); return; }
      onDone(outcome.value);
    };
    let result;
    try { result = actionFn(...args, controller.signal); }
    catch { finishRead({ ok: false, reason: 'failed' }); return; }
    void Promise.resolve(result).then(value => finishRead({ ok: true, value }),
      error => finishRead({ ok: false, reason: summaryNativeForgeFailureReason(error) }));
  };
  const loadChecks = (entry, snapshot) => {
    const url = entry.url;
    const key = url + '::checks';
    if (!snapshot.checksTruncated) return;
    startRead(key, 'readChecks', [snapshot.url, snapshot.headSha], snapshot.headSha, value => {
      if (!value || typeof value !== 'object') return;
      setCheckOverrides(previous => ({ ...previous, [url]: { url, headSha: snapshot.headSha, snapshot: value } }));
    });
  };
  const loadReviewers = (entry, snapshot, query) => {
    const url = entry.url;
    const key = url + '::reviewers';
    if (!summaryNativeReviewersAvailable(snapshot)) return;
    clearTimeout(debounceRef.current);
    const run = () => {
      startRead(key, 'reviewerCandidates', [snapshot.url, query], snapshot.headSha, value => {
        setReviewers(previous => previous?.url === url
          ? { url, value: summaryNativeReviewerCandidatesValid(value) ? value : null, error: null }
          : previous);
      });
    };
    if (query === '') run();
    else debounceRef.current = setTimeout(run, 150);
  };
  const execute = (name, entry, method) => {
    if (!scope.isCurrent()) return;
    const url = entry.url;
    const current = currentEntry(url);
    if (!current) { notify(url, 'actionStale'); return; }
    const snapshot = summaryNativeChangeRequestSnapshot(current);
    const actions = summaryNativeForgeActionsOf(native);
    if (name === 'copy') { copyText(url, url); return; }
    if (name === 'open') { openLink(url); return; }
    if (name === 'retry') {
      if (typeof actions.refresh !== 'function') return;
      const key = url + ':retry';
      if (pendingRef.current.has(key)) return;
      pendingRef.current.add(key);
      setBusyKey(key, true);
      notify(url, null);
      void summaryNativeForgeAsync(scope, native, actions.refresh).then(outcome => {
        pendingRef.current.delete(key);
        if (!scope.isCurrent()) return;
        setBusyKey(key, false);
        if (!outcome.ok && outcome.reason !== 'stale') notify(url, 'actionFailed');
      });
      return;
    }
    if (!snapshot) { notify(url, 'actionStale'); return; }
    if (name === 'markReady') {
      if (!summaryNativeChangeRequestCanMarkReady(snapshot) || typeof actions.markReady !== 'function') return;
      runWrite(url, 'ready', 'markReady', [summaryNativeActionEntry(current)]);
      return;
    }
    if (name === 'remove') {
      if (typeof actions.remove !== 'function') return;
      const key = url + ':remove';
      if (pendingRef.current.has(key)) return;
      pendingRef.current.add(key);
      setBusyKey(key, true);
      notify(url, null);
      try { actions.remove(summaryNativeActionEntry(current)); }
      catch { notify(url, 'actionFailed'); }
      finally {
        if (scope.isCurrent()) { pendingRef.current.delete(key); setBusyKey(key, false); }
      }
      return;
    }
    if (name === 'readChecks') { loadChecks(current, snapshot); return; }
    if (name === 'rerunChecks') {
      if (!summaryNativeRerunChecksAvailable(snapshot) || typeof actions.rerunChecks !== 'function') return;
      const failure = snapshot.checks.find(check => check?.state === 'failure' && summaryNativeRerunCheck(snapshot, check?.rerun));
      if (!failure) return;
      runWrite(url, 'rerun', 'rerunChecks', [summaryNativeActionEntry(current), { headSha: snapshot.headSha, rerun: failure.rerun }]);
      return;
    }
    if (name === 'requestReviews') {
      const reviewer = summaryNativeRequestReviewsMethod(snapshot, method);
      if (!reviewer || typeof actions.requestReviews !== 'function') return;
      runWrite(url, 'reviewers', 'requestReviews', [summaryNativeActionEntry(current), [reviewer]]);
      return;
    }
    if (name === 'findReviewers') {
      if (!summaryNativeReviewersAvailable(snapshot) || typeof actions.reviewerCandidates !== 'function') return;
      setReviewerQuery('');
      setReviewers({ url, value: null, error: null });
      loadReviewers(current, snapshot, '');
      return;
    }
    if (name === 'merge' || name === 'autoMergeOn' || name === 'updateBranch') {
      if (name === 'merge') {
        if (!summaryNativeMergeAvailable(snapshot) || typeof actions.merge !== 'function') return;
        const chosen = method && summaryNativeMergeMethodValid(snapshot, method) ? method : summaryNativeMergeMethods(snapshot)[0];
        setHeadConfirm({ kind: 'merge', url, method: chosen, headSha: snapshot.headSha });
      } else if (name === 'autoMergeOn') {
        if (!summaryNativeAutoMergeEnableAvailable(snapshot) || typeof actions.autoMerge !== 'function') return;
        const chosen = method && summaryNativeMergeMethodValid(snapshot, method) ? method : summaryNativeMergeMethods(snapshot)[0];
        setHeadConfirm({ kind: 'autoMergeOn', url, method: chosen, headSha: snapshot.headSha });
      } else {
        if (!summaryNativeUpdateBranchAvailable(snapshot) || !snapshot.branchUpdates.includes(method) ||
            typeof actions.updateBranch !== 'function') return;
        setHeadConfirm({ kind: 'updateBranch', url, method, headSha: snapshot.headSha });
      }
      return;
    }
    if (name === 'autoMergeOff') {
      if (!summaryNativeAutoMergeDisableAvailable(snapshot) || typeof actions.autoMerge !== 'function') return;
      runWrite(url, 'autoMerge', 'autoMerge', [summaryNativeActionEntry(current), { enabled: false }]);
    }
  };
  const onReviewerQuery = value => {
    setReviewerQuery(value);
    const target = entries.find(entry => entry.url === reviewers?.url);
    const snapshot = target && summaryNativeChangeRequestSnapshot(target);
    if (!target || !snapshot) return;
    loadReviewers(target, snapshot, value.trim());
  };
  const selectReviewer = (entry, candidate) => execute('requestReviews', entry, candidate);
  const closeReviewers = () => {
    stopController((reviewers?.url ?? '') + '::reviewers');
    clearTimeout(debounceRef.current);
    setReviewers(null);
    setReviewerQuery('');
  };
  const signInRow = summaryNativeSignInRow({ signIn, t, copyText, signInNotice });
  const rows = visible.map(entry => h(SummaryChangeRequestRow, {
    key: entry.url, entry, t, scope, native, rememberFocus, openLink, viewChanges, copyText,
    onToggle: toggle, expanded: openDetails.has(entry.url), onAction: execute, busy,
    checkOverride: checkOverrides[entry.url],
    reviewersOpen: reviewers?.url === entry.url,
    reviewerQuery,
    onReviewerQuery,
    reviewerState: reviewers?.url === entry.url ? reviewers : null,
    onReviewerSelect: selectReviewer,
    onCloseReviewers: closeReviewers
  }));
  const actionNotices = entries.flatMap(entry => {
    const message = notices[entry.url];
    return message && message !== 'actionStale' && message !== 'actionHeadChanged' && message !== 'actionFailed' && message !== 'copied' && message !== 'copyFailed'
      ? [h('div', { key: 'notice:' + entry.url, className: 'dsc-summary-notice', role: 'status' }, t(message))] : [];
  });
  const errorNotices = entries.flatMap(entry => {
    const message = notices[entry.url];
    return message && (message === 'actionStale' || message === 'actionHeadChanged' || message === 'actionFailed')
      ? [h('div', { key: 'error:' + entry.url, className: 'dsc-summary-notice', role: 'alert' }, t(message))] : [];
  });
  const confirmRow = headConfirm ? h('div', {
    className: 'dsc-summary-request-confirm', role: 'alertdialog', key: 'head-confirm'
  },
  h('div', { className: 'dsc-summary-request-detail' },
    t(headConfirm.kind === 'merge' ? 'confirmMerge' : headConfirm.kind === 'autoMergeOn' ? 'confirmAutoMerge' : 'confirmUpdateBranch')
      .replace('{head}', headConfirm.headSha.slice(0, 7))),
  h('div', { className: 'dsc-summary-request-actions' },
    h('button', { type: 'button', className: 'dsc-summary-inline-action', onClick: confirmHead }, t('confirmAction')),
    h('button', { type: 'button', className: 'dsc-summary-inline-action', onClick: () => setHeadConfirm(null) }, t('cancelAction')))) : null;
  return summarySection(t, 'changeRequests', null,
    ...(signInRow ? [signInRow] : []),
    ...(confirmRow ? [confirmRow] : []),
    ...errorNotices,
    ...rows,
    ...actionNotices,
    more && h('button', {
      type: 'button', className: 'dsc-summary-row dsc-summary-details', ref: rememberFocus(),
      onClick: () => setVisibleCount(allShown ? SUMMARY_CHANGE_REQUEST_PREVIEW : entries.length)
    }, allShown ? t('showFewerRequests') : t('showAllChangeRequests').replace('{count}', String(entries.length - visible.length))));
}

function summaryItemClock(active) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const sync = () => setNow(Date.now());
    const timer = setInterval(sync, 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

function summaryNativeJobExitText(job, t) {
  if (!summaryRecord(job)) return null;
  if (job.status === 'completed' && Number.isSafeInteger(job.exitCode) && job.exitCode !== 0) {
    return t('jobExitCode').replace('{code}', String(job.exitCode));
  }
  if (job.status === 'failed') return t('jobFailed');
  if (job.status === 'killed') return t('jobCanceled');
  if (job.status === 'stopping') return t('jobStopping');
  if (job.status === 'running') return t('jobRunning');
  if (job.status === 'completed') return t('jobCompleted');
  return job.progress || job.detail || null;
}

function summaryNativeJobStateText(item, job, t) {
  if (summaryText(item?.details?.statusText)) return item.details.statusText;
  return summaryNativeJobExitText(job, t);
}

function SummaryJobOutput({ t, scope, observe, job, item, view }) {
  const jobId = job?.id;
  const observable = summaryNativeJobObservable(job);
  const expandable = item?.action?.kind === 'expand';
  useEffect(() => {
    if (!scope.isCurrent() || !expandable || !observable || typeof observe !== 'function') return undefined;
    let live = true;
    let release;
    const acquire = () => {
      if (!live || release || !scope.isCurrent()) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try { release = observe(scope.sessionId, jobId); } catch { release = undefined; }
    };
    const drop = () => {
      const current = release;
      release = undefined;
      try { current?.(); } catch {}
    };
    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') drop();
      else acquire();
    };
    const abort = () => { live = false; drop(); };
    scope.signal.addEventListener('abort', abort, { once: true });
    document.addEventListener('visibilitychange', onVisibility);
    acquire();
    return () => {
      live = false;
      scope.signal.removeEventListener('abort', abort);
      document.removeEventListener('visibilitychange', onVisibility);
      drop();
    };
  }, [scope, observe, jobId, expandable, observable]);
  if (!job || !view) return null;
  const labels = {
    commandLine: line => t('terminalCommandLine').replace('{n}', String(line)),
    signal: signal => t('terminalSignal').replace('{signal}', String(signal)),
    exitCode: code => t('terminalExitCode').replace('{code}', String(code)),
    noExitCode: t('terminalNoExitCode'),
    running: t('terminalRunning'),
    failed: t('terminalFailed'),
    done: t('terminalDone'),
    copy: t('copyCommand'),
    copied: t('copied'),
    noOutput: t('terminalNoOutput'),
    collapseAria: t('terminalCollapseAria'),
    collapse: t('terminalCollapse'),
    expand: count => t('terminalExpand').replace('{n}', String(count)),
    expandAria: count => t('terminalExpandAria').replace('{n}', String(count))
  };
  const terminal = typeof SummaryTerminalBlock === 'function'
    ? h(SummaryTerminalBlock, {
      command: job.label,
      output: view.text,
      running: job.status === 'running' || job.status === 'stopping',
      copyText: job.label,
      runStateDot: false,
      maxLines: Number.POSITIVE_INFINITY,
      labels
    })
    : h('pre', { className: 'dsc-summary-job-terminal-fallback' }, view.text);
  return h('div', { className: 'dsc-summary-job-output', 'data-dsc-summary-job-output': String(job.id) },
    view.gapBefore && h('div', { className: 'dsc-summary-notice', role: 'status' }, t('jobOutputGap')),
    view.error !== undefined && h('div', { className: 'dsc-summary-notice dsc-summary-job-error', role: 'alert' },
      t('jobOutputError').replace('{error}', String(view.error))),
    terminal);
}

function SummaryJobsSection({ t, scope, panelRef, rememberFocus, items, jobs, observe }) {
  const [expanded, setExpanded] = useState(null);
  const [limit, setLimit] = useState(SUMMARY_AGENT_PREVIEW);
  const [armed, setArmed] = useState(null);
  const [stopping, setStopping] = useState(null);
  const [stopError, setStopError] = useState(null);
  const failureTimer = useRef(null);
  const touchTimer = useRef(null);
  const pendingStopRef = useRef(null);
  const clearFailure = () => {
    clearTimeout(failureTimer.current);
    failureTimer.current = null;
    setStopError(null);
  };
  const failStop = id => {
    clearTimeout(failureTimer.current);
    setStopError({ id });
    failureTimer.current = setTimeout(() => {
      if (scope.isCurrent()) setStopError(previous => previous?.id === id ? null : previous);
    }, 4000);
  };
  const jobsSnapshot = useSource(jobs && jobs !== SUMMARY_ABSENT ? jobs : SUMMARY_ABSENT);
  const jobRows = useMemo(() => summaryNativeJobsRows(jobsSnapshot, scope.sessionId),
    [jobsSnapshot?.rows, scope.sessionId]);
  const jobById = useMemo(() => new Map(jobRows.map(job => [String(job.id), job])), [jobRows]);
  const expandedView = expanded === null ? undefined : summaryNativeJobOutputView(jobsSnapshot, scope.sessionId, expanded);
  useEffect(() => () => {
    clearTimeout(failureTimer.current);
    clearTimeout(touchTimer.current);
  }, []);
  const clearArm = () => {
    clearTimeout(touchTimer.current);
    touchTimer.current = null;
    setArmed(null);
  };
  const armStop = (item, touch = false) => {
    if (!summaryNativeJobStopAvailable(item) || stopping?.id === item.id) return;
    setStopError(null);
    setArmed({ id: item.id });
    clearTimeout(touchTimer.current);
    if (touch) touchTimer.current = setTimeout(() => setArmed(previous => previous?.id === item.id ? null : previous), 4000);
  };
  const runStop = item => {
    if (!scope.isCurrent() || !summaryNativeJobStopAvailable(item) || pendingStopRef.current === item.id
        || stopping?.id === item.id || armed?.id !== item.id) return;
    const callback = item.onStop;
    pendingStopRef.current = item.id;
    clearArm();
    clearFailure();
    setStopping({ id: item.id });
    Promise.resolve().then(() => callback()).then(value => {
      if (!scope.isCurrent()) return;
      if (value === false) failStop(item.id);
    }, () => {
      if (!scope.isCurrent()) return;
      failStop(item.id);
    }).finally(() => {
      if (pendingStopRef.current === item.id) pendingStopRef.current = null;
      if (scope.isCurrent()) setStopping(previous => previous?.id === item.id ? null : previous);
    });
  };
  const activeItem = (id, activeOnly = false) => items.find(item => item.id === id
    && (!activeOnly || summaryNativeJobStopAvailable(item)));
  useEffect(() => {
    if (armed && !activeItem(armed.id, true)) clearArm();
  }, [items, armed]);
  useEffect(() => {
    if (expanded && !activeItem(expanded)) setExpanded(null);
    if (stopping && !activeItem(stopping.id, true)) {
      if (pendingStopRef.current === stopping.id) pendingStopRef.current = null;
      setStopping(null);
    }
    if (stopError && !activeItem(stopError.id, true)) clearFailure();
  }, [items, expanded, stopping, stopError]);
  useEffect(() => () => {
    pendingStopRef.current = null;
    clearTimeout(failureTimer.current);
    clearTimeout(touchTimer.current);
    failureTimer.current = null;
    touchTimer.current = null;
    setArmed(null);
    setStopping(null);
    setStopError(null);
  }, [jobs, items, scope]);
  useEffect(() => {
    const abort = () => {
      pendingStopRef.current = null;
      clearTimeout(failureTimer.current);
      clearTimeout(touchTimer.current);
    };
    scope.signal?.addEventListener?.('abort', abort, { once: true });
    return () => scope.signal?.removeEventListener?.('abort', abort);
  }, [scope]);
  const visible = items.slice(0, limit);
  if (!items.length) return null;
  return summarySection(t, 'backgroundJobs', null,
    ...visible.map(item => {
      const key = 'background-jobs:' + item.id;
      const job = jobById.get(String(item.id));
      const expandable = item.action?.kind === 'expand';
      const isExpanded = expanded === item.id;
      const stopAvailable = summaryNativeJobStopAvailable(item);
      const isStopping = stopping?.id === item.id;
      const rowClass = 'dsc-summary-row dsc-summary-job-row' + (item.status === 'attention' ? ' dsc-summary-job-attention' : '');
      const stateText = summaryNativeJobStateText(item, job, t);
      return h('div', { key, className: 'dsc-summary-job-item', 'data-dsc-summary-activity': 'background-jobs',
        'data-dsc-summary-activity-item': item.id },
      h('div', { className: rowClass },
        expandable ? h('button', {
          type: 'button', className: 'dsc-summary-row-main', 'aria-expanded': isExpanded,
          ref: rememberFocus(), title: item.details?.title || item.text || item.id,
          onClick: () => {
            if (!scope.isCurrent()) return;
            setExpanded(previous => previous === item.id ? null : item.id);
          }
        }, h(Icon, { name: 'monitor', size: 14 }),
        h('span', { className: 'dsc-summary-label' }, item.text || item.id))
          : h('div', { className: 'dsc-summary-row-main' },
            h(Icon, { name: 'monitor', size: 14 }),
            h('span', { className: 'dsc-summary-label' }, item.text || item.id)),
        stateText && h('span', { className: 'dsc-summary-meta dsc-summary-job-state' }, stateText),
        item.time !== undefined && item.time !== null && h(SummaryTimeText, { row: { ...item, status: item.status }, className: 'dsc-summary-meta dsc-summary-job-time' }),
        stopAvailable && h('button', {
          type: 'button', className: 'dsc-summary-inline-action dsc-summary-job-stop',
          disabled: isStopping, 'data-dsc-summary-stop': armed?.id === item.id ? 'armed' : 'idle',
          onClick: () => armed?.id === item.id ? runStop(item) : armStop(item),
          onMouseLeave: () => { if (armed?.id === item.id) clearArm(); },
          onTouchStart: event => {
            event.preventDefault();
            if (armed?.id === item.id) runStop(item); else armStop(item, true);
          }
        }, t(isStopping ? 'jobStopping' : armed?.id === item.id ? 'jobConfirmStop' : 'jobStop'))),
      stopError?.id === item.id && h('div', { className: 'dsc-summary-notice', role: 'alert' }, t('jobStopFailed')),
      isExpanded && h(SummaryJobOutput, {
        t, scope, observe, job, item, view: expandedView
      }));
    }),
    items.length > SUMMARY_AGENT_PREVIEW && h('button', {
      type: 'button', className: 'dsc-summary-row dsc-summary-details', ref: rememberFocus(),
      onClick: () => setLimit(previous => previous < items.length ? Math.min(previous + SUMMARY_AGENT_REVEAL, items.length) : SUMMARY_AGENT_PREVIEW)
    }, limit < items.length
      ? t('showMoreJobs').replace('{count}', String(Math.min(SUMMARY_AGENT_REVEAL, items.length - limit)))
      : t('showFewerJobs')));
}

function SummaryNativeAgentList({ rows, limit, setLimit, t, scope, native, rememberAgentFocus, id, showStatus = false }) {
  if (!rows.length) return null;
  const remaining = Math.min(SUMMARY_AGENT_REVEAL, Math.max(0, rows.length - limit));
  return h(React.Fragment, null,
    h('div', { id, role: 'list', 'aria-label': t('subagents') }, rows.slice(0, limit).map(row => {
      const props = {
        className: 'dsc-summary-row dsc-summary-agent-row', title: row.title,
        'data-dsc-summary-agent-id': row.id, 'data-dsc-summary-agent-status': row.status
      };
      const content = [
        h('span', { className: 'dsc-summary-agent-icon', key: 'icon', 'aria-hidden': true }, summaryAgentAvatar(row.id)),
        h('span', { className: 'dsc-summary-label', key: 'label' }, row.title),
        row.time !== undefined && row.time !== null && h(SummaryTimeText, { key: 'time', row, className: 'dsc-summary-meta' }),
        showStatus && h('span', { className: 'dsc-summary-meta', key: 'status' }, t(summaryNativeAgentStatusLabelKey(row.status)))
      ];
      const isGoto = summaryActivityItemIsGoto(row);
      const common = { ...props, role: 'listitem' };
      return h('div', { key: row.id, role: 'listitem' },
        isGoto ? h('button', {
          ...props, type: 'button', ref: rememberAgentFocus(row.group, row.id),
          onClick: () => {
            const current = isCurrentSummaryNativeAction(scope, native, 'subagents', row.id);
            if (summaryActivityItemIsGoto(current)) current.action.onClick();
          }
        }, content) : h('div', props, content));
    })),
    rows.length > SUMMARY_AGENT_PREVIEW && h('button', {
      type: 'button', className: 'dsc-summary-row dsc-summary-agent-row dsc-summary-agent-disclosure',
      'aria-expanded': limit > SUMMARY_AGENT_PREVIEW, 'aria-controls': id,
      ref: rememberAgentFocus(),
      onClick: () => setLimit(remaining ? limit + remaining : SUMMARY_AGENT_PREVIEW)
    }, remaining ? t('showMoreAgents').replace('{count}', String(remaining)) : t('showFewerAgents')));
}

function summaryLegacyChanges(facts, changesCapabilities, forgeChanges, workspaceChanges, sessions, sessionId) {
  return hasRenderableSummaryChanges(forgeChanges) ? forgeChanges
    : hasRenderableSummaryChanges(workspaceChanges) ? {
      ...workspaceChanges,
      result: {
        ...workspaceChanges.result,
        context: forgeChanges.result?.context ?? summarySessionChangeContext(sessions, sessionId)
      }
    } : forgeChanges;
}

function summaryLegacyAgentGroups(subagents, sessions) {
  const groups = { running: [], completed: [], unknownStatus: [] };
  subagents.forEach((row, index) => {
    const value = sessions.byId?.[row.id]?.updatedAt;
    const updatedAt = Number.isFinite(value) && value > 0 ? value : 0;
    groups[row.status].push({ row, index, updatedAt });
  });
  for (const group of Object.values(groups)) group.sort((a, b) => b.updatedAt - a.updatedAt || a.index - b.index);
  return groups;
}

const SUMMARY_PROJECTION_REFRESH_TTL_MS = 10000;
const summaryProjectionRefreshers = new WeakMap();

function createSummaryProjectionRefresher(ctx, ttlMs = SUMMARY_PROJECTION_REFRESH_TTL_MS) {
  const cache = new WeakMap();
  return {
    refresh(sessionId, binding) {
      if (!sessionId || !binding) return Promise.resolve(false);
      let bySession = cache.get(binding);
      if (!bySession) {
        bySession = new Map();
        cache.set(binding, bySession);
      }
      const now = Date.now();
      const current = bySession.get(sessionId);
      if (current) {
        if (current.promise) return current.promise;
        if (current.at && now - current.at < ttlMs) return Promise.resolve(true);
      }
      const entry = { sessionId, at: 0, promise: null };
      bySession.set(sessionId, entry);
      let request;
      try {
        request = ctx.sessions.refreshProjections(sessionId);
      } catch (error) {
        if (bySession.get(sessionId) === entry) bySession.delete(sessionId);
        if (!bySession.size && cache.get(binding) === bySession) cache.delete(binding);
        return Promise.reject(error);
      }
      entry.promise = Promise.resolve(request).then(() => {
          entry.promise = null;
          entry.at = Date.now();
          // If invalidated while in flight, do not resurrect a stale entry.
          return true;
        }, error => {
          if (bySession.get(sessionId) === entry) bySession.delete(sessionId);
          if (!bySession.size && cache.get(binding) === bySession) cache.delete(binding);
          throw error;
        });
      return entry.promise;
    },
    invalidate(binding, sessionId) {
      if (!binding) return;
      const bySession = cache.get(binding);
      if (!bySession) return;
      if (sessionId === undefined) {
        cache.delete(binding);
        return;
      }
      bySession.delete(sessionId);
      if (!bySession.size && cache.get(binding) === bySession) cache.delete(binding);
    }
  };
}

function summaryProjectionRefresher(ctx) {
  const sessions = ctx?.sessions;
  if (!sessions) return null;
  let refresher = summaryProjectionRefreshers.get(sessions);
  if (!refresher) {
    refresher = createSummaryProjectionRefresher(ctx);
    summaryProjectionRefreshers.set(sessions, refresher);
  }
  return refresher;
}

function useSummaryProjectionRefresh(ctx, scope, binding, sessionId) {
  const [projectionFailed, setProjectionFailed] = useState(false);
  useEffect(() => {
    if (!binding || !scope?.isCurrent?.()) return undefined;
    setProjectionFailed(false);
    let live = true;
    let offEvent = null;
    const releaseEvent = () => {
      if (typeof offEvent === 'function') offEvent();
      else offEvent?.dispose?.();
      offEvent = null;
    };
    const abort = () => {
      live = false;
      releaseEvent();
    };
    const refresher = summaryProjectionRefresher(ctx);
    if (!refresher) return undefined;
    scope.signal?.addEventListener?.('abort', abort, { once: true });
    const eventSource = binding.eventSource;
    if (typeof eventSource?.subscribe === 'function') {
      let previous = typeof eventSource.getSnapshot === 'function' ? eventSource.getSnapshot() : undefined;
      offEvent = eventSource.subscribe(() => {
        if (!live || !scope.isCurrent()) return;
        const next = typeof eventSource.getSnapshot === 'function' ? eventSource.getSnapshot() : undefined;
        if (next === previous) return;
        previous = next;
        const change = next?.change;
        const invalidates = change?.kind === 'replace'
          || (change?.kind === 'append' && Array.isArray(change.entries) && change.entries.some(entry =>
            entry?.type === 'event'
            && ['tool/result', 'working-directory/change', 'sandbox/mode'].includes(entry.event?.type)));
        if (invalidates) refresher.invalidate(binding, sessionId);
      });
    }
    refresher.refresh(sessionId, binding).catch(() => {
      if (live && scope.isCurrent()) setProjectionFailed(true);
    });
    return () => {
      live = false;
      scope.signal?.removeEventListener?.('abort', abort);
      releaseEvent();
    };
  }, [ctx, scope, binding, sessionId]);
  return projectionFailed;
}

function LegacySummaryData({ ctx, scope, marker, panelRef, t, useSessionStatus, editable, changesCapabilities,
  renderPanel, onPanelPresence, native, nativeSnapshot, source, facts, deliverables, chatPresent }) {
  const { binding, sessionId } = scope;
  const forgeChanges = useSummaryChanges(scope, changesCapabilities);
  const workspaceChanges = useSummaryWorkspaceChanges(scope, changesCapabilities, facts.workspaceChange);
  const sessions = useSource(ctx.sessions.list);
  const changes = summaryLegacyChanges(facts, changesCapabilities, forgeChanges, workspaceChanges, sessions, sessionId);
  const statuses = useSessionStatus(value => value);
  const projectionFailed = useSummaryProjectionRefresh(ctx, scope, binding, sessionId);
  const session = useSource(binding?.session ?? SUMMARY_ABSENT);
  const catalog = binding && !session?.removed ? summaryCatalogCoverage(sessions.projectionsBySession?.[sessionId], projectionFailed) : 'unavailable';
  const subagents = useMemo(() => binding ? selectSummarySubagents(sessionId, sessions, statuses) : [],
    [binding, sessionId, sessions, statuses]);
  const agentGroups = useMemo(() => summaryLegacyAgentGroups(subagents, sessions), [subagents, sessions]);
  const overviewAgents = catalog === 'unavailable' ? [] : agentGroups.running;
  return h(SessionSummaryBody, {
    ctx, scope, marker, panelRef, t, editable, changesCapabilities, renderPanel, onPanelPresence,
    legacyMode: true, legacyChanged: undefined, legacyChanges: changes, legacyEnabled: true,
    native, nativeSnapshot, nativeForge: null, nativeActivityAvailable: false,
    nativeSubagentItems: undefined, nativeJobsItems: undefined, nativeSubagents: null,
    nativeAgentGroups: null, nativeOverviewAgents: [], hasNativeJobs: false,
    facts, deliverables, chatPresent, source, subagents, agentGroups, overviewAgents,
    detailAgents: [], catalog
  });
}

function NativeSummaryData({ ctx, scope, marker, panelRef, t, useSessionStatus, editable, changesCapabilities,
  nativeCapabilities, renderPanel, onPanelPresence, native, nativeSnapshot, source, facts, deliverables, chatPresent }) {
  const nativeForge = useSummaryNativeForge(scope, nativeSnapshot, changesCapabilities);
  const nativeActivityAvailable = nativeSnapshot.activityItems !== SUMMARY_ABSENT;
  const activitySelection = nativeSnapshot.activitySelection ?? EMPTY_SUMMARY_ACTIVITY_SELECTION;
  const shared = {
    ctx, scope, marker, panelRef, t, editable, changesCapabilities, renderPanel, onPanelPresence,
    native, nativeSnapshot, nativeForge, nativeActivityAvailable,
    facts, deliverables, chatPresent, source
  };
  if (nativeActivityAvailable) {
    const nativeSubagentItems = activitySelection.subagentItems;
    const nativeJobsItems = activitySelection.jobsItems;
    const nativeSubagents = (nativeSubagentItems ?? []).map((item, index) => summaryNativeAgentEntry(item, index));
    const nativeAgentGroups = summaryNativeGroupAgents(nativeSubagents);
    const nativeOverviewAgents = [...nativeAgentGroups.attention, ...nativeAgentGroups.running, ...nativeAgentGroups.waiting];
    return h(SessionSummaryBody, {
      ...shared, legacyMode: false, legacyChanges: null, legacyEnabled: false,
      nativeSubagentItems, nativeJobsItems, nativeSubagents, nativeAgentGroups, nativeOverviewAgents,
      hasNativeJobs: nativeJobsItems.length > 0,
      subagents: [], agentGroups: null, overviewAgents: [], detailAgents: [], catalog: 'unavailable'
    });
  }
  return h(NativeForgeLegacyActivityData, { ...shared, changesCapabilities, useSessionStatus });
}

function NativeForgeLegacyActivityData({ ctx, scope, marker, panelRef, t, useSessionStatus, editable, changesCapabilities,
  renderPanel, onPanelPresence, native, nativeSnapshot, nativeForge, facts, deliverables, chatPresent, source }) {
  const { binding, sessionId } = scope;
  const sessions = useSource(ctx.sessions.list);
  const statuses = useSessionStatus(value => value);
  const projectionFailed = useSummaryProjectionRefresh(ctx, scope, binding, sessionId);
  const session = useSource(binding?.session ?? SUMMARY_ABSENT);
  const catalog = binding && !session?.removed ? summaryCatalogCoverage(sessions.projectionsBySession?.[sessionId], projectionFailed) : 'unavailable';
  const subagents = useMemo(() => binding ? selectSummarySubagents(sessionId, sessions, statuses) : [],
    [binding, sessionId, sessions, statuses]);
  const agentGroups = useMemo(() => summaryLegacyAgentGroups(subagents, sessions), [subagents, sessions]);
  const overviewAgents = catalog === 'unavailable' ? [] : agentGroups.running;
  return h(SessionSummaryBody, {
    ctx, scope, marker, panelRef, t, editable, changesCapabilities, renderPanel, onPanelPresence,
    legacyMode: false, legacyChanges: null, legacyEnabled: true,
    native, nativeSnapshot, nativeForge, nativeActivityAvailable: false,
    nativeSubagentItems: undefined, nativeJobsItems: undefined, nativeSubagents: null,
    nativeAgentGroups: null, nativeOverviewAgents: [], hasNativeJobs: false,
    facts, deliverables, chatPresent, source, subagents, agentGroups, overviewAgents,
    detailAgents: [], catalog
  });
}

function SessionSummaryContent({ ctx, scope, marker, panelRef, t, useSessionStatus, editable, changesCapabilities,
  nativeCapabilities, renderPanel, onPanelPresence }) {
  const { binding } = scope;
  const { native, snapshot: nativeSnapshot } = useSummaryNativeScope(scope, nativeCapabilities);
  const views = useSource(useMemo(() => summaryRegistrySource(ctx.uiConversation.views), [ctx.uiConversation.views]));
  const events = useSource(useMemo(() => summaryRegistrySource(ctx.uiConversation.events), [ctx.uiConversation.events]));
  const chatRegistered = views.some(entry => entry.target === 'chat');
  const deliverables = events.some(entry => entry.kind === 'deliverables');
  const source = useMemo(() => summaryChatSource(ctx, binding, chatRegistered), [ctx, binding, chatRegistered]);
  const chatPresent = useDerivedSource(source, SUMMARY_CHAT_PRESENT);
  const facts = useSummaryFacts(source);
  const shared = { ctx, scope, marker, panelRef, t, editable, changesCapabilities, nativeCapabilities,
    renderPanel, onPanelPresence, native, nativeSnapshot, source, facts, deliverables, chatPresent };
  return summaryActivityPanelAvailable(nativeSnapshot)
    ? h(NativeSummaryData, shared)
    : h(LegacySummaryData, { ...shared, useSessionStatus });
}

function SessionSummaryBody(props) {
  const { ctx, scope, marker, panelRef, t, editable, changesCapabilities,
    renderPanel, onPanelPresence, legacyMode, legacyChanges,
    native, nativeSnapshot, nativeForge, nativeActivityAvailable,
    nativeSubagentItems, nativeJobsItems, nativeAgentGroups, nativeOverviewAgents,
    hasNativeJobs, facts, deliverables, chatPresent, source,
    subagents = [], agentGroups = { running: [], completed: [], unknownStatus: [] },
    overviewAgents = [], detailAgents = [], catalog = 'unavailable',
    legacyEnabled = false } = props;
  const { binding, sessionId } = scope;
  const nativeSubagents = props.nativeSubagents;
  const session = useSource(binding?.session ?? SUMMARY_ABSENT);
  const legacyCatalog = catalog;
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
  const legacyDetailAgents = useMemo(() => page !== 'subagents' || nativeSubagents
    ? [] : [detailGroup, ...SUMMARY_AGENT_STATUSES.filter(status => status !== detailGroup)]
      .flatMap(status => agentGroups?.[status] ?? []),
    [page, nativeSubagents, detailGroup, agentGroups]);
  const legacyOverviewAgents = useMemo(() => nativeSubagents ? [] : overviewAgents,
    [nativeSubagents, overviewAgents]);

  const nativeDetailAgents = useMemo(() => {
    if (!nativeAgentGroups || page !== 'subagents') return [];
    const keys = [detailGroup, ...summaryNativeAgentStatusOrder().filter(key => key !== detailGroup)];
    return keys.flatMap(key => nativeAgentGroups[key] ?? []);
  }, [nativeAgentGroups, page, detailGroup]);
  useLayoutEffect(() => {
    if (nativeSubagents) {
      if (nativeOverviewAgents.length <= SUMMARY_AGENT_PREVIEW && overviewLimit !== SUMMARY_AGENT_PREVIEW) setOverviewLimit(SUMMARY_AGENT_PREVIEW);
      if (page === 'subagents' && nativeDetailAgents.length <= SUMMARY_AGENT_PREVIEW && detailLimit !== SUMMARY_AGENT_PREVIEW) setDetailLimit(SUMMARY_AGENT_PREVIEW);
      return;
    }
    if (legacyOverviewAgents.length <= SUMMARY_AGENT_PREVIEW && overviewLimit !== SUMMARY_AGENT_PREVIEW) setOverviewLimit(SUMMARY_AGENT_PREVIEW);
    if (page === 'subagents' && legacyDetailAgents.length <= SUMMARY_AGENT_PREVIEW && detailLimit !== SUMMARY_AGENT_PREVIEW) setDetailLimit(SUMMARY_AGENT_PREVIEW);
  }, [nativeSubagents, nativeOverviewAgents.length, nativeDetailAgents.length, legacyOverviewAgents.length, overviewLimit, page, legacyDetailAgents.length, detailLimit]);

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
    const current = removed.id && (nativeSubagents
      ? nativeSubagents.find(item => item.id === removed.id)
      : subagents.find(item => item.id === removed.id));
    const group = current ? (current.group ?? current.status) : removed.status;
    const next = row ?? aggregate(group) ??
      panel.querySelector('.dsc-summary-agent-disclosure') ?? heading() ?? panel;
    // A keyed row can be temporarily detached while it is reordered.
    if (!removed.node.isConnected || row === removed.node) next.focus();
  });

  const [inputNotice, setInputNotice] = useState(null);
  const [outputStatus, setOutputStatus] = useState({});
  const pendingOutputs = useRef(new Set());
  const composerAvailable = editable && Boolean(binding) && typeof ctx.conversation.input?.for === 'function';
  const coverage = summaryHistoryCoverage(session, source !== SUMMARY_ABSENT, chatPresent);
  const changes = legacyMode ? legacyChanges
    : { kind: 'native', native, request: nativeForge.request, result: nativeForge.result, reviewType: nativeForge.reviewType };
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
    if (!rows.length || legacyCatalog === 'unavailable') return null;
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
  const renderNativeAgentAggregate = key => {
    const rows = nativeAgentGroups?.[key] ?? [];
    if (!rows.length) return null;
    const label = summaryNativeAgentGroupLabel(t, key, rows.length);
    return h('button', {
      type: 'button', className: 'dsc-summary-row dsc-summary-agent-row dsc-summary-agent-aggregate',
      'aria-label': label + ' · ' + t('openSubagentDetails'), 'data-dsc-summary-agent-aggregate': key,
      ref: rememberAgentFocus(key), onClick: () => showAgentDetail(key)
    }, key === 'completed' && h('span', { className: 'dsc-summary-agent-avatars', 'aria-hidden': true },
      rows.slice(0, 4).map(row => summaryAgentAvatar(row.id))),
    h('span', { className: 'dsc-summary-label' }, label));
  };
  const nativeAggregateKeys = ['completed', 'failed', 'canceled', 'inactive', 'unknownStatus'];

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
  const hasSubagents = nativeSubagents
    ? nativeOverviewAgents.length > 0 || nativeAggregateKeys.some(key => (nativeAgentGroups?.[key]?.length ?? 0) > 0)
    : legacyCatalog !== 'unavailable' && subagents.length > 0;
  const nativeRequests = changes.kind === 'native' ? (changes.result?.changeRequests ?? []) : [];
  const nativeSignIn = changes.kind === 'native' ? changes.result?.signIn ?? null : null;
  const hasChangeRequests = nativeRequests.length > 0 || Boolean(nativeSignIn);
  const hasSources = sourceRows.length > 0 || search;
  const composerNotice = section => inputNotice?.section === section &&
    h('div', { className: 'dsc-summary-notice', role: 'status' }, t(inputNotice.key));
  const clockRows = page === 'subagents' ? nativeDetailAgents
    : page === 'sources' ? []
      : [...nativeOverviewAgents, ...(nativeJobsItems ?? [])];
  const clockInterval = summaryNativeClockInterval(clockRows);
  const wrapPanel = content => h(SummaryClockProvider, { interval: clockInterval, scope, panelRef }, content);

  const hasData = scope.isCurrent() && (hasRenderableSummaryChanges(changes) || hasChangeRequests || hasOutputs || hasSubagents || hasNativeJobs || hasSources);
  useLayoutEffect(() => {
    onPanelPresence(scope, hasData);
    if (!hasData && page !== 'overview') {
      focusSourceNavigation.current = false;
      focusAgentNavigation.current = null;
      setPage('overview');
    }
  }, [scope, hasData, page, onPanelPresence]);

  if (!hasData) return null;
  if (page === 'subagents') return wrapPanel(renderPanel(summarySection(t, 'subagentDetails', h('button', {
    ref: agentBack, className: 'dsc-summary-plus', type: 'button',
    title: t('back'), 'aria-label': t('back'), onClick: hideAgentDetail
  }, h(Icon, { name: 'back', size: 14 })),
    nativeSubagents
      ? h(SummaryNativeAgentList, {
        rows: nativeDetailAgents, limit: detailLimit, setLimit: setDetailLimit, t, scope, native,
        rememberAgentFocus, id: agentListId + '-detail', showStatus: true
      })
      : renderAgentList(legacyDetailAgents, detailLimit, setDetailLimit, agentListId + '-detail'))));

  if (page === 'sources') return wrapPanel(renderPanel(summarySection(t, 'sourceDetails', h('button', {
    ref: rememberFocus(sourceNavigation), className: 'dsc-summary-plus', type: 'button',
    title: t('back'), 'aria-label': t('back'), onClick: () => showSourceDetail(false)
  }, h(Icon, { name: 'back', size: 14 })), ...sourceRows,
    search && sourceRows.length === 0 && h('div', { className: 'dsc-summary-row' }, t('webSearch')))));

  return wrapPanel(renderPanel(h(React.Fragment, null,
    h(SummaryChangesSection, { ctx, capabilities: changesCapabilities, t, scope, panelRef, changes }),
    changes.kind === 'native' && hasChangeRequests && h(SummaryChangeRequestsSection, {
      t, scope, native, result: changes.result, panelRef, rememberFocus
    }),
    hasOutputs && summarySection(t, 'outputs', outputs.length > 0 && composerAvailable &&
      typeof ctx.conversation.input.requestDraftInitialization === 'function' &&
      summaryPlus(t, 'createOutput', createOutput, rememberFocus()),
      ...outputRows, composerNotice('outputs')),
    hasSubagents && summarySection(t, 'subagents', null,
      nativeSubagents
        ? h(React.Fragment, null,
          h(SummaryNativeAgentList, {
            rows: nativeOverviewAgents, limit: overviewLimit, setLimit: setOverviewLimit, t, scope, native,
            rememberAgentFocus, id: agentListId + '-overview'
          }),
          nativeAggregateKeys.map(renderNativeAgentAggregate))
        : h(React.Fragment, null,
          renderAgentList(legacyOverviewAgents, overviewLimit, setOverviewLimit, agentListId + '-overview'),
          renderAgentAggregate('completed'),
          renderAgentAggregate('unknownStatus'))),
    hasNativeJobs && h(SummaryJobsSection, {
      t, scope, panelRef, rememberFocus, items: nativeJobsItems, jobs: nativeSnapshot.jobs,
      observe: nativeSnapshot.actions?.jobs?.observe
    }),
    hasSources && summarySection(t, 'sources', composerAvailable && summaryPlus(t, 'addSource', sourceHandoff, rememberFocus()),
      ...sourceRows.slice(0, 3), search && h('div', { className: 'dsc-summary-row' },
        h(IconGlobeOutlineRegular, { size: 14, 'aria-hidden': true }), h('span', { className: 'dsc-summary-label' }, t('webSearch'))),
      composerNotice('sources'),
      (sourceRows.length > 3 || search && sourceRows.length > 0) && h('button', {
        ref: rememberFocus(sourceNavigation), className: 'dsc-summary-row dsc-summary-details', type: 'button', onClick: () => showSourceDetail(true)
      }, h(Icon, { name: 'link', size: 14 }), t('viewAll'))))));
}

function makeSessionSummaryEntry(ctx, lifetime, changesCapabilities, defaultOpen, nativeCapabilities) {
  const mounted = ctx.sidebarRight.mounted;
  if (!mounted) return () => null;
  const choices = new Map();
  return function SessionSummaryEntry(props) {
    const sessionId = useSource(mounted);
    return sessionId && sessionId === props.sessionId
      ? h(SessionSummarySeat, { ...props, ctx, lifetime, changesCapabilities, nativeCapabilities, defaultOpen, choices, key: sessionId }) : null;
  };
}

function makeSessionSummaryEntryWithNative(ctx, lifetime, changesCapabilities, defaultOpen, nativeCapabilities) {
  return makeSessionSummaryEntry(ctx, lifetime, changesCapabilities, defaultOpen, nativeCapabilities);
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

function SessionSummarySeat({ ctx, lifetime, sessionId, t, useSessionStatus, changesCapabilities, nativeCapabilities, defaultOpen, choices }) {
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
      key: display.key, ctx, scope: display.scope, marker, panelRef, t, useSessionStatus, editable, changesCapabilities, nativeCapabilities,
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
  const nativeCapabilities = createSummaryNativeCapabilities(ctx, lifetime.signal);
  ctx.effect(() => () => nativeCapabilities.dispose(), 'codex-style: session summary native capabilities');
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
  }, makeSessionSummaryEntry(ctx, lifetime.signal, changesCapabilities, defaultOpen, nativeCapabilities))), 'codex-style: session summary entry');
}
