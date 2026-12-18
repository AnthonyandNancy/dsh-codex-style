// 可选正文呈现：只使用公开组件清单、Slot 与 data-* 锚点。
// 子路径宿主组件没有独立客户端包，主界面按它的实际 Cordis 启停装卸本效果。
// DSH 0.2.2 默认保留所有助手回复；收起过程时补齐过程自述的可见性。
// 回复行由公开 turn/kind/group-part 锚点定位，最终回答沿用宿主的最后回复边界。
const DSC_BODY_TURN_HAS_ANSWER = 'data-dsc-turn-has-answer';
const DSC_BODY_TURN_REPLY_HIDDEN = 'data-dsc-turn-reply-hidden';
const DSC_BODY_TURN_REPLY_EARLIER = 'data-dsc-turn-reply-earlier';

function bodyDuration(milliseconds) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours ? hours + '小时' : ''}${minutes ? minutes + '分钟' : ''}${seconds % 60}秒`;
}

function CodexTurnProcess({ node, turnProcess, useSession }) {
  const turn = node.location.kind === 'turn' || node.location.kind === 'step' ? node.location.turn : undefined;
  const sessionRunning = useSession(snapshot => snapshot.running);
  const running = turn?.status === 'open' && sessionRunning;
  const start = turn?.start?.time;
  const [now, setNow] = useState(Date.now);
  const rootRef = useRef(null);
  const end = running ? now : turn?.end?.time;
  const duration = Number.isFinite(start) && Number.isFinite(end) ? bodyDuration(Math.max(0, end - start)) : '';
  const reason = turn?.end?.data?.reason?.kind;
  const stopped = reason === 'aborted' || reason === 'interrupted';
  const failed = reason === 'error';
  // 异常和中断保持原回合始终展开的语义，不隐藏失败与审批信息。
  const canCollapse = !!turn && !running && !stopped && !failed && !!turnProcess?.foldable && !!turnProcess?.hasContent;
  const open = !turnProcess?.foldable || !!turnProcess?.open;
  const hasAnswer = turnProcess?.spec?.answerStep != null;
  const turnId = node?.data?.turn;
  useEffect(() => {
    if (!running || !Number.isFinite(start)) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running, start]);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !turn) return undefined;
    const host = dscBodyTurnProcessOf(root);
    dscBodySyncTurnReplies(root);
    return () => dscBodyClearTurnReplies(host || root);
  }, [running, canCollapse, open, turnId, hasAnswer, turn?.status]);
  if (!turn || (!running && turn.status !== 'closed')) return null;
  const label = `已处理${duration ? ' ' + duration : ''}${stopped ? ' · 已停止' : failed ? ' · 出错' : ''}`;
  return h('div', { ref: rootRef, className: 'dsc-body-turn', 'data-dsc-body-running': running || undefined,
    [DSC_BODY_TURN_HAS_ANSWER]: hasAnswer ? '' : undefined },
    h('span', { className: 'dsc-body-turn__status', role: 'status', 'aria-live': 'polite', 'aria-atomic': true }, running ? '正在处理' : stopped ? '已停止' : failed ? '处理出错' : '处理完成'),
    h('button', {
      type: 'button', className: 'dsc-body-turn__label', disabled: !canCollapse,
      'data-turn-process': node.data.turn,
      'data-turn-process-messages': node.data.messageCount,
      'data-turn-process-tool-calls': node.data.toolCallCount,
      'data-turn-process-subagents': node.data.subagentCount,
      'aria-expanded': canCollapse ? open : undefined,
      onClick: canCollapse ? () => turnProcess.setOpen(!open) : undefined
    }, h('span', null, label), canCollapse && h('svg', { viewBox: '0 0 16 16', width: 12, height: 12, fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, 'aria-hidden': true }, h('path', { d: 'm5 6 3 3 3-3' }))),
    h('div', { className: 'dsc-body-turn__divider', 'aria-hidden': true }));
}

const DSC_BODY_EXPAND_CONTROL = '.dsc-body-turn__label[aria-expanded], [data-process-activity][aria-controls][aria-expanded], [data-sample="bash"][aria-expanded], [data-sample="bash"] [data-disclosure-row][aria-expanded], [data-tool] [data-disclosure-row][aria-expanded], [data-variant="think"] [data-disclosure-row][aria-expanded]';
const DSC_BODY_THINKING_HOST = '[data-process-activity="thinking"]';
const DSC_BODY_THINKING_TEXT = ':scope > [data-shimmer] > :first-child > :first-child';
const DSC_BODY_THINKING_DETAIL = 'data-dsc-body-thinking-detail';
const DSC_BODY_THINKING_DECORATED = 'data-dsc-body-thinking-decorated';
const DSC_BODY_THINKING_LABEL = '正在思考';

function dscBodyIsThinkingHeader(header) {
  return !!header && header.matches(DSC_BODY_THINKING_HOST) && !!header.querySelector(':scope > [data-shimmer]');
}

function dscBodyTurnRows(header) {
  const turn = header.closest('[data-chat-flow-kind="turn-process"][data-chat-turn]');
  if (!turn) return [];
  const rows = [];
  for (let row = turn.nextElementSibling; row && row.dataset.chatTurn === turn.dataset.chatTurn; row = row.nextElementSibling) {
    rows.push(row);
  }
  return rows;
}

function dscBodyTurnProcessOf(node) {
  const element = node?.nodeType === 1 ? node : node?.parentElement;
  if (!element) return null;
  if (element.matches?.('[data-chat-flow-kind="turn-process"]')) return element;
  return element.closest?.('[data-chat-flow-kind="turn-process"]') ?? null;
}

function dscBodyTurnForRow(row) {
  const turn = row?.dataset?.chatTurn;
  if (!turn) return null;
  for (let previous = row.previousElementSibling; previous && previous.dataset.chatTurn === turn; previous = previous.previousElementSibling) {
    if (previous.matches('[data-chat-flow-kind="turn-process"]')) return previous;
  }
  return null;
}

function dscBodyTurnReplyRows(turn) {
  if (!turn?.dataset?.chatTurn) return [];
  const rows = [];
  for (let row = turn.nextElementSibling; row && row.dataset.chatTurn === turn.dataset.chatTurn; row = row.nextElementSibling) {
    if (row.matches('[data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"])')) rows.push(row);
  }
  return rows;
}

function dscBodySyncTurnReplies(node) {
  const turn = node?.matches?.('[data-chat-flow-kind="turn-process"]') ? node : dscBodyTurnProcessOf(node);
  if (!turn) return;
  const label = turn.querySelector('.dsc-body-turn__label[aria-expanded]');
  const collapsed = label?.getAttribute('aria-expanded') === 'false';
  const hasAnswer = turn.hasAttribute(DSC_BODY_TURN_HAS_ANSWER) || !!turn.querySelector(`[${DSC_BODY_TURN_HAS_ANSWER}]`);
  const rows = dscBodyTurnReplyRows(turn);
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const hide = collapsed && (!hasAnswer || index < rows.length - 1);
    const earlier = hide && hasAnswer;
    if (hide) {
      if (!row.hasAttribute(DSC_BODY_TURN_REPLY_HIDDEN)) row.setAttribute(DSC_BODY_TURN_REPLY_HIDDEN, '');
    } else if (row.hasAttribute(DSC_BODY_TURN_REPLY_HIDDEN)) row.removeAttribute(DSC_BODY_TURN_REPLY_HIDDEN);
    if (earlier) {
      if (!row.hasAttribute(DSC_BODY_TURN_REPLY_EARLIER)) row.setAttribute(DSC_BODY_TURN_REPLY_EARLIER, '');
    } else if (row.hasAttribute(DSC_BODY_TURN_REPLY_EARLIER)) row.removeAttribute(DSC_BODY_TURN_REPLY_EARLIER);
  }
}

function dscBodyClearTurnReplies(node) {
  const turn = node?.matches?.('[data-chat-flow-kind="turn-process"]') ? node : dscBodyTurnProcessOf(node);
  if (!turn) return;
  for (const row of dscBodyTurnReplyRows(turn)) {
    row.removeAttribute(DSC_BODY_TURN_REPLY_HIDDEN);
    row.removeAttribute(DSC_BODY_TURN_REPLY_EARLIER);
  }
}

function dscBodyDetails(control) {
  return control.matches('[data-sample="bash"]')
    ? control.nextElementSibling
    : control.closest('[data-disclosure-header]')?.nextElementSibling;
}

function dscBodyExpansionTargets(control) {
  if (control.matches('.dsc-body-turn__label')) return dscBodyTurnRows(control);
  if (control.hasAttribute('data-process-activity')) {
    const content = document.getElementById(control.getAttribute('aria-controls'));
    return content?.matches('[data-step-process-body]') ? [content] : [];
  }
  return [dscBodyDetails(control)].filter(Boolean);
}

function mountBodyExpansion() {
  if (typeof Element === 'undefined' || typeof Element.prototype.animate !== 'function') return () => {};
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const pending = new Map();
  let frame = 0;

  const stop = element => {
    active.get(element)?.cancel();
    active.delete(element);
  };
  const clear = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    pending.clear();
    for (const element of active.keys()) stop(element);
  };

  const flush = () => {
    frame = 0;
    const targets = new Map();
    for (const [control, { opening, prior }] of pending) {
      if (!control.isConnected || (control.getAttribute('aria-expanded') === 'true') !== opening) continue;
      if (opening) {
        for (const element of dscBodyExpansionTargets(control)) {
          // 整轮只动画从折叠状态恢复的节点。最终答复此前可见，保持原位。
          if (prior && !prior.has(element)) continue;
          if (!element.closest('[hidden], [data-chat-motion="collapse"]')) targets.set(element, prior?.get(element));
        }
      } else {
        for (const element of dscBodyExpansionTargets(control)) stop(element);
      }
    }
    pending.clear();
    for (const element of active.keys()) {
      if (!element.isConnected || element.closest('[hidden], [data-chat-motion="collapse"]')) stop(element);
    }

    // 先统一读取展开尺寸，再启动短动画。后续每帧由浏览器采样，不接管宿主滚动。
    const boxes = [];
    for (const [element, from] of targets) {
      const style = getComputedStyle(element);
      const height = Number.parseFloat(style.height);
      if (!(height > 0)) continue;
      boxes.push({ element, height, marginTop: style.marginTop, from });
    }
    for (const { element, height, marginTop, from } of boxes) {
      stop(element);
      const animation = element.animate([
        { height: `${Math.min(from?.height ?? 0, height)}px`, marginTop: from?.marginTop ?? '0px', opacity: from?.opacity ?? 0, overflow: 'hidden' },
        { height: `${height}px`, marginTop, opacity: 1, overflow: 'hidden' }
      ], { id: 'dsc-body-expand', duration: 200, easing: 'cubic-bezier(.25,.7,.25,1)' });
      active.set(element, animation);
      animation.finished.then(() => {
        if (active.get(element) === animation) active.delete(element);
      }, () => {});
    }
  };

  const onActivate = event => {
    if (document.hidden || reduce.matches || !(event.target instanceof Element)) return;
    const control = event.target.closest(DSC_BODY_EXPAND_CONTROL);
    if (!control?.closest('[data-chat-flow]')) return;
    if (event.type === 'keydown' && (control.tagName === 'BUTTON' || event.repeat || !['Enter', ' '].includes(event.key))) return;
    const opening = control.getAttribute('aria-expanded') === 'false';
    let prior;
    if (opening && control.matches('.dsc-body-turn__label, [data-process-activity], [data-variant="think"] [data-disclosure-row]')) {
      prior = new Map();
      for (const element of dscBodyExpansionTargets(control)) {
        if (element.dataset.chatMotion === 'collapse') {
          const style = getComputedStyle(element);
          prior.set(element, { height: Number.parseFloat(style.height) || 0, marginTop: style.marginTop, opacity: Number(style.opacity) });
        } else if (element.hasAttribute('hidden') || control.hasAttribute('data-process-activity') || getComputedStyle(element).display === 'none') {
          prior.set(element, undefined);
        }
      }
    }
    pending.set(control, { opening, prior });
    if (!frame) frame = requestAnimationFrame(flush);
  };
  document.addEventListener('click', onActivate, true);
  document.addEventListener('keydown', onActivate, true);
  document.addEventListener('visibilitychange', clear);
  reduce.addEventListener('change', clear);
  return () => {
    clear();
    document.removeEventListener('click', onActivate, true);
    document.removeEventListener('keydown', onActivate, true);
    document.removeEventListener('visibilitychange', clear);
    reduce.removeEventListener('change', clear);
  };
}

// 正文流式平滑：宿主每次到达都会把末尾段落整体重写，插件无法包裹字符，
// 所以不减少渲染，只限制“露出来”的速度——把正文容器裁到当前揭示行，再用同色
// 柔边盖住当前行光标之后的字符，并按顺序推进已收到的文本块。
const DSC_BODY_SMOOTH = {
  tailKeep: 8,      // 仅仍在增长的末尾文本单元保留的未揭示字数
  minCps: 62.5,     // 每秒最低揭示字数
  drainMs: 700,     // 积压按该时长摊平
  finishCps: 900,   // data-streaming 移除后的最低排空速度
  frameMs: 1000 / 144, // 正文揭示和布局测量的帧间预算
  holdMs: 400       // 文本停止增长超过该时长后不再保留末尾缓冲
};
const DSC_BODY_REVEAL_MODE_ATTR = 'data-dsc-stream-reveal';
const DSC_BODY_REVEAL_RUN_ATTR = 'data-dsc-reveal-run';
const DSC_BODY_REVEAL_BLOCK_ATTR = 'data-dsc-reveal-block-fade';
const DSC_BODY_REVEAL_COLOR_VAR = '--dsc-reveal-color';
const DSC_BODY_REVEAL_HIGHLIGHT_PREFIX = 'dsc-reveal-step-';
const DSC_BODY_HIGHLIGHT = Object.freeze({
  steps: 8,
  fadeMs: 240,
  firstSightLimit: 200,
  burstLimit: 8000,
  maxActiveRuns: 512,
  slowFrameMs: 50,
  slowFrameRun: 4,
  yieldMs: 3000,
  blockFadeMs: 220
});

function dscBodyHighlightSupported() {
  return typeof CSS !== 'undefined' && CSS !== null && CSS.highlights != null
    && typeof Highlight === 'function' && typeof StaticRange === 'function';
}

function createStreamingRevealModeSource(ctx) {
  let mode = 'smooth';
  let form = null;
  let offForm = null;
  let injectFiber = null;
  let disposed = false;
  const listeners = new Set();
  const publish = next => {
    if (disposed || mode === next) return;
    mode = next;
    for (const listener of [...listeners]) {
      try { listener(); } catch (error) { console.error('codex-style: reveal mode listener failed', error); }
    }
  };
  const sync = () => {
    if (disposed) return;
    const snapshot = form?.getSnapshot?.();
    const desired = snapshot?.status === 'ready' && snapshot.value?.streamingHighlightReveal === true;
    publish(desired && dscBodyHighlightSupported() ? 'highlight' : 'smooth');
  };
  const attach = scope => {
    if (typeof scope?.configForms?.get !== 'function') return;
    const bind = () => {
      const next = scope.configForms.get('ui-skin-codex-style');
      offForm?.();
      offForm = null;
      form = next || null;
      if (form && typeof form.subscribe === 'function') offForm = form.subscribe(sync);
      sync();
      return () => {
        offForm?.();
        offForm = null;
        if (form === next) form = null;
        sync();
      };
    };
    if (typeof scope.effect === 'function') scope.effect(bind, 'codex-style: reveal mode preference');
    else bind();
  };
  if (typeof ctx?.inject === 'function') {
    try { injectFiber = ctx.inject(['configForms'], attach); } catch { injectFiber = null; }
  } else {
    sync();
  }
  return {
    getSnapshot: () => mode,
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      offForm?.();
      offForm = null;
      form = null;
      try {
        if (typeof injectFiber === 'function') injectFiber();
        else injectFiber?.dispose?.();
      } catch (error) {
        console.error('codex-style: reveal mode scope dispose failed', error);
      }
      injectFiber = null;
      listeners.clear();
    }
  };
}

// 只按公开块级标签识别 Markdown 文本块与揭示单元，不依赖宿主的哈希类名。
const DSC_BODY_MD_BLOCKS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'PRE', 'BLOCKQUOTE', 'TABLE', 'HR', 'FIGURE', 'DL']);

// 按顺序收集互不重叠的语义单元。表格、图片等非正文块不作为揭示单元，但仍会被
// 正文容器的裁剪挡住，不会绕过其前方尚未揭示的文字。
function dscBodyCollectUnits(container) {
  const units = [];
  for (const wrapper of container.children) {
    if (wrapper.nodeType !== 1) continue;
    if (DSC_BODY_MD_BLOCKS.has(wrapper.tagName)) {
      dscBodyCollectBlock(wrapper, units);
      continue;
    }
    let markdown = false;
    for (const child of wrapper.children) {
      if (DSC_BODY_MD_BLOCKS.has(child.tagName)) { markdown = true; break; }
    }
    if (!markdown) continue;
    for (const block of wrapper.children) dscBodyCollectBlock(block, units);
  }
  return units;
}

function dscBodyCollectBlock(block, units) {
  switch (block.tagName) {
    case 'P': case 'H1': case 'H2': case 'H3': case 'H4': case 'H5': case 'H6':
      units.push({ el: block, leaf: true, fade: dscBodyHasNonTextInline(block) });
      break;
    case 'PRE':
      // 代码块无法逐字裁剪，整块淡入。
      units.push({ el: block, leaf: false, fade: true });
      break;
    case 'BLOCKQUOTE':
      // 引用块以不重叠单元整体揭示，不拆到内部段落。
      units.push({ el: block, leaf: false, fade: true });
      break;
    case 'UL': case 'OL':
      if (dscBodySimpleList(block)) {
        for (const item of block.children) {
          if (item.tagName === 'LI') units.push({ el: item, leaf: true, fade: dscBodyHasNonTextInline(item) });
        }
      } else {
        units.push({ el: block, leaf: false, fade: true });
      }
      break;
    default:
      break;
  }
}

// 粗体、链接及行内代码仍由 Range 按其文字节点揭示；无法按文本定位的媒体才整块淡入。
function dscBodyHasNonTextInline(element) {
  if (element.querySelector('img,video,audio,canvas,iframe,input,button,math')) return true;
  for (const svg of element.querySelectorAll('svg')) {
    // 宿主给普通链接附加 aria-hidden 图标；它不应让整段文字绕过揭示。
    if (svg.getAttribute('aria-hidden') === 'true' && svg.closest('a')?.textContent.trim()) continue;
    return true;
  }
  return false;
}

// 列表项只含行内内容时逐项揭示；含嵌套块时整表作为一个单元，避免父子单元重叠。
function dscBodySimpleList(list) {
  if (!list.children.length) return false;
  for (const item of list.children) {
    if (item.tagName !== 'LI') return false;
    for (const child of item.children) {
      if (DSC_BODY_MD_BLOCKS.has(child.tagName)) return false;
    }
  }
  return true;
}

const DSC_BODY_REASONING_GROUP = '[data-chat-group-part="reasoning"]';
const DSC_BODY_REASONING = `${DSC_BODY_REASONING_GROUP}, [data-variant="think"]`;

// 宿主的正文和思考分组共用 AssistantMarkdown，思考摘要也有 data-streaming。
// 按宿主公开标记排除思考，然后检查它是否是带正文容器的流式根。
function dscBodyIsRoot(root) {
  if (!root || root.nodeType !== 1 || root.tagName !== 'DIV') return false;
  if (!root.hasAttribute('data-streaming')) return false;
  const body = root.firstElementChild;
  return body?.tagName === 'DIV' && !root.closest(DSC_BODY_REASONING);
}

function dscBodyNodeHasRoot(node) {
  if (!node || node.nodeType !== 1 || node.closest(DSC_BODY_REASONING)) return false;
  if (dscBodyIsRoot(node)) return true;
  for (const root of node.querySelectorAll('div[data-streaming]')) if (dscBodyIsRoot(root)) return true;
  return false;
}

// 当前单元之后是否还有元素内容（正文块或其他非正文块），用于判断是否仍在写最后一段。
function dscBodyHasFollowing(container, element) {
  let node = element;
  while (node && node !== container) {
    let sibling = node.nextElementSibling;
    while (sibling?.classList.contains('dsc-body-edge-viewport')) sibling = sibling.nextElementSibling;
    if (sibling) return true;
    node = node.parentElement;
  }
  return false;
}

function createBodyFrameScheduler() {
  const tasks = new Map();
  let frame = 0;
  let nextId = 0;
  let disposed = false;
  const flush = timestamp => {
    frame = 0;
    if (disposed) return;
    const batch = [...tasks.values()];
    tasks.clear();
    for (const task of batch) {
      if (disposed) return;
      try { task.read?.(timestamp); } catch (error) { console.error('codex-style: frame read failed', error); }
    }
    for (const task of batch) {
      if (disposed) return;
      try { task.write?.(timestamp); } catch (error) { console.error('codex-style: frame write failed', error); }
    }
  };
  const schedule = () => {
    if (disposed || frame || tasks.size === 0) return;
    frame = requestAnimationFrame(flush);
  };
  return {
    request(task) {
      if (disposed) return () => {};
      const token = ++nextId;
      tasks.set(token, task);
      schedule();
      return () => {
        tasks.delete(token);
        if (!tasks.size && frame) { cancelAnimationFrame(frame); frame = 0; }
      };
    },
    dispose() {
      disposed = true;
      tasks.clear();
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
    }
  };
}

function dscBodyTextIndex(element, cache = null) {
  const existing = cache?.get(element);
  if (existing) return existing;
  const nodes = [];
  let total = 0;
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.length) continue;
    nodes.push({ node, start: total, length: node.length });
    total += node.length;
  }
  const entry = { nodes, total };
  cache?.set(element, entry);
  return entry;
}

function dscBodyCharRect(element, index, cache = null) {
  const entry = dscBodyTextIndex(element, cache);
  const remain = Math.max(0, Math.floor(index));
  if (remain >= entry.total) return null;
  let low = 0;
  let high = entry.nodes.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const item = entry.nodes[mid];
    if (remain < item.start) {
      high = mid - 1;
    } else if (remain >= item.start + item.length) {
      low = mid + 1;
    } else {
      const range = document.createRange();
      try {
        range.setStart(item.node, remain - item.start);
        range.setEnd(item.node, remain - item.start + 1);
      } catch {
        return null;
      }
      for (const rect of range.getClientRects()) {
        if (rect.width > 0.2 && rect.height > 0.2) return rect;
      }
      return null;
    }
  }
  return null;
}

function dscBodyInlineBounds(element, originTop) {
  const bounds = [];
  for (const inline of element.querySelectorAll('a, code, a svg[aria-hidden="true"]')) {
    // 折行链接按可见片段测量，不能用整个链接跨多行的外接矩形。
    for (const rect of inline.getClientRects()) {
      if (rect.width && rect.height) bounds.push({ top: rect.top - originTop, bottom: rect.bottom - originTop });
    }
  }
  return { element, bounds };
}

// 取正文所在滚动区实际底色；取不到时调用方降级为整块淡入（不能只裁不遮）。
function dscBodyEdgeColor(root) {
  const scroller = root.closest('[data-conversation-scroll]');
  let node = scroller || root;
  while (node) {
    const color = getComputedStyle(node).backgroundColor;
    if (color && color !== 'transparent' && color !== 'rgba(0, 0, 0, 0)') return color;
    node = node.parentElement;
  }
  return null;
}

function dscBodyHighlightCss() {
  const { steps } = DSC_BODY_HIGHLIGHT;
  const scope = `body[data-dsc-codex-body][${DSC_BODY_REVEAL_MODE_ATTR}="highlight"] [data-streaming] [${DSC_BODY_REVEAL_RUN_ATTR}]`;
  const rules = [];
  for (let step = 0; step < steps; step += 1) {
    const t = step / (steps - 1);
    const alpha = Math.round((1 - Math.pow(1 - t, 2)) * 10000) / 100;
    rules.push(`${scope}::highlight(${DSC_BODY_REVEAL_HIGHLIGHT_PREFIX}${step}) {\n  color: color-mix(in srgb, var(${DSC_BODY_REVEAL_COLOR_VAR}, currentColor) ${alpha}%, transparent);\n}`);
  }
  return rules.join('\n');
}

function dscBodyCommonPrefix(left, right) {
  const limit = Math.min(left.length, right.length);
  let index = 0;
  while (index < limit && left.charCodeAt(index) === right.charCodeAt(index)) index += 1;
  return index;
}

// 只为当前会逐字揭示的 Markdown 单元建立快照；代码块/引用/复杂列表由整块 CSS 淡入负责。
function dscBodyHighlightState(container) {
  const entries = [];
  const parts = [];
  const blocks = new Set();
  let start = 0;
  for (const unit of dscBodyCollectUnits(container)) {
    if (unit.fade) {
      if (unit.el) blocks.add(unit.el);
      continue;
    }
    const walker = document.createTreeWalker(unit.el, NodeFilter.SHOW_TEXT, null);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const data = node.data;
      if (!data) continue;
      entries.push({ node, start, data });
      parts.push(data);
      start += data.length;
    }
  }
  return { snapshot: { text: parts.join(''), entries }, blocks };
}

function dscBodySnapshotRange(snapshot, start, end) {
  const entries = snapshot.entries;
  let first = null;
  let last = null;
  for (const entry of entries) {
    const entryStart = entry.start;
    const entryEnd = entryStart + entry.node.data.length;
    if (entryEnd <= start) continue;
    if (entryStart >= end) break;
    if (!first) first = { node: entry.node, offset: Math.max(0, start - entryStart) };
    last = { node: entry.node, offset: Math.min(entry.node.data.length, end - entryStart) };
  }
  if (!first || !last) return null;
  try {
    return new StaticRange({
      startContainer: first.node,
      startOffset: first.offset,
      endContainer: last.node,
      endOffset: last.offset
    });
  } catch {
    return null;
  }
}

function dscBodyRangeElements(snapshot, start, end, target) {
  for (const entry of snapshot.entries) {
    const entryStart = entry.start;
    const entryEnd = entryStart + entry.node.data.length;
    if (entryEnd <= start) continue;
    if (entryStart >= end) break;
    const element = entry.node.parentElement;
    if (element) target.add(element);
  }
}

function dscBodyCreateHighlightRegistry() {
  const { steps } = DSC_BODY_HIGHLIGHT;
  const names = Array.from({ length: steps }, (_, step) => DSC_BODY_REVEAL_HIGHLIGHT_PREFIX + step);
  const values = new Array(steps).fill(null);
  return {
    setStep(step, ranges) {
      let highlight = values[step];
      if (ranges.length === 0) {
        if (highlight && highlight.size > 0) highlight.clear();
        return;
      }
      if (!highlight) {
        highlight = new Highlight();
        values[step] = highlight;
        CSS.highlights.set(names[step], highlight);
      } else {
        highlight.clear();
      }
      for (const range of ranges) highlight.add(range);
    },
    clear() {
      for (const highlight of values) if (highlight && highlight.size > 0) highlight.clear();
    },
    remove() {
      for (let step = 0; step < steps; step += 1) {
        const highlight = values[step];
        if (highlight) highlight.clear();
        values[step] = null;
        CSS.highlights.delete(names[step]);
      }
    }
  };
}

function dscBodyCreateRevealColors() {
  let seen = new WeakMap();
  const marked = new Set();
  return {
    publish(elements) {
      const active = new Set();
      const theme = document.body.hasAttribute('data-ds-dark-theme') ? 'dark' : 'light';
      const writes = new Map();
      for (const element of elements) {
        if (!element?.isConnected) continue;
        active.add(element);
        const signature = theme + '|' + (element.getAttribute('class') || '');
        if (seen.get(element) === signature && element.hasAttribute(DSC_BODY_REVEAL_RUN_ATTR)) continue;
        seen.set(element, signature);
        const color = getComputedStyle(element).color;
        if (color) writes.set(element, color);
      }
      for (const [element, color] of writes) {
        if (element.style.getPropertyValue(DSC_BODY_REVEAL_COLOR_VAR) !== color) {
          element.style.setProperty(DSC_BODY_REVEAL_COLOR_VAR, color);
        }
        if (!element.hasAttribute(DSC_BODY_REVEAL_RUN_ATTR)) {
          element.setAttribute(DSC_BODY_REVEAL_RUN_ATTR, '');
          marked.add(element);
        }
      }
      for (const element of [...marked]) {
        if (active.has(element) && element.isConnected) continue;
        element.removeAttribute(DSC_BODY_REVEAL_RUN_ATTR);
        element.style.removeProperty(DSC_BODY_REVEAL_COLOR_VAR);
        marked.delete(element);
        seen.delete(element);
      }
    },
    remove() {
      for (const element of marked) {
        element.removeAttribute(DSC_BODY_REVEAL_RUN_ATTR);
        element.style.removeProperty(DSC_BODY_REVEAL_COLOR_VAR);
      }
      marked.clear();
      seen = new WeakMap();
    }
  };
}

const DSC_CHAT_ROW_SELECTOR = '[data-chat-flow-kind]';
const DSC_CHAT_ROW_LAID_OUT = 'data-dsc-chat-laid-out';
const DSC_CHAT_ROW_HEIGHT_ATTR = 'data-dsc-chat-row-height';
const DSC_CHAT_ROW_EXCLUDED_KINDS = new Set(['user', 'steering', 'turn-tail']);
const DSC_CHAT_ROW_CACHE_LIMIT = 4096;
const DSC_CHAT_ROW_WIDTH_SETTLE_MS = 140;

function dscChatRowKey(row) {
  const node = row.getAttribute('data-chat-node-key');
  if (!node) return null;
  const session = row.closest('[data-conversation-session]')?.getAttribute('data-conversation-session') || '';
  return session + '|' + node + '|' + (row.getAttribute('data-chat-flow-kind') || '') + '|' +
    (row.getAttribute('data-chat-group-part') || '');
}

function dscChatRowHeightCache(limit = DSC_CHAT_ROW_CACHE_LIMIT) {
  const values = new Map();
  return {
    get(key) {
      const height = values.get(key);
      if (height === undefined) return undefined;
      values.delete(key);
      values.set(key, height);
      return height;
    },
    set(key, height) {
      if (!Number.isFinite(height) || height <= 0) return;
      values.delete(key);
      values.set(key, height);
      while (values.size > limit) values.delete(values.keys().next().value);
    },
    clear() { values.clear(); },
    get size() { return values.size; }
  };
}

function dscChatRowEligible(row) {
  if (!row?.isConnected) return false;
  if (DSC_CHAT_ROW_EXCLUDED_KINDS.has(row.getAttribute('data-chat-flow-kind'))) return false;
  if (row.closest('[hidden], [data-turn-process-hidden]')) return false;
  if (row.querySelector('[hidden], [data-turn-process-hidden], [data-streaming]')) return false;
  if (row.parentElement?.closest(DSC_CHAT_ROW_SELECTOR)) return false;
  if (row.contains(document.activeElement)) return false;
  if (row.querySelector('[role="tooltip"]')) return false;
  return true;
}

function mountChatRowSkip(bus, scheduler = null) {
  if (typeof MutationObserver !== 'function'
      || typeof document.querySelector !== 'function'
      || typeof document.querySelectorAll !== 'function') return () => {};
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const heights = dscChatRowHeightCache();
  const waiting = new Set();
  let scroller = null;
  let resize = null;
  let lastWidth = 0;
  let lastFontSignature = '';
  let settleTimer = 0;
  let cancelMeasure = null;
  let disposed = false;
  const frames = scheduler ?? {
    request(task) {
      const id = requestAnimationFrame(() => {
        task.read?.();
        task.write?.();
      });
      return () => cancelAnimationFrame(id);
    }
  };

  const unmark = row => {
    row.removeAttribute(DSC_CHAT_ROW_LAID_OUT);
    row.removeAttribute(DSC_CHAT_ROW_HEIGHT_ATTR);
    row.style.removeProperty('contain-intrinsic-size');
  };

  const applyCached = row => {
    const key = dscChatRowKey(row);
    const height = key ? heights.get(key) : undefined;
    if (height === undefined) return false;
    row.style.setProperty('contain-intrinsic-size', `auto ${height}px`);
    row.setAttribute(DSC_CHAT_ROW_HEIGHT_ATTR, String(height));
    row.setAttribute(DSC_CHAT_ROW_LAID_OUT, '');
    return true;
  };

  const queueRow = (row, cachedBeforeLayout) => {
    if (!row || row.nodeType !== 1 || !row.matches?.(DSC_CHAT_ROW_SELECTOR)) return;
    if (!dscChatRowEligible(row)) {
      unmark(row);
      return;
    }
    if (cachedBeforeLayout && applyCached(row)) return;
    if (!row.hasAttribute(DSC_CHAT_ROW_LAID_OUT)) waiting.add(row);
  };

  const requestMeasure = () => {
    if (cancelMeasure || waiting.size === 0 || disposed) return;
    const batch = [...waiting];
    waiting.clear();
    const measured = [];
    cancelMeasure = frames.request({
      read() {
        for (const row of batch) {
          if (!dscChatRowEligible(row)) continue;
          const height = row.getBoundingClientRect().height;
          if (height > 0) measured.push({ row, height: Math.round(height * 100) / 100 });
        }
      },
      write() {
        cancelMeasure = null;
        for (const { row, height } of measured) {
          if (!dscChatRowEligible(row)) continue;
          const key = dscChatRowKey(row);
          if (key) heights.set(key, height);
          row.style.setProperty('contain-intrinsic-size', `auto ${height}px`);
          row.setAttribute(DSC_CHAT_ROW_HEIGHT_ATTR, String(height));
          row.setAttribute(DSC_CHAT_ROW_LAID_OUT, '');
        }
        requestMeasure();
      }
    });
  };

  const disconnectWidth = () => {
    resize?.disconnect();
    resize = null;
    scroller = null;
    lastWidth = 0;
    lastFontSignature = '';
  };

  const layoutFontSignature = () => {
    const style = scroller && typeof getComputedStyle === 'function' ? getComputedStyle(scroller) : null;
    const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
    return (style?.fontSize || '') + '|' + dpr;
  };

  const scheduleRelay = () => {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      settleTimer = 0;
      if (!disposed) relayAll();
    }, DSC_CHAT_ROW_WIDTH_SETTLE_MS);
  };

  const relayAll = () => {
    heights.clear();
    for (const row of document.querySelectorAll(DSC_CHAT_ROW_SELECTOR)) {
      unmark(row);
      if (dscChatRowEligible(row)) waiting.add(row);
    }
    requestMeasure();
  };

  const followScroller = () => {
    const next = document.querySelector('[data-conversation-scroll]');
    if (next === scroller) return;
    disconnectWidth();
    scroller = next;
    if (!next || typeof ResizeObserver !== 'function') return;
    lastWidth = next.getBoundingClientRect?.().width || next.clientWidth || 0;
    lastFontSignature = layoutFontSignature();
    resize = new ResizeObserver(entries => {
      if (disposed) return;
      const width = entries[entries.length - 1]?.contentRect?.width ?? 0;
      if (!(width > 0)) return;
      const fontSignature = layoutFontSignature();
      const widthChanged = lastWidth > 0 && Math.abs(width - lastWidth) >= 0.5;
      const fontChanged = fontSignature !== lastFontSignature;
      lastWidth = width;
      lastFontSignature = fontSignature;
      if (widthChanged || fontChanged) scheduleRelay();
    });
    resize.observe(next);
  };

  const scanAll = () => {
    for (const row of document.querySelectorAll(DSC_CHAT_ROW_SELECTOR)) {
      if (!dscChatRowEligible(row)) {
        unmark(row);
        continue;
      }
      if (!applyCached(row) && !row.hasAttribute(DSC_CHAT_ROW_LAID_OUT)) waiting.add(row);
    }
    requestMeasure();
  };

  const onRecords = records => {
    if (disposed) return;
    let scrollerChanged = false;
    for (const record of records) {
      const target = record.target;
      if (record.type === 'childList') {
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches?.(DSC_CHAT_ROW_SELECTOR)) queueRow(node, true);
          for (const row of node.querySelectorAll?.(DSC_CHAT_ROW_SELECTOR) ?? []) queueRow(row, true);
          if (node.matches?.('[data-conversation-scroll]') || node.querySelector?.('[data-conversation-scroll]')) scrollerChanged = true;
        }
        for (const node of record.removedNodes) {
          if (node.nodeType === 1 && (node.matches?.('[data-conversation-scroll]') || node.querySelector?.('[data-conversation-scroll]'))) scrollerChanged = true;
        }
        const targetRow = (target.nodeType === 1 ? target : target.parentElement)?.closest?.(DSC_CHAT_ROW_SELECTOR);
        if (targetRow) {
          unmark(targetRow);
          if (dscChatRowEligible(targetRow)) waiting.add(targetRow);
        }
      } else if (record.type === 'attributes') {
        if (record.attributeName !== 'hidden'
            && record.attributeName !== 'data-streaming'
            && record.attributeName !== 'data-turn-process-hidden'
            && record.attributeName !== 'data-chat-flow-kind') continue;
        const rows = [];
        if (target.matches?.(DSC_CHAT_ROW_SELECTOR)) rows.push(target);
        for (const row of target.querySelectorAll?.(DSC_CHAT_ROW_SELECTOR) ?? []) rows.push(row);
        const outer = target.closest?.(DSC_CHAT_ROW_SELECTOR);
        if (outer) rows.push(outer);
        for (const row of rows) {
          unmark(row);
          if (dscChatRowEligible(row)) waiting.add(row);
        }
      }
    }
    if (scrollerChanged) followScroller();
    requestMeasure();
  };

  const onSuspend = () => {
    cancelMeasure?.();
    cancelMeasure = null;
  };
  const onResume = () => {
    followScroller();
    scanAll();
  };

  const onWindowResize = () => {
    if (disposed || !scroller) return;
    const width = scroller.getBoundingClientRect?.().width || 0;
    const fontSignature = layoutFontSignature();
    const widthChanged = lastWidth > 0 && Math.abs(width - lastWidth) >= 0.5;
    const fontChanged = fontSignature !== lastFontSignature;
    if (widthChanged) lastWidth = width;
    if (fontChanged) lastFontSignature = fontSignature;
    if (widthChanged || fontChanged) scheduleRelay();
  };
  globalThis.addEventListener?.('resize', onWindowResize, { passive: true });

  const offBus = ownBus.subscribe({
    types: ['childList', 'attributes'],
    attributes: ['hidden', 'data-streaming', 'data-turn-process-hidden', 'data-chat-flow-kind'],
    onRecords,
    onSuspend,
    onResume
  });
  followScroller();
  scanAll();

  return () => {
    disposed = true;
    offBus();
    if (!bus) ownBus.dispose();
    globalThis.removeEventListener?.('resize', onWindowResize);
    cancelMeasure?.();
    cancelMeasure = null;
    clearTimeout(settleTimer);
    settleTimer = 0;
    disconnectWidth();
    for (const row of document.querySelectorAll(DSC_CHAT_ROW_SELECTOR)) unmark(row);
    waiting.clear();
    heights.clear();
  };
}

const BODY_MUTATION_ATTRIBUTES = Object.freeze([
  'data-streaming',
  'data-conversation-session',
  'data-ds-dark-theme',
  'hidden',
  'data-process-activity',
  'data-shimmer',
  'data-state',
  'aria-expanded',
  'data-chat-flow-kind',
  'data-turn-process-hidden',
  'data-submission-echo',
  'data-message-bubble',
  'data-code-block-content',
  'data-code-block-banner',
  'data-compaction-icon',
  'data-dsc-body-running',
  'data-chat-turn',
  'data-chat-group-part',
  'data-dsc-turn-has-answer',
  'data-content-phase',
  'data-chat-flow',
  'aria-label',
  'data-sidebar-collapsed',
  'data-global-panel',
  'data-phase',
  'aria-haspopup',
  'contenteditable',
  'aria-disabled',
  'inert',
  'aria-hidden',
  'disabled',
  'data-dsc-context-empty',
  'data-dsc-context-retired',
  'data-composer-card',
  'data-composer-dock',
  'data-slot',
  'data-slot-item',
  'data-slot-children'
]);

function createMutationBus(root, options = {}) {
  const Observer = options.MutationObserver || globalThis.MutationObserver;
  const doc = options.document || root?.ownerDocument || globalThis.document;
  if (!root || typeof Observer !== 'function') return null;

  const subscribers = new Set();
  let observer = null;
  let connected = false;
  let listening = false;
  let disposed = false;

  const report = (label, error) => {
    console.error('[codex-style] ' + label + ' failed', error);
  };

  const deliver = records => {
    if (disposed || !records.length) return;
    for (const subscriber of subscribers) {
      const selected = [];
      for (const record of records) {
        if (!subscriber.types.has(record.type)) continue;
        if (record.type === 'attributes' && subscriber.attributes &&
            !subscriber.attributes.has(record.attributeName)) continue;
        selected.push(record);
      }
      if (!selected.length) continue;
      try { subscriber.onRecords(selected); } catch (error) { report('mutation subscriber', error); }
    }
  };

  const connect = () => {
    if (disposed || connected || !subscribers.size || doc?.visibilityState === 'hidden') return;
    observer ??= new Observer(deliver);
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: BODY_MUTATION_ATTRIBUTES
    });
    connected = true;
  };

  const disconnect = () => {
    if (!connected) return;
    observer?.disconnect();
    connected = false;
  };

  const onVisibility = () => {
    if (disposed) return;
    if (doc?.visibilityState === 'hidden') {
      for (const subscriber of subscribers) {
        try { subscriber.onSuspend?.(); } catch (error) { report('mutation suspend', error); }
      }
      disconnect();
      return;
    }
    connect();
    for (const subscriber of subscribers) {
      try { subscriber.onResume?.(); } catch (error) { report('mutation resume', error); }
    }
  };

  const listen = () => {
    if (disposed || listening) return;
    doc?.addEventListener?.('visibilitychange', onVisibility);
    listening = true;
  };
  const unlisten = () => {
    if (!listening) return;
    doc?.removeEventListener?.('visibilitychange', onVisibility);
    listening = false;
  };

  return {
    subscribe(spec) {
      if (disposed) return () => {};
      const subscriber = {
        types: new Set(spec.types || ['childList']),
        attributes: Array.isArray(spec.attributes) ? new Set(spec.attributes) : null,
        onRecords: spec.onRecords,
        onSuspend: spec.onSuspend,
        onResume: spec.onResume
      };
      if (!subscribers.size) listen();
      subscribers.add(subscriber);
      connect();
      return () => {
        subscribers.delete(subscriber);
        if (!subscribers.size) {
          disconnect();
          unlisten();
        }
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      subscribers.clear();
      disconnect();
      observer = null;
      unlisten();
    }
  };
}

function mountBodySmoothing(bus, scheduler = null) {
  if (typeof MutationObserver !== 'function' || typeof requestAnimationFrame !== 'function') return () => {};
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const states = new Map();
  const layers = new Set();
  const seenViews = new WeakMap();
  const knownViews = new WeakMap();
  const shownRoots = new WeakSet();
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let frame = 0;
  let cancelViewBaseline = null;
  let wakeTimer = 0;
  let wakeAt = 0;
  let nextFrameAt = 0;
  let disposed = false;
  const textIndexCache = new Map();
  let lastStepAt = 0;
  let slowFrames = 0;
  let degradeUntil = 0;
  const isReduced = () => !!(reduce && reduce.matches);
  const isHidden = () => document.visibilityState === 'hidden';
  const watchedViews = new Map();
  const sizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => {
    if (disposed) return;
    let resumed = false;
    let geometryChanged = false;
    for (const entry of entries) {
      const target = entry.target;
      if (watchedViews.has(target)) {
        if (!target.isConnected) { sizeObserver.unobserve(target); watchedViews.delete(target); continue; }
        const visible = !!target.getClientRects().length;
        const previousVisible = watchedViews.get(target);
        const wasVisible = previousVisible === true;
        watchedViews.set(target, visible);
        if (!visible) {
          for (const state of [...states.values()]) if (state.view === target) release(state);
        } else if (previousVisible === false) resumed = true;
      } else {
        for (const state of states.values()) {
          if (state.container !== target || state.width === entry.contentRect.width) continue;
          state.width = entry.contentRect.width;
          state.paintKey = null;
          geometryChanged = true;
        }
      }
    }
    if (resumed) syncStates(false, true);
    if (resumed || geometryChanged) schedule();
  }) : null;

  function watchView(view, immediate = true) {
    if (!view || watchedViews.has(view) || !sizeObserver) return;
    watchedViews.set(view, immediate ? !!view.getClientRects().length : null);
    sizeObserver.observe(view);
  }

  function scheduleViewBaseline() {
    if (disposed || cancelViewBaseline) return;
    const views = [...document.querySelectorAll('[data-conversation-session]')];
    if (!views.length) return;
    const measured = [];
    let cancel = null;
    const task = {
      read() {
        measured.length = 0;
        for (const view of views) {
          if (!view.isConnected) continue;
          measured.push([view, !!view.getClientRects().length, view.getAttribute('data-conversation-session')]);
        }
      },
      write() {
        if (cancelViewBaseline === cancel) cancelViewBaseline = null;
        for (const [view, visible, session] of measured) {
          watchView(view, false);
          knownViews.set(view, session);
          if (visible) seenViews.set(view, session);
        }
      }
    };
    cancel = scheduler ? scheduler.request(task) : (() => {
      const id = requestAnimationFrame(() => { task.read(); task.write(); });
      return () => cancelAnimationFrame(id);
    })();
    cancelViewBaseline = cancel;
  }

  let cancelFrame = null;
  function unschedule() {
    cancelFrame?.();
    cancelFrame = null;
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
  }
  function schedule() {
    if (cancelFrame || disposed) return;
    if (scheduler) {
      cancelFrame = scheduler.request({
        write: now => {
          cancelFrame = null;
          step(now);
        }
      });
    } else {
      frame = requestAnimationFrame(now => {
        frame = 0;
        cancelFrame = null;
        step(now);
      });
      cancelFrame = () => { cancelAnimationFrame(frame); frame = 0; };
    }
  }

  // 缓冲区等待新增文字时无需逐帧空转；到期后再排空末尾。
  function scheduleWake(at) {
    if (disposed || (wakeTimer && wakeAt <= at)) return;
    if (wakeTimer) clearTimeout(wakeTimer);
    wakeAt = at;
    wakeTimer = setTimeout(() => { wakeTimer = 0; wakeAt = 0; schedule(); }, Math.max(1, at - performance.now()));
  }

  function cancelWake() {
    if (wakeTimer) clearTimeout(wakeTimer);
    wakeTimer = 0;
    wakeAt = 0;
  }

  // 每个正文 root 独立持有柔边层，避免多个 root 抢用同一层遮罩。
  function ensureLayer(state) {
    if (state.layer && state.layer.isConnected) return state.layer;
    const viewport = document.createElement('div');
    viewport.className = 'dsc-body-edge-viewport';
    viewport.setAttribute('aria-hidden', 'true');
    const layer = document.createElement('div');
    layer.className = 'dsc-body-edge';
    viewport.appendChild(layer);
    // 与文字共享布局和滚动坐标；宿主在 ResizeObserver 中跟随尾部时无需追帧校准。
    state.container.appendChild(viewport);
    layers.add(viewport);
    state.viewport = viewport;
    state.layer = layer;
    // 实色由遮罩的渐变淡出（CSS），不解析颜色字符串，主题/color() 写法都能用。
    if (state.color) layer.style.backgroundColor = state.color;
    return layer;
  }

  function hideLayer(state) {
    if (state.layer && state.layer.style.opacity !== '0') state.layer.style.opacity = '0';
    if (state.viewport) state.viewport.style.display = 'none';
  }

  // 只写 max-height 与裁剪类，并保存容器原有内联值，还原时原样写回。
  function applyClip(state, height) {
    const el = state.container;
    if (!el) return;
    if (state.clipSaved === null) {
      state.clipSaved = {
        value: el.style.getPropertyValue('max-height'),
        priority: el.style.getPropertyPriority('max-height'),
        hadClass: el.classList.contains('dsc-body-smooth-clip')
      };
    }
    const value = `${Math.max(0, Math.ceil(height))}px`;
    if (state.clipValue !== value) {
      el.style.setProperty('max-height', value);
      state.clipValue = value;
    }
    if (!el.classList.contains('dsc-body-smooth-clip')) el.classList.add('dsc-body-smooth-clip');
  }

  function clearClip(state) {
    const el = state.container;
    const saved = state.clipSaved;
    state.clipSaved = null;
    state.clipValue = '';
    if (!el || !saved) return;
    if (!saved.hadClass) el.classList.remove('dsc-body-smooth-clip');
    if (saved.value) el.style.setProperty('max-height', saved.value, saved.priority || '');
    else el.style.removeProperty('max-height');
  }

  function release(state) {
    shownRoots.add(state.root);
    clearClip(state);
    hideLayer(state);
    if (state.layer) {
      state.viewport.remove();
      layers.delete(state.viewport);
      state.viewport = null;
      state.layer = null;
    }
    for (const el of state.fadedEls) el.classList.remove('dsc-body-smooth-fade');
    state.fadedEls.clear();
    if (states.get(state.root) === state) states.delete(state.root);
    if (sizeObserver && state.container && ![...states.values()].some(other => other.container === state.container)) sizeObserver.unobserve(state.container);
  }

  function releaseAll() {
    for (const state of [...states.values()]) release(state);
  }

  function paintMask(state, rect, maskLeft, origin) {
    const layer = ensureLayer(state);
    if (!layer) return;
    const viewport = state.viewport;
    const set = (style, property, value) => { if (style[property] !== value) style[property] = value; };
    set(viewport.style, 'top', `${rect.top - origin.top}px`);
    set(viewport.style, 'height', `${rect.height}px`);
    set(viewport.style, 'display', 'block');
    // 本地坐标不受上方折叠、滚动或宿主尾随影响；裁剪由祖先的 overflow 负责。
    set(layer.style, 'transform', `translateX(${maskLeft - origin.left}px)`);
    if (layer.style.opacity !== '1') layer.style.opacity = '1';
  }

  // 当前单元裁到光标所在行底部；完全揭示后柔边放在最后一个字符右侧，挡住后续新增。
  function paintClipUnit(state) {
    const el = state.container;
    const unit = state.units[state.index];
    if (!el || !unit) { paintEnd(state); return; }
    const total = unit.el.textContent.length;
    const atEnd = state.cursor >= total;
    const key = `${state.index}:${Math.floor(state.cursor)}:${total}:${atEnd}`;
    // 局部遮罩无需追踪窗口坐标；光标还在同一字符时不重复测量整段排版。
    if (state.paintKey === key) return;
    if (state.paintKey === null) state.inlineBounds = null;
    state.paintKey = key;
    const box = el.getBoundingClientRect();
    if (total === 0) {
      applyClip(state, unit.el.getBoundingClientRect().top - box.top);
      hideLayer(state);
      return;
    }
    let index = atEnd ? total - 1 : Math.floor(state.cursor);
    let rect = dscBodyCharRect(unit.el, index, textIndexCache);
    if (!rect) {
      // 折叠空白/换行没有可测量字形，寻找同方向的可见字符，不能放开整个队列。
      const text = unit.el.textContent;
      if (atEnd) index = text.trimEnd().length - 1;
      else {
        const next = text.slice(index).search(/\S/);
        index = next < 0 ? -1 : index + next;
      }
      if (index >= 0) rect = dscBodyCharRect(unit.el, index, textIndexCache);
    }
    if (!rect) { paintBoundary(state); return; }
    const origin = { top: box.top + el.clientTop, left: box.left + el.clientLeft };
    // 字形的 Range 不包含链接/行内代码的背景和边框；合入同一行的实际盒子。
    if (state.inlineBounds?.element !== unit.el) state.inlineBounds = dscBodyInlineBounds(unit.el, origin.top);
    const lineTop = rect.top - origin.top;
    const lineBottom = rect.bottom - origin.top;
    let top = lineTop;
    let bottom = lineBottom;
    for (const inline of state.inlineBounds.bounds) {
      if (inline.bottom <= lineTop || inline.top >= lineBottom) continue;
      top = Math.min(top, inline.top);
      bottom = Math.max(bottom, inline.bottom);
    }
    applyClip(state, bottom + el.clientTop);
    paintMask(state, { top: top + origin.top, height: bottom - top }, atEnd ? rect.right : rect.left, origin);
  }

  function paintBoundary(state) {
    const el = state.container;
    const unit = state.units[state.index];
    if (!el || !unit) { paintEnd(state); return; }
    applyClip(state, unit.el.getBoundingClientRect().top - el.getBoundingClientRect().top);
    hideLayer(state);
  }

  // 队列清空后不再裁剪；新内容到达时由 MutationObserver 先同步遮住再逐帧揭示。
  function paintEnd(state) {
    state.paintKey = null;
    if (state.clipSaved !== null) clearClip(state);
    hideLayer(state);
  }

  function paintState(state) {
    if (state.index >= state.units.length) { paintEnd(state); return; }
    const unit = state.units[state.index];
    if (state.fadeAll || unit.fade) { paintBoundary(state); return; }
    paintClipUnit(state);
  }

  // 单元只在末尾追加；节点被替换或文本缩短时按身份/包含/位置对齐，不重放历史也不整段放开。
  function refreshUnits(state, baseline) {
    state.paintKey = null;
    state.queuedLength = null;
    const container = state.container;
    const next = container ? dscBodyCollectUnits(container) : [];
    if (baseline) {
      state.units = next;
      state.index = 0;
      state.cursor = 0;
      state.seenTotal = -1;
      state.grewAt = 0;
      if (!next.length) return true;
      if (state.fadeAll) { state.index = next.length; return true; }
      const last = next.length - 1;
      if (next[last].fade) { state.index = next.length; return true; }
      state.index = last;
      state.cursor = next[last].el.textContent.length;
      state.seenTotal = state.cursor;
      return true;
    }
    const prev = state.units;
    const prevIndex = state.index;
    const prevCursor = state.cursor;
    let same = prev.length === next.length;
    if (same) {
      for (let i = 0; i < next.length; i++) {
        if (prev[i].el !== next[i].el) { same = false; break; }
      }
    }
    if (same) { state.units = next; return false; }
    let index = next.length;
    let cursor = 0;
    if (prevIndex < prev.length) {
      const current = prev[prevIndex].el;
      let found = next.findIndex(unit => unit.el === current);
      let advanceTo = prevCursor;
      if (found < 0) {
        const absorbed = next.findIndex(unit => unit.el.contains(current));
        if (absorbed >= 0) { found = absorbed; advanceTo = Number.POSITIVE_INFINITY; }
      }
      if (found < 0 && prevIndex < next.length) { found = prevIndex; advanceTo = prevCursor; }
      if (found >= 0) { index = found; cursor = advanceTo; }
    } else if (next.length) {
      const known = new Set(prev.map(unit => unit.el));
      let first = -1;
      for (let i = 0; i < next.length; i++) {
        if (!known.has(next[i].el)) { first = i; break; }
      }
      if (prev.length === 0) { index = 0; cursor = 0; }
      else if (first > 0) { index = first; cursor = 0; }
      // 整批单元被宿主重建时按已展示基线处理，不重放历史内容。
    }
    state.units = next;
    state.seenTotal = -1;
    if (index >= next.length) { state.index = next.length; state.cursor = 0; return true; }
    const unit = next[index];
    const total = unit.el.textContent.length;
    state.index = index;
    state.cursor = unit.fade ? 0 : Math.min(cursor, total);
    return true;
  }

  function adoptContainer(state, container) {
    clearClip(state);
    if (sizeObserver && state.container) sizeObserver.unobserve(state.container);
    state.container = container;
    if (state.viewport) container.appendChild(state.viewport);
    if (sizeObserver && container) sizeObserver.observe(container);
    state.clipSaved = null;
    state.clipValue = '';
    state.paintKey = null;
    state.width = null;
  }

  function createState(root, baseline) {
    const state = {
      root,
      container: root.firstElementChild,
      units: [],
      index: 0,
      cursor: 0,
      seenTotal: -1,
      last: 0,
      grewAt: 0,
      finishing: false,
      finishRate: null,
      queuedLength: null,
      view: root.closest('[data-conversation-session]'),
      fadeUntil: 0,
      color: dscBodyEdgeColor(root),
      layer: null,
      viewport: null,
      clipSaved: null,
      clipValue: '',
      paintKey: null,
      inlineBounds: null,
      width: null,
      fadedEls: new Set()
    };
    state.fadeAll = state.color === null;
    states.set(root, state);
    state.session = state.view?.getAttribute('data-conversation-session');
    watchView(state.view);
    if (sizeObserver && state.container) sizeObserver.observe(state.container);
    refreshUnits(state, baseline);
    return state;
  }

  // 与 DOM 对账：新建/丢弃状态、更新流式标记，并在结构变化时同步建立遮蔽（早于绘制）。
  function syncStates(structureChanged, baseline = false) {
    if (disposed) return;
    for (const state of [...states.values()]) {
      if (!state.root.isConnected || (state.view &&
        (state.view.getAttribute('data-conversation-session') !== state.session || !state.view.getClientRects().length))) release(state);
    }
    if (isReduced() || isHidden()) { releaseAll(); return; }
    const views = new Map();
    for (const root of document.querySelectorAll('[data-streaming]')) {
      if (!dscBodyIsRoot(root)) continue;
      const view = root.closest('[data-conversation-session]');
      if (view && !view.getClientRects().length) { shownRoots.add(root); continue; }
      const session = view?.getAttribute('data-conversation-session');
      const entering = view && (knownViews.has(view) ? knownViews.get(view) !== session : seenViews.get(view) !== session);
      if (view) views.set(view, session);
      let state = states.get(root);
      if (!state) {
        // 启用/恢复/切回会话不重放；当前会话中新出现的输出从首块开始揭示。
        state = createState(root, baseline || entering || shownRoots.has(root));
        paintState(state);
        continue;
      }
      state.finishing = false;
      state.finishRate = null;
      if (!structureChanged) continue;
      const container = root.firstElementChild;
      if (container && container !== state.container) adoptContainer(state, container);
      refreshUnits(state, false);
      paintState(state);
    }
    for (const [view, session] of views) { seenViews.set(view, session); knownViews.set(view, session); }
    // 活跃流式路径保持同步基线；否则把全视图可见性读取移到帧调度器的读阶段。
    const hasStreamingRoots = typeof document.querySelector === 'function' && !!document.querySelector('[data-streaming]');
    if (hasStreamingRoots || states.size > 0) {
      for (const view of document.querySelectorAll('[data-conversation-session]')) {
        watchView(view);
        const session = view.getAttribute('data-conversation-session');
        knownViews.set(view, session);
        if (view.getClientRects().length) seenViews.set(view, session);
      }
    } else {
      for (const view of document.querySelectorAll('[data-conversation-session]')) {
        watchView(view, false);
        knownViews.set(view, view.getAttribute('data-conversation-session'));
      }
      scheduleViewBaseline();
    }
    for (const state of [...states.values()]) {
      if (state.root.hasAttribute('data-streaming')) continue;
      state.finishing = true;
      if (!structureChanged || !state.root.isConnected) continue;
      const container = state.root.firstElementChild;
      if (container && container !== state.container) adoptContainer(state, container);
      refreshUnits(state, false);
      paintState(state);
    }
  }

  function advance(state, now) {
    const finishing = state.finishing;
    const delta = state.last ? Math.min(64, Math.max(0, now - state.last)) : 16;
    state.last = now;
    if (state.queuedLength === null) {
      state.queuedLength = 0;
      if (!state.fadeAll) {
        for (let i = state.index; i < state.units.length; i++) {
          const unit = state.units[i];
          if (!unit.fade) state.queuedLength += unit.el.textContent.length;
        }
      }
    }
    const catchupRate = Math.max(0, state.queuedLength - state.cursor) * 1000 / DSC_BODY_SMOOTH.drainMs;
    let rate = Math.max(DSC_BODY_SMOOTH.minCps, catchupRate);
    if (finishing) {
      // 结束后按整队剩余字数排空；补到的尾部文字仍可提高排空速度。
      state.finishRate = Math.max(state.finishRate ?? DSC_BODY_SMOOTH.finishCps, catchupRate);
      rate = state.finishRate;
    }
    if (now < degradeUntil) rate = Math.max(rate, DSC_BODY_SMOOTH.finishCps);
    let budget = rate * delta / 1000;
    let guard = 0;
    for (;;) {
      if (guard++ > 64) { paintState(state); return true; }
      if (state.index >= state.units.length) {
        if (finishing && now >= state.fadeUntil) { release(state); return false; }
        if (finishing) scheduleWake(state.fadeUntil);
        paintEnd(state);
        return false;
      }
      const unit = state.units[state.index];
      if (!unit.el.isConnected) { refreshUnits(state, false); continue; }
      // 代码块和无法按文字定位的媒体淡入一次后推进队列。
      if (state.fadeAll || unit.fade) {
        if (!state.fadedEls.has(unit.el)) {
          if (!unit.el.classList.contains('dsc-body-smooth-fade')) {
            state.fadedEls.add(unit.el);
            unit.el.classList.add('dsc-body-smooth-fade');
            state.fadeUntil = Math.max(state.fadeUntil, now + 200);
          }
        }
        state.index += 1;
        state.cursor = 0;
        state.seenTotal = -1;
        continue;
      }
      const total = unit.el.textContent.length;
      // 文本被宿主缩短时先夹紧进度，避免 cursor 越界后把整段内容一次放开。
      if (state.cursor > total) state.cursor = total;
      if (total > state.seenTotal) state.grewAt = now;
      state.seenTotal = total;
      const last = state.index === state.units.length - 1;
      // 只有“之后没有任何内容”的末段才保留末尾缓冲；其后还有块时视为已冻结，继续摊平。
      const tail = last && !dscBodyHasFollowing(state.container, unit.el);
      const live = tail && !finishing && now - state.grewAt <= DSC_BODY_SMOOTH.holdMs;
      const backlog = total - state.cursor;
      const available = live ? backlog - DSC_BODY_SMOOTH.tailKeep : backlog;
      if (available > 0.01) {
        const revealed = Math.min(available, budget);
        state.cursor += revealed;
        budget -= revealed;
      }
      if (state.cursor < total - 0.01) {
        paintClipUnit(state);
        if (live && total - state.cursor <= DSC_BODY_SMOOTH.tailKeep) {
          scheduleWake(state.grewAt + DSC_BODY_SMOOTH.holdMs + 1);
          return false;
        }
        return true;
      }
      state.cursor = total;
      if (finishing || !last) {
        if (state.queuedLength !== null) state.queuedLength -= total;
        state.index += 1;
        state.cursor = 0;
        state.seenTotal = -1;
        continue;
      }
      if (tail) {
        if (live) {
          paintClipUnit(state);
          scheduleWake(state.grewAt + DSC_BODY_SMOOTH.holdMs + 1);
          return false;
        }
        paintEnd(state);
        return false;
      }
      paintEnd(state);
      return false;
    }
  }

  function step(timestamp) {
    frame = 0;
    if (disposed) return;
    if (isReduced() || isHidden()) { releaseAll(); return; }
    const now = typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : performance.now();
    if (!states.size) return;
    const stepGap = lastStepAt ? now - lastStepAt : 0;
    lastStepAt = now;
    if (stepGap > DSC_BODY_HIGHLIGHT.slowFrameMs && stepGap < 1000) {
      slowFrames += 1;
      if (slowFrames >= DSC_BODY_HIGHLIGHT.slowFrameRun) {
        slowFrames = 0;
        degradeUntil = now + DSC_BODY_HIGHLIGHT.yieldMs;
      }
    } else if (stepGap < 1000) {
      slowFrames = 0;
    }
    // 保留到期点的相位，让 240 Hz 等刷新率也能按 144 Hz 的预算推进。
    if (now + 0.5 < nextFrameAt) { schedule(); return; }
    const { frameMs } = DSC_BODY_SMOOTH;
    nextFrameAt += frameMs;
    if (nextFrameAt <= now) nextFrameAt = now + frameMs;
    let needsFrame = false;
    for (const state of [...states.values()]) {
      if (!state.root.isConnected || (state.view && state.view.getAttribute('data-conversation-session') !== state.session)) {
        release(state);
        continue;
      }
      if (advance(state, now)) needsFrame = true;
    }
    if (needsFrame) schedule();
  }

  function ownMutation(record) {
    let own = false;
    for (const node of record.addedNodes) { if (!layers.has(node)) return false; own = true; }
    for (const node of record.removedNodes) { if (!layers.has(node)) return false; own = true; }
    return own;
  }

  function meaningful(record) {
    for (const node of record.addedNodes) {
      if (node.nodeType === 1 && (node.hasAttribute('data-conversation-session') || node.querySelector('[data-conversation-session]'))) return true;
    }
    for (const node of record.addedNodes) if (dscBodyNodeHasRoot(node)) return true;
    for (const node of record.removedNodes) if (dscBodyNodeHasRoot(node)) return true;
    return false;
  }

  // 样式与 class 不在观察范围，避免自己写入的变化触发新一轮揭示。
  const onRecords = records => {
    if (disposed) return;
    textIndexCache.clear();
    let elementsRemoved = false;
    let structure = false;
    let streaming = false;
    let textChanged = false;
    let themeChanged = false;
    let geometryChanged = false;
    const dirty = new Map();
    for (const record of records) {
      const target = record.target;
      const element = target.nodeType === 1 ? target : target.parentElement;
      if (element?.closest(DSC_BODY_REASONING)) continue;
      if (record.type === 'attributes') {
        if (record.attributeName === 'data-ds-dark-theme') { themeChanged ||= record.target === document.body; continue; }
        if (record.attributeName === 'hidden') {
          for (const state of states.values()) {
            if (!state.view?.contains(record.target)) continue;
            state.paintKey = null;
            if (state.clipSaved !== null) geometryChanged = true;
          }
          continue;
        }
        if (record.attributeName === 'data-conversation-session') structure = true;
        else if (states.has(record.target) || dscBodyIsRoot(record.target)) streaming = true;
        continue;
      }
      if (record.type === 'childList' && !ownMutation(record)) {
        let local = false;
        // 宿主以 textContent 替换文本节点；只有元素增删才会改变 Markdown 单元。
        // 普通 token 到达复用现有队列，避免重扫已完成的段落、列表和媒体。
        const removed = Array.from(record.removedNodes).some(node => node.nodeType === 1);
        elementsRemoved ||= removed;
        const elementsChanged = removed || Array.from(record.addedNodes).some(node => node.nodeType === 1);
        for (const state of states.values()) {
          if (state.root.isConnected && state.root.contains(record.target)) {
            state.paintKey = null;
            state.queuedLength = null;
            dirty.set(state, dirty.get(state) || elementsChanged);
            local = true;
          }
        }
        if (local) {
          // 消息内普通更新只刷新所属 root；新嵌套流仍需发现。
          for (const node of record.addedNodes) if (dscBodyNodeHasRoot(node)) structure = true;
          for (const node of record.removedNodes) if (dscBodyNodeHasRoot(node)) structure = true;
        } else if (meaningful(record)) structure = true;
      }
      if (record.type === 'characterData' && states.size > 0) {
        // 裁剪已撤掉的尾段重新增长时，先同步遮住新增字符，避免先完整绘制一帧。
        for (const state of states.values()) {
          if (!state.root.contains(target)) continue;
          state.paintKey = null;
          state.queuedLength = null;
          textChanged = true;
          if (state.clipSaved !== null) continue;
          const current = state.units[state.index];
          if (current && current.el.contains(target)) paintState(state);
        }
      }
    }
    if (sizeObserver && elementsRemoved) {
      for (const view of watchedViews.keys()) {
        if (!view.isConnected) { sizeObserver.unobserve(view); watchedViews.delete(view); }
      }
    }
    if (themeChanged) {
      for (const state of states.values()) {
        state.color = dscBodyEdgeColor(state.root);
        state.paintKey = null;
        state.queuedLength = null;
        state.fadeAll = state.color === null;
        if (state.layer && state.color) state.layer.style.backgroundColor = state.color;
      }
    }
    if (structure) syncStates(true);
    else {
      if (streaming) syncStates(false);
      for (const [state, elementsChanged] of dirty) {
        if (states.get(state.root) !== state) continue;
        const container = state.root.firstElementChild;
        if (container && container !== state.container) adoptContainer(state, container);
        if (elementsChanged) refreshUnits(state, false);
        // 普通文字增量沿用当前裁剪与柔边，留到下一次动画推进一起重新定位。
        if (elementsChanged || state.clipSaved === null) paintState(state);
      }
    }
    if (!structure && !streaming && !dirty.size && !textChanged && !themeChanged && !geometryChanged) return;
    schedule();
  };

  const suspend = () => {
    releaseAll();
    unschedule();
    cancelViewBaseline?.();
    cancelViewBaseline = null;
    lastStepAt = 0;
    slowFrames = 0;
    degradeUntil = 0;
    cancelWake();
  };
  const resume = () => {
    syncStates(false, true);
    schedule();
  };

  const offBus = ownBus.subscribe({
    types: ['childList', 'characterData', 'attributes'],
    attributes: ['data-streaming', 'data-conversation-session', 'data-ds-dark-theme', 'hidden'],
    onRecords,
    onSuspend: suspend,
    onResume: resume
  });
  const onReduce = () => {
    if (isReduced()) {
      releaseAll();
      unschedule();
      lastStepAt = 0;
      slowFrames = 0;
      degradeUntil = 0;
      cancelWake();
      return;
    }
    syncStates(false, true);
    schedule();
  };
  const onGeometry = () => {
    for (const state of states.values()) {
      state.paintKey = null;
    }
    if (states.size) schedule();
  };
  if (reduce && reduce.addEventListener) reduce.addEventListener('change', onReduce);
  window.addEventListener('resize', onGeometry);
  syncStates(false, true);
  schedule();

  return () => {
    disposed = true;
    unschedule();
    cancelViewBaseline?.();
    cancelViewBaseline = null;
    cancelWake();
    offBus();
    if (!bus) ownBus.dispose();
    if (sizeObserver) sizeObserver.disconnect();
    watchedViews.clear();
    if (reduce && reduce.removeEventListener) reduce.removeEventListener('change', onReduce);
    window.removeEventListener('resize', onGeometry);
    releaseAll();
  };
}

function mountBodyHighlightReveal(bus, scheduler = null) {
  if (typeof MutationObserver !== 'function' || typeof requestAnimationFrame !== 'function'
      || !dscBodyHighlightSupported()) return null;
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return null;
  const config = DSC_BODY_HIGHLIGHT;
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const style = document.createElement('style');
  style.dataset.dscRevealHighlight = '';
  style.textContent = dscBodyHighlightCss();
  document.head.appendChild(style);
  const highlights = dscBodyCreateHighlightRegistry();
  const colors = dscBodyCreateRevealColors();
  const roots = new Map();
  const seenRoots = new WeakSet();
  const seenViews = new WeakMap();
  const knownViews = new WeakMap();
  const fadedBlocks = new Set();
  const blockTimers = new Map();
  let frame = 0;
  let cancelFrame = null;
  let cancelViewBaseline = null;
  let lastPaintAt = 0;
  let slowFrames = 0;
  let yieldUntil = 0;
  let disposed = false;

  const isReduced = () => !!(reduce && reduce.matches);
  const isHidden = () => document.visibilityState === 'hidden';
  const hasRuns = () => {
    for (const state of roots.values()) if (state.runs.length > 0) return true;
    return false;
  };

  function clearBlockFade(element) {
    const timer = blockTimers.get(element);
    if (timer !== undefined) clearTimeout(timer);
    blockTimers.delete(element);
    fadedBlocks.delete(element);
    element.classList.remove('dsc-body-smooth-fade');
    element.removeAttribute(DSC_BODY_REVEAL_BLOCK_ATTR);
  }

  function markBlockFade(element) {
    if (isReduced() || blockTimers.has(element)) return;
    element.classList.add('dsc-body-smooth-fade');
    element.setAttribute(DSC_BODY_REVEAL_BLOCK_ATTR, '');
    fadedBlocks.add(element);
    const timer = setTimeout(() => {
      blockTimers.delete(element);
      fadedBlocks.delete(element);
      element.classList.remove('dsc-body-smooth-fade');
      element.removeAttribute(DSC_BODY_REVEAL_BLOCK_ATTR);
    }, config.blockFadeMs);
    blockTimers.set(element, timer);
  }

  function dropRoot(root) {
    const state = roots.get(root);
    if (!state) return;
    state.runs.length = 0;
    for (const element of state.blocks) {
      if (fadedBlocks.has(element)) clearBlockFade(element);
    }
    roots.delete(root);
  }

  function clearRuns() {
    for (const state of roots.values()) state.runs.length = 0;
    highlights.clear();
    colors.remove();
    lastPaintAt = 0;
    slowFrames = 0;
  }

  function afterRunChange() {
    if (hasRuns()) schedule();
    else clearRuns();
  }

  function scanText(state, animate) {
    if (!state.container?.isConnected) { dropRoot(state.root); return; }
    const next = dscBodyHighlightState(state.container);
    const previous = state.snapshot;
    const animateBlocks = animate && !isReduced();
    if (animateBlocks) {
      for (const element of next.blocks) if (!state.blocks.has(element)) markBlockFade(element);
    }
    state.blocks = next.blocks;
    if (!previous) {
      state.snapshot = next.snapshot;
      return;
    }
    if (previous.text === next.snapshot.text) {
      state.snapshot = next.snapshot;
      return;
    }
    const prefix = dscBodyCommonPrefix(previous.text, next.snapshot.text);
    const rewrite = prefix < Math.min(previous.text.length, next.snapshot.text.length);
    if (rewrite) state.runs.length = 0;
    else state.runs = state.runs.filter(run => run.start + run.length <= next.snapshot.text.length);
    state.snapshot = next.snapshot;
    const added = next.snapshot.text.length - prefix;
    const pureAppend = prefix === previous.text.length && added > 0;
    if (animate && !isReduced() && pureAppend && added <= config.burstLimit
        && state.runs.length < config.maxActiveRuns && performance.now() >= yieldUntil) {
      state.runs.push({ start: prefix, length: added, bornAt: performance.now() });
    }
    afterRunChange();
  }

  function addRoot(root, baseline) {
    const container = root.firstElementChild;
    if (!container) return null;
    const next = dscBodyHighlightState(container);
    const state = { root, container, snapshot: next.snapshot, runs: [], blocks: new Set(next.blocks) };
    roots.set(root, state);
    const known = baseline || seenRoots.has(root);
    seenRoots.add(root);
    if (!known && next.snapshot.text.length > 0 && next.snapshot.text.length <= config.firstSightLimit
        && !isReduced() && performance.now() >= yieldUntil) {
      state.runs.push({ start: 0, length: next.snapshot.text.length, bornAt: performance.now() });
      schedule();
    }
    return state;
  }

  function scheduleViewBaseline() {
    if (disposed || cancelViewBaseline) return;
    const views = [...document.querySelectorAll('[data-conversation-session]')];
    if (!views.length) return;
    const measured = [];
    let cancel = null;
    const task = {
      read() {
        measured.length = 0;
        for (const view of views) {
          if (!view.isConnected) continue;
          measured.push([view, !!view.getClientRects().length, view.getAttribute('data-conversation-session')]);
        }
      },
      write() {
        if (cancelViewBaseline === cancel) cancelViewBaseline = null;
        for (const [view, visible, session] of measured) {
          knownViews.set(view, session);
          if (visible) seenViews.set(view, session);
        }
      }
    };
    cancel = scheduler ? scheduler.request(task) : (() => {
      const id = requestAnimationFrame(() => { task.read(); task.write(); });
      return () => cancelAnimationFrame(id);
    })();
    cancelViewBaseline = cancel;
  }

  function syncRoots(structural, baseline) {
    if (disposed) return;
    const live = new Set();
    for (const root of document.querySelectorAll('[data-streaming]')) {
      if (!dscBodyIsRoot(root)) continue;
      const view = root.closest('[data-conversation-session]');
      if (!view || !view.getClientRects().length) continue;
      const session = view.getAttribute('data-conversation-session');
      const entering = knownViews.has(view) ? knownViews.get(view) !== session : seenViews.get(view) !== session;
      live.add(root);
      const container = root.firstElementChild;
      let state = roots.get(root);
      if (!state || state.container !== container) {
        if (state) dropRoot(root);
        state = addRoot(root, baseline || entering);
        if (!state) continue;
        continue;
      }
      if (!structural) continue;
      if (baseline || entering) {
        const next = dscBodyHighlightState(container);
        state.runs.length = 0;
        state.snapshot = next.snapshot;
        state.blocks = new Set(next.blocks);
      } else {
        scanText(state, !isReduced());
      }
    }
    for (const root of [...roots.keys()]) {
      if (!live.has(root) || !root.isConnected) dropRoot(root);
    }
    const hasStreamingRoots = typeof document.querySelector === 'function' && !!document.querySelector('[data-streaming]');
    if (hasStreamingRoots || roots.size > 0) {
      for (const view of document.querySelectorAll('[data-conversation-session]')) {
        const session = view.getAttribute('data-conversation-session');
        knownViews.set(view, session);
        if (view.getClientRects().length) seenViews.set(view, session);
      }
    } else {
      for (const view of document.querySelectorAll('[data-conversation-session]')) {
        knownViews.set(view, view.getAttribute('data-conversation-session'));
      }
      scheduleViewBaseline();
    }
    afterRunChange();
  }

  function paint(timestamp) {
    frame = 0;
    if (disposed) return;
    if (isHidden() || isReduced()) { clearRuns(); return; }
    const now = typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : performance.now();
    const gap = lastPaintAt ? now - lastPaintAt : 0;
    lastPaintAt = now;
    if (gap > config.slowFrameMs && gap < 1000) {
      slowFrames += 1;
      if (slowFrames >= config.slowFrameRun) {
        slowFrames = 0;
        yieldUntil = now + config.yieldMs;
        clearRuns();
        return;
      }
    } else if (gap < 1000) {
      slowFrames = 0;
    }
    const buckets = Array.from({ length: config.steps }, () => []);
    const colorElements = new Set();
    let remaining = false;
    for (const state of roots.values()) {
      if (state.runs.length === 0) continue;
      const textLength = state.snapshot.text.length;
      let kept = 0;
      for (const run of state.runs) {
        const end = run.start + run.length;
        if (end > textLength) continue;
        const age = now - run.bornAt;
        if (age >= config.fadeMs) continue;
        state.runs[kept] = run;
        kept += 1;
        remaining = true;
        const step = age <= 0 ? 0 : Math.min(config.steps - 1, Math.floor((age / config.fadeMs) * config.steps));
        const range = dscBodySnapshotRange(state.snapshot, run.start, end);
        if (range) buckets[step].push(range);
        dscBodyRangeElements(state.snapshot, run.start, end, colorElements);
      }
      state.runs.length = kept;
    }
    colors.publish(colorElements);
    for (let step = 0; step < config.steps; step += 1) highlights.setStep(step, buckets[step]);
    if (remaining) schedule();
    else clearRuns();
  }

  function unschedule() {
    cancelFrame?.();
    cancelFrame = null;
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
  }
  function schedule() {
    if (cancelFrame || disposed || isHidden() || isReduced() || !hasRuns()) return;
    if (scheduler) {
      cancelFrame = scheduler.request({
        write: now => {
          cancelFrame = null;
          paint(now);
        }
      });
    } else {
      frame = requestAnimationFrame(now => {
        frame = 0;
        cancelFrame = null;
        paint(now);
      });
      cancelFrame = () => { cancelAnimationFrame(frame); frame = 0; };
    }
  }

  function onRecords(records) {
    if (disposed) return;
    let structural = false;
    let baselineStructure = false;
    let themeChanged = false;
    const touched = new Set();
    for (const record of records) {
      const target = record.target;
      if (record.type === 'attributes') {
        if (record.attributeName === 'data-ds-dark-theme') { themeChanged = true; continue; }
        if (record.attributeName === 'data-conversation-session' || record.attributeName === 'hidden') {
          structural = true;
          baselineStructure = true;
          continue;
        }
        if (record.attributeName === 'data-streaming') { structural = true; continue; }
      }
      if (record.type === 'childList') {
        for (const node of record.addedNodes) {
          if (node.nodeType === 1 && (node.matches?.('[data-streaming]') || node.querySelector?.('[data-streaming]'))) {
            structural = true;
            break;
          }
        }
        for (const node of record.removedNodes) {
          if (node.nodeType !== 1) continue;
          for (const root of roots.keys()) {
            if (root === node || node.contains?.(root)) { structural = true; break; }
          }
          if (structural) break;
        }
      }
      if (roots.has(target)) structural = true;
      const element = target.nodeType === 1 ? target : target.parentElement;
      const streamRoot = element?.closest?.('[data-streaming]');
      const state = streamRoot ? roots.get(streamRoot) : undefined;
      if (state && state.container?.contains(target)) touched.add(streamRoot);
    }
    if (structural) syncRoots(true, baselineStructure || isReduced());
    else {
      for (const root of touched) {
        const state = roots.get(root);
        if (state) scanText(state, !isReduced());
      }
    }
    if (themeChanged) schedule();
  }

  const onSuspend = () => {
    unschedule();
    clearRuns();
  };
  const onResume = () => {
    syncRoots(true, true);
  };
  const onReduce = () => {
    if (isReduced()) {
      unschedule();
      clearRuns();
    } else {
      syncRoots(true, true);
    }
  };

  const offBus = ownBus.subscribe({
    types: ['childList', 'characterData', 'attributes'],
    attributes: ['data-streaming', 'data-conversation-session', 'data-ds-dark-theme', 'hidden'],
    onRecords,
    onSuspend,
    onResume
  });
  if (reduce?.addEventListener) reduce.addEventListener('change', onReduce);
  syncRoots(true, true);

  return () => {
    disposed = true;
    unschedule();
    cancelViewBaseline?.();
    cancelViewBaseline = null;
    offBus();
    if (!bus) ownBus.dispose();
    if (reduce?.removeEventListener) reduce.removeEventListener('change', onReduce);
    for (const element of [...fadedBlocks]) clearBlockFade(element);
    for (const timer of blockTimers.values()) clearTimeout(timer);
    blockTimers.clear();
    for (const root of [...roots.keys()]) dropRoot(root);
    highlights.remove();
    colors.remove();
    style.remove();
  };
}

function mountStreamingRevealController(bus, source, scheduler = null) {
  const body = document.body;
  const previousMode = typeof body?.getAttribute === 'function'
    ? body.getAttribute(DSC_BODY_REVEAL_MODE_ATTR)
    : null;
  let activeMode = null;
  let stopEngine = null;
  let disposed = false;

  const apply = () => {
    if (disposed) return;
    let next = source?.getSnapshot?.() === 'highlight' ? 'highlight' : 'smooth';
    if (next === activeMode) return;
    if (stopEngine) {
      try { stopEngine(); } catch (error) { console.error('codex-style: reveal engine dispose failed', error); }
      stopEngine = null;
    }
    activeMode = null;
    if (next === 'highlight') {
      const stop = typeof mountBodyHighlightReveal === 'function'
        ? mountBodyHighlightReveal(bus, scheduler)
        : null;
      if (typeof stop === 'function') {
        stopEngine = stop;
        activeMode = 'highlight';
      } else {
        next = 'smooth';
      }
    }
    if (next === 'smooth') {
      const stop = typeof mountBodySmoothing === 'function'
        ? mountBodySmoothing(bus, scheduler)
        : null;
      if (typeof stop === 'function') {
        stopEngine = stop;
        activeMode = 'smooth';
      }
    }
    if (body) {
      if (activeMode) body.setAttribute(DSC_BODY_REVEAL_MODE_ATTR, activeMode);
      else if (typeof body.removeAttribute === 'function') body.removeAttribute(DSC_BODY_REVEAL_MODE_ATTR);
    }
  };

  const off = typeof source?.subscribe === 'function' ? source.subscribe(apply) : () => {};
  apply();
  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      off?.();
      if (stopEngine) {
        try { stopEngine(); } catch (error) { console.error('codex-style: reveal engine dispose failed', error); }
        stopEngine = null;
      }
      activeMode = null;
      if (body) {
        if (previousMode === null) {
          if (typeof body.removeAttribute === 'function') body.removeAttribute(DSC_BODY_REVEAL_MODE_ATTR);
        } else {
          body.setAttribute(DSC_BODY_REVEAL_MODE_ATTR, previousMode);
        }
      }
    }
  };
}

const DSC_BODY_TOOL_FLOW = '[data-chat-flow]:not([data-step-process-content])';
const DSC_BODY_TOOL_ACTIVITY = '[data-process-activity]:not([data-process-activity="thinking"])';
const DSC_BODY_TOOL_ROW = ':is([data-tool], [data-sample="bash"])';
const DSC_BODY_TOOL_LABEL = `[data-tool] [data-disclosure-row] > [data-shimmer], [data-sample="bash"] [data-disclosure-row] > [data-shimmer], [data-sample="bash"] > [data-shimmer], ${DSC_BODY_TOOL_ACTIVITY} > [data-shimmer]`;
const DSC_BODY_TOOL_INTRO = 'data-dsc-body-tool-intro';
const DSC_BODY_TOOL_EXCLUDED = '[data-chat-flow-kind="assistant-step"], [data-streaming], [data-shimmer] > span';

function dscBodyGroupCall(ctx, session, groupKey) {
  const binding = session && ctx?.get?.('sessions')?.binding(session);
  const conversation = binding && ctx.get('uiConversation')?.binding(binding);
  const group = conversation?.snapshot.getSnapshot()?.views.grouped('chat')?.groupSource(groupKey)?.getSnapshot();
  const summary = group?.data.summary;
  if (!summary?.running || group.data.closed) return;
  const nodes = conversation.target('chat').getSnapshot()?.nodes;
  if (!nodes) return;
  let latest;
  const visit = tool => {
    if (!('kind' in tool) && (!latest || tool.time >= latest.time)) latest = tool;
    for (const child of tool.subCalls) visit(child);
  };
  // 组头展示的是宿主工具树里时间最近的活跃调用，DOM 标题自身没有调用 ID。
  for (const member of group.members) {
    const node = nodes.get(member.key);
    if (node?.kind === 'tool-call') visit(node.data.root);
  }
  if (!latest) return;
  const t = ctx.get('locale')?.bind('chat');
  const title = t?.(`message.stepProcess.${summary.preparing ? 'prepare.' : ''}${summary.running}`);
  const detail = summary.runningDetail;
  return { key: `call:${latest.callId}`, activity: summary.running,
    title, fullTitle: title && detail ? title + t('message.turnProcess.separator') + detail : title };
}

// 宿主把运行中思考组的标题和实时摘要渲染在同一个文本节点里。这里只把摘要
// 拆到插件属性上，交给样式显示“正在思考 + 摘要”；原文本保留给无障碍回退。
// data-shimmer 只存在于运行中的 TextShimmer，完成后的组不会命中。
function mountBodyThinkingHeader(ctx, bus) {
  if (typeof MutationObserver !== 'function') return () => {};
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const decorated = new Set();
  const priorLabel = new WeakMap();
  const separator = () => ctx.get('locale')?.bind('chat')?.('message.turnProcess.separator') || ' · ';
  const decorate = header => {
    if (!header.isConnected || !dscBodyIsThinkingHeader(header)) return;
    const text = header.querySelector(DSC_BODY_THINKING_TEXT);
    if (!text) { header.removeAttribute(DSC_BODY_THINKING_DECORATED); return; }
    if (!decorated.has(header)) {
      decorated.add(header);
      priorLabel.set(header, header.getAttribute('aria-label'));
    }
    const raw = text.textContent ?? '';
    const mark = separator();
    const at = raw.indexOf(mark);
    const detail = at === -1 ? '' : raw.slice(at + mark.length);
    const attribute = detail === '' ? '' : ' ' + detail;
    const label = detail === '' ? DSC_BODY_THINKING_LABEL : DSC_BODY_THINKING_LABEL + ' ' + detail;
    if (text.getAttribute(DSC_BODY_THINKING_DETAIL) !== attribute) text.setAttribute(DSC_BODY_THINKING_DETAIL, attribute);
    if (header.getAttribute('aria-label') !== label) header.setAttribute('aria-label', label);
    if (typeof header.setAttribute === 'function' && !(header.hasAttribute?.(DSC_BODY_THINKING_DECORATED) ?? false)) {
      header.setAttribute(DSC_BODY_THINKING_DECORATED, '');
    }
  };
  const forget = header => {
    header.removeAttribute?.(DSC_BODY_THINKING_DECORATED);
    if (!decorated.delete(header)) return;
    header.querySelector(`[${DSC_BODY_THINKING_DETAIL}]`)?.removeAttribute(DSC_BODY_THINKING_DETAIL);
    const previous = priorLabel.get(header);
    if (previous === null) header.removeAttribute('aria-label');
    else header.setAttribute('aria-label', previous);
    priorLabel.delete(header);
  };
  const hostOf = node => {
    const element = node instanceof Element ? node : node?.parentElement;
    return element?.closest?.(DSC_BODY_THINKING_HOST) ?? null;
  };
  const scan = root => {
    for (const header of root.querySelectorAll?.(DSC_BODY_THINKING_HOST) ?? []) decorate(header);
  };
  scan(document);
  const onResume = () => {
    for (const header of [...decorated]) {
      if (!header.isConnected || !dscBodyIsThinkingHeader(header)) forget(header);
    }
    scan(document);
  };
  const offBus = ownBus.subscribe({
    types: ['childList', 'characterData', 'attributes'],
    attributes: ['data-process-activity', 'data-shimmer'],
    onRecords: records => {
      const candidates = new Set();
      let elementRemoved = false;
      for (const record of records) {
        if (record.type === 'childList' && !elementRemoved) {
          for (const node of record.removedNodes ?? []) {
            if (node instanceof Element) { elementRemoved = true; break; }
          }
        }
        const header = hostOf(record.target);
        if (header) candidates.add(header);
        for (const node of record.addedNodes ?? []) {
          if (!(node instanceof Element)) continue;
          const owner = node.closest?.(DSC_BODY_THINKING_HOST);
          if (owner) candidates.add(owner);
          for (const inner of node.querySelectorAll?.(DSC_BODY_THINKING_HOST) ?? []) candidates.add(inner);
        }
      }
      for (const header of candidates) {
        if (header.isConnected && dscBodyIsThinkingHeader(header)) decorate(header);
        else forget(header);
      }
      if (elementRemoved) {
        for (const header of decorated) {
          if (!header.isConnected) forget(header);
        }
      }
    },
    onResume
  });
  return () => {
    offBus();
    if (!bus) ownBus.dispose();
    for (const header of [...decorated]) forget(header);
  };
}

function mountBodyToolEntrance(ctx, bus) {
  if (typeof MutationObserver !== 'function') return () => {};
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const flows = new WeakMap();
  const decorated = new Map();
  const pending = new Map();
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');

  function clear(label) {
    label.removeAttribute(DSC_BODY_TOOL_INTRO);
    decorated.delete(label);
  }

  function clearAll() {
    for (const label of decorated.keys()) clear(label);
    for (const group of pending.keys()) unwatch(group);
  }

  function onAnimation(event) {
    const label = event.target;
    if (event.animationName !== 'dsc-body-tool-entrance' || !decorated.has(label) ||
      label.getAttribute(DSC_BODY_TOOL_INTRO) !== 'entering') return;
    // 复用的组头可能在上一个动画结束事件派发前已开始播放下一次。
    if (label.getAnimations().some(animation => animation.animationName === event.animationName && animation.playState === 'running')) return;
    if (event.type === 'animationend' && label.matches(DSC_BODY_TOOL_LABEL)) label.setAttribute(DSC_BODY_TOOL_INTRO, 'shown');
    else clear(label);
  }

  function play(label, key) {
    if (reduce?.matches || document.visibilityState === 'hidden') return;
    if (label.getAttribute(DSC_BODY_TOOL_INTRO) === 'entering') {
      for (const animation of label.getAnimations({ subtree: true })) {
        if (animation.animationName !== 'dsc-body-tool-entrance') continue;
        animation.currentTime = 0;
        animation.play();
      }
    }
    decorated.set(label, key);
    label.setAttribute(DSC_BODY_TOOL_INTRO, 'entering');
  }

  function hidden(label) {
    return label.closest('[hidden], [aria-hidden="true"], [inert]') || !label.getClientRects().length;
  }

  function registerRow(label, seen, baseline) {
    const row = label.closest(DSC_BODY_TOOL_ROW);
    const seat = row?.closest('[data-chat-call-id], [data-chat-node-key]');
    if (!seat || !row.matches('[data-state="preparing"], [data-state="running"]')) return;
    const key = seat.hasAttribute('data-chat-call-id') ? `call:${seat.dataset.chatCallId}` : `node:${seat.dataset.chatNodeKey}`;
    if (seen.has(key) || (!baseline && hidden(label))) return;
    seen.add(key);
    if (!baseline) play(label, key);
  }

  function unwatch(group) {
    pending.get(group)?.disconnect();
    pending.delete(group);
  }

  function registerGroup(group, state, baseline = false) {
    const titleRow = group.querySelector(':scope > :first-child > [data-process-activity]');
    const label = titleRow?.querySelector(':scope > [data-shimmer]');
    if (!label || (!baseline && (titleRow.getAttribute('aria-expanded') === 'true' || hidden(label)))) {
      unwatch(group);
      return;
    }
    const call = dscBodyGroupCall(ctx, state.session, group.dataset.chatGroupKey);
    if (!call) {
      unwatch(group);
      return;
    }
    if (decorated.get(label) === call.key || (state.seen.has(call.key) && !decorated.has(label))) {
      unwatch(group);
      return;
    }
    // rc.5 会暂留旧标题。只在这段等待期观察组头文字，普通流式内容无需额外观察。
    const primary = label.firstElementChild?.textContent;
    if (!baseline && (titleRow.dataset.processActivity !== call.activity || (call.title &&
      primary !== call.title && primary !== call.fullTitle))) {
      if (!pending.has(group)) {
        const watcher = new MutationObserver(() => registerGroup(group, state));
        watcher.observe(titleRow, { subtree: true, childList: true, characterData: true });
        pending.set(group, watcher);
      }
      return;
    }
    unwatch(group);
    if (state.seen.has(call.key)) {
      clear(label);
      return;
    }
    state.seen.add(call.key);
    if (!baseline) play(label, call.key);
  }

  function getFlow(flow) {
    const session = flow.closest('[data-conversation-session]')?.getAttribute('data-conversation-session');
    const previous = flows.get(flow);
    if (previous && previous.session === session) return previous;
    if (previous) {
      for (const label of decorated.keys()) if (label.closest(DSC_BODY_TOOL_FLOW) === flow) clear(label);
      for (const group of pending.keys()) if (group.closest(DSC_BODY_TOOL_FLOW) === flow) unwatch(group);
    }
    const state = { session, seen: new Set() };
    flows.set(flow, state);
    for (const label of flow.querySelectorAll(DSC_BODY_TOOL_LABEL)) registerRow(label, state.seen, true);
    for (const group of flow.querySelectorAll('[data-chat-group-key]')) registerGroup(group, state, true);
    return state;
  }

  for (const flow of document.querySelectorAll(DSC_BODY_TOOL_FLOW)) getFlow(flow);
  const offBus = ownBus.subscribe({
    types: ['childList', 'attributes'],
    attributes: ['data-process-activity', 'data-shimmer', 'data-state', 'aria-expanded', 'data-conversation-session'],
    onRecords: records => {
      const candidates = new Set();
      const groups = new Set();
      let checkDecorated = false;
      for (const record of records) {
        checkDecorated ||= record.removedNodes.length > 0 || record.type === 'attributes';
        if (record.type === 'attributes') {
          if (record.attributeName === 'data-conversation-session') {
            if (record.target.matches(DSC_BODY_TOOL_FLOW)) getFlow(record.target);
            for (const flow of record.target.querySelectorAll(DSC_BODY_TOOL_FLOW)) getFlow(flow);
            continue;
          }
          const group = record.target.closest('[data-chat-group-key]');
          if (group && (record.target.matches('[data-process-activity], [data-shimmer]') || record.target.matches(DSC_BODY_TOOL_ROW))) groups.add(group);
          const label = record.attributeName === 'data-shimmer' ? record.target
            : record.attributeName === 'data-state' && record.target.matches(DSC_BODY_TOOL_ROW) ? record.target.querySelector(DSC_BODY_TOOL_LABEL) : null;
          if (label?.matches(DSC_BODY_TOOL_LABEL)) candidates.add(label);
          continue;
        }
        if (!record.addedNodes.length || record.target.closest?.(DSC_BODY_TOOL_EXCLUDED)) continue;
        const parentFlow = record.target.closest?.(DSC_BODY_TOOL_FLOW);
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches(DSC_BODY_TOOL_FLOW)) { getFlow(node); continue; }
          if (!parentFlow) {
            for (const flow of node.querySelectorAll(DSC_BODY_TOOL_FLOW)) getFlow(flow);
            continue;
          }
          if (node.matches('[data-chat-call-id]') || node.querySelector('[data-chat-call-id]')) {
            const group = node.closest('[data-chat-group-key]');
            if (group) groups.add(group);
          }
          if (node.matches(DSC_BODY_TOOL_LABEL)) candidates.add(node);
          else if (node.matches('[aria-hidden="true"]') && node.parentElement?.matches(DSC_BODY_TOOL_LABEL)) {
            // TextShimmer 原地切换到运行态时只挂入无障碍隐藏的高光副本。
            candidates.add(node.parentElement);
          } else {
            for (const label of node.querySelectorAll(DSC_BODY_TOOL_LABEL)) candidates.add(label);
          }
        }
      }
      if (checkDecorated) {
        for (const label of decorated.keys()) if (!label.isConnected || !label.matches(DSC_BODY_TOOL_LABEL)) clear(label);
        for (const group of pending.keys()) if (!group.isConnected) unwatch(group);
      }
      for (const label of candidates) {
        const flow = label.closest(DSC_BODY_TOOL_FLOW);
        if (!flow?.isConnected) continue;
        const group = label.closest('[data-chat-group-key]');
        if (group) groups.add(group);
        registerRow(label, getFlow(flow).seen, false);
      }
      for (const group of groups) {
        const flow = group.closest(DSC_BODY_TOOL_FLOW);
        if (flow?.isConnected) registerGroup(group, getFlow(flow));
      }
    },
    onSuspend: clearAll,
    onResume: clearAll
  });
  for (const name of ['animationend', 'animationcancel']) document.addEventListener(name, onAnimation);
  reduce?.addEventListener('change', clearAll);

  return () => {
    offBus();
    if (!bus) ownBus.dispose();
    clearAll();
    reduce?.removeEventListener('change', clearAll);
    for (const name of ['animationend', 'animationcancel']) document.removeEventListener(name, onAnimation);
  };
}

const DSC_BODY_MESSAGE_FOLD = 'data-dsc-body-message-fold';
const DSC_BODY_MESSAGE_FOLD_TOGGLE = 'dsc-body-message-fold-toggle';
const DSC_BODY_MESSAGE_ROW = '[data-chat-flow-kind="user"], [data-submission-echo]';
const DSC_BODY_MESSAGE_BUBBLE = '[data-message-bubble]';
const DSC_BODY_MESSAGE_FOLD_FALLBACK = { cap: 320, fade: 40 };
const DSC_BODY_MESSAGE_FOLD_TEXT = { more: '展开全文', less: '收起' };

// 长用户消息折叠：宿主拥有行、气泡和消息动作，插件只写自己的折叠标记并在气泡后放一个按钮。
// 结构变化按行定向处理，气泡尺寸和行宽由 ResizeObserver 复核，避免助手流式增长触发全量扫描。
function mountBodyMessageFold(bus) {
  if (typeof MutationObserver !== 'function' || typeof ResizeObserver !== 'function' ||
    typeof requestAnimationFrame !== 'function') return () => {};
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const choices = new WeakMap();
  const decided = new WeakMap();
  const under = new WeakMap();
  const owners = new WeakMap();
  const rowBubbles = new WeakMap();
  const watchedBubbles = new Set();
  const rowWidths = new Map();
  const touched = new Set();
  let frame = 0;
  let sweep = true;
  let disposed = false;

  const messageRowOf = node => {
    const element = node instanceof Element ? node : node?.parentElement;
    if (!element) return null;
    return element.matches(DSC_BODY_MESSAGE_ROW) ? element : element.closest(DSC_BODY_MESSAGE_ROW);
  };

  function schedule() {
    if (disposed || frame) return;
    frame = requestAnimationFrame(run);
  }

  function dropToggle(bubble) {
    const toggle = under.get(bubble);
    if (!toggle) return;
    under.delete(bubble);
    owners.delete(toggle);
    toggle.remove();
  }

  function release(bubble) {
    watchedBubbles.delete(bubble);
    touched.delete(bubble);
    sizes.unobserve(bubble);
    decided.delete(bubble);
    bubble.removeAttribute(DSC_BODY_MESSAGE_FOLD);
    dropToggle(bubble);
  }

  function watchBubble(bubble) {
    if (watchedBubbles.has(bubble)) return;
    watchedBubbles.add(bubble);
    sizes.observe(bubble);
  }

  function watchRow(row) {
    if (rowWidths.has(row)) return;
    rowWidths.set(row, undefined);
    sizes.observe(row);
  }

  function unwatchRow(row) {
    sizes.unobserve(row);
    rowWidths.delete(row);
    const bubble = rowBubbles.get(row);
    rowBubbles.delete(row);
    if (bubble) release(bubble);
  }

  function bubbleOf(row) {
    const held = rowBubbles.get(row);
    if (held?.isConnected && held.closest(DSC_BODY_MESSAGE_ROW) === row) return held;
    if (held) release(held);
    const bubble = row.querySelector(DSC_BODY_MESSAGE_BUBBLE);
    if (!bubble) return null;
    rowBubbles.set(row, bubble);
    watchRow(row);
    watchBubble(bubble);
    return bubble;
  }

  function decide(bubble) {
    const known = decided.get(bubble);
    if (known !== undefined) return known;
    watchBubble(bubble);
    const style = getComputedStyle(bubble);
    const cap = Number.parseFloat(style.getPropertyValue('--dsc-body-message-fold-cap')) ||
      DSC_BODY_MESSAGE_FOLD_FALLBACK.cap;
    const fade = Number.parseFloat(style.getPropertyValue('--dsc-body-message-fold-fade')) ||
      DSC_BODY_MESSAGE_FOLD_FALLBACK.fade;
    const tall = bubble.scrollHeight >= cap + fade;
    decided.set(bubble, tall);
    return tall;
  }

  function buildToggle(bubble) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = DSC_BODY_MESSAGE_FOLD_TOGGLE;
    owners.set(toggle, bubble);
    under.set(bubble, toggle);
    bubble.after(toggle);
    return toggle;
  }

  function writeToggle(toggle, text) {
    if (toggle.textContent !== text) toggle.textContent = text;
    if (toggle.getAttribute('aria-label') !== text) toggle.setAttribute('aria-label', text);
  }

  function apply(bubble, tall = decided.get(bubble) === true) {
    const collapsed = tall && choices.get(bubble) !== 'expanded';
    if (collapsed) {
      if (bubble.getAttribute(DSC_BODY_MESSAGE_FOLD) !== 'collapsed') {
        bubble.setAttribute(DSC_BODY_MESSAGE_FOLD, 'collapsed');
      }
    } else {
      bubble.removeAttribute(DSC_BODY_MESSAGE_FOLD);
    }
    if (!tall) {
      dropToggle(bubble);
      return;
    }
    let toggle = under.get(bubble);
    if (!toggle?.isConnected) {
      if (toggle) {
        owners.delete(toggle);
        under.delete(bubble);
      }
      toggle = buildToggle(bubble);
    }
    writeToggle(toggle, collapsed ? DSC_BODY_MESSAGE_FOLD_TEXT.more : DSC_BODY_MESSAGE_FOLD_TEXT.less);
  }

  function settleRow(row) {
    if (!row.isConnected) return;
    const bubble = bubbleOf(row);
    if (!bubble) return;
    watchRow(row);
    apply(bubble, decide(bubble));
  }

  function scanAll() {
    const liveRows = new Set(document.querySelectorAll(DSC_BODY_MESSAGE_ROW));
    for (const row of liveRows) settleRow(row);
    for (const row of [...rowWidths.keys()]) if (!liveRows.has(row)) unwatchRow(row);
    for (const bubble of [...watchedBubbles]) if (!bubble.isConnected) release(bubble);
  }

  function run() {
    frame = 0;
    if (disposed) return;
    if (sweep) {
      sweep = false;
      scanAll();
    } else {
      for (const bubble of touched) {
        if (bubble.isConnected) apply(bubble, decide(bubble));
      }
    }
    touched.clear();
  }

  function markRow(row) {
    const bubble = bubbleOf(row);
    if (!bubble) return;
    decided.delete(bubble);
    touched.add(bubble);
    schedule();
  }

  const sizes = new ResizeObserver(entries => {
    if (disposed) return;
    let dirty = false;
    for (const entry of entries) {
      const target = entry.target;
      if (rowWidths.has(target)) {
        const width = entry.contentRect.width;
        const previous = rowWidths.get(target);
        rowWidths.set(target, width);
        if (previous !== undefined && width !== previous) {
          const bubble = bubbleOf(target);
          if (bubble) {
            decided.delete(bubble);
            touched.add(bubble);
            dirty = true;
          }
        }
        continue;
      }
      if (!watchedBubbles.has(target)) continue;
      decided.delete(target);
      if (target.isConnected) {
        touched.add(target);
        dirty = true;
      }
    }
    if (dirty) schedule();
  });

  const offBus = ownBus.subscribe({
    types: ['childList', 'attributes'],
    attributes: ['data-chat-flow-kind', 'data-submission-echo', 'data-message-bubble'],
    onRecords: records => {
      if (disposed) return;
      let structural = false;
      for (const record of records) {
        const row = messageRowOf(record.target);
        if (row) {
          if (bubbleOf(row)) markRow(row);
          else structural = true;
          continue;
        }
        if (record.type === 'attributes') {
          structural = true;
          continue;
        }
        if (record.type !== 'childList') continue;
        for (const node of [...record.addedNodes, ...record.removedNodes]) {
          if (!(node instanceof Element)) continue;
          if (node.matches(DSC_BODY_MESSAGE_ROW) || node.querySelector(DSC_BODY_MESSAGE_ROW)) {
            structural = true;
            break;
          }
        }
      }
      if (structural) sweep = true;
      if (structural || touched.size) schedule();
    },
    onResume: () => { sweep = true; schedule(); }
  });

  function onPress(event) {
    if (!(event.target instanceof Element)) return;
    const toggle = event.target.closest('.' + DSC_BODY_MESSAGE_FOLD_TOGGLE);
    if (!toggle || !owners.has(toggle)) return;
    const bubble = owners.get(toggle);
    if (!bubble) return;
    event.preventDefault();
    event.stopPropagation();
    const expanded = choices.get(bubble) === 'expanded';
    choices.set(bubble, expanded ? 'collapsed' : 'expanded');
    decided.delete(bubble);
    apply(bubble, decide(bubble));
  }

  function onResize() {
    sweep = true;
    schedule();
  }

  document.addEventListener('click', onPress, true);
  window.addEventListener('resize', onResize);
  scanAll();

  return () => {
    disposed = true;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    offBus();
    if (!bus) ownBus.dispose();
    sizes.disconnect();
    document.removeEventListener('click', onPress, true);
    window.removeEventListener('resize', onResize);
    for (const bubble of [...watchedBubbles]) {
      bubble.removeAttribute(DSC_BODY_MESSAGE_FOLD);
      dropToggle(bubble);
    }
    watchedBubbles.clear();
    touched.clear();
    rowWidths.clear();
  };
}

const DSC_BODY_SHIMMER_PRESENT = 'data-dsc-shimmer-present';
const DSC_BODY_FLOW_RUNNING = 'data-dsc-body-flow-running';
const DSC_BODY_COMPACTION_CONTEXT = 'data-dsc-compaction-context';
const DSC_BODY_CODE_CONTENT = 'data-dsc-code-block-content';
const DSC_BODY_CODE_BANNER = 'data-dsc-code-block-banner';
const DSC_BODY_SHIMMER_TARGETS = '[data-process-activity], [data-variant], [data-tool]';
const DSC_BODY_FLOWS = '[data-chat-flow], [data-slot="conversation.chat.flow"]';
const DSC_BODY_COMPACTION_FLOWS = '[data-chat-flow-kind="compaction"], [data-chat-flow-kind="manual-compaction"]';
const DSC_BODY_TURN_PROCESS = '[data-chat-flow-kind="turn-process"][data-chat-turn]';
const DSC_KEYBOARD_FOCUS = 'data-dsc-keyboard-focus';
const DSC_BODY_SCROLL_BUTTON = 'button[aria-label="回到底部"], button[aria-label="Back to bottom"]';

function mountBodyDomProjection(bus) {
  if (typeof MutationObserver !== 'function' || typeof document === 'undefined'
      || typeof document.querySelector !== 'function' || typeof document.querySelectorAll !== 'function') return () => {};
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const shimmerMarked = new Set();
  const codeMarked = new Set();
  const compactionMarked = new Set();
  const flowMarked = new Set();
  const turnHidden = new Map();
  const backMarked = new Set();
  const contentMarked = new Set();
  const conversationMarked = new Set();
  const evaluateSidebar = () => {
    const active = typeof document.querySelector === 'function' && !!document.querySelector('[data-dsc-frame][data-sidebar-collapsed]');
    setState(document.body, 'data-dsc-sidebar-collapsed', active, null);
  };

  const setState = (element, name, active, bucket) => {
    if (!element) return;
    if (active) {
      if (!element.hasAttribute(name)) element.setAttribute(name, '');
      bucket?.add(element);
    } else {
      if (element.hasAttribute(name)) element.removeAttribute(name);
      bucket?.delete(element);
    }
  };

  const evaluateShimmer = element => {
    if (!element) return;
    const active = element.isConnected && element.matches?.(DSC_BODY_SHIMMER_TARGETS) && !!element.querySelector('[data-shimmer]');
    setState(element, DSC_BODY_SHIMMER_PRESENT, active, shimmerMarked);
  };

  const evaluateCodeBlock = element => {
    if (!element) return;
    const block = element.isConnected && element.matches?.('.md-code-block');
    const content = block && Array.from(element.children).some(child => child.matches?.('[data-code-block-content]'));
    const banner = block && Array.from(element.children).some(child => child.querySelector?.(':scope > [data-code-block-banner]'));
    setState(element, DSC_BODY_CODE_CONTENT, content, codeMarked);
    setState(element, DSC_BODY_CODE_BANNER, banner, codeMarked);
  };

  const evaluateCompaction = element => {
    if (!element) return;
    const active = element.isConnected && element.matches?.('button')
      && !!element.closest?.(DSC_BODY_COMPACTION_FLOWS)
      && !!element.querySelector('[data-compaction-icon="context"]');
    setState(element, DSC_BODY_COMPACTION_CONTEXT, active, compactionMarked);
  };

  const evaluateFlow = element => {
    if (!element) return;
    const active = element.isConnected && element.matches?.(DSC_BODY_FLOWS)
      && !!element.querySelector('.dsc-body-turn[data-dsc-body-running]');
    setState(element, DSC_BODY_FLOW_RUNNING, active, flowMarked);
  };

  const evaluateBackToBottom = parent => {
    if (!parent) return;
    const active = parent.isConnected && !!parent.parentElement?.closest?.('[data-conversation-scroll]')
      && Array.from(parent.children).some(child => child.matches?.(DSC_BODY_SCROLL_BUTTON));
    setState(parent, 'data-dsc-back-to-bottom-slot', active, backMarked);
  };

  const contentHasChatFlow = content => {
    if (!content?.matches?.('[data-conversation-content][data-content-phase="active"]')) return false;
    for (const scroll of content.querySelectorAll('[data-conversation-scroll]')) {
      for (const session of scroll.children) {
        if (!session.matches('[data-slot="conversation.session"]')) continue;
        for (const view of session.querySelectorAll('[data-slot="conversation.view"]')) {
          for (const flow of view.querySelectorAll('[data-chat-flow]')) {
            if (!flow.matches('[data-conversation-content] [data-conversation-content] *')) return true;
          }
        }
      }
    }
    return false;
  };

  const evaluateContentFlow = content => {
    if (!content) return;
    const active = content.isConnected && contentHasChatFlow(content);
    setState(content, 'data-dsc-content-has-flow', active, contentMarked);
  };

  const evaluateConversationFrames = () => {
    const next = new Set();
    for (const frame of document.querySelectorAll('[data-dsc-frame]')) {
      for (const center of frame.children) {
        if (!center.matches('[data-dsc-center-column]')) continue;
        const active = Array.from(center.children).some(child =>
          !child.hasAttribute('data-global-panel') &&
          !!child.querySelector('[data-slot="main.conversation"] > [data-phase]'));
        if (active) { next.add(frame); next.add(center); }
      }
    }
    for (const element of [...conversationMarked]) {
      if (next.has(element)) continue;
      element.removeAttribute('data-dsc-conversation-active');
      conversationMarked.delete(element);
    }
    for (const element of next) {
      if (!element.hasAttribute('data-dsc-conversation-active')) element.setAttribute('data-dsc-conversation-active', '');
      conversationMarked.add(element);
    }
  };

  const clearTurnHidden = (owner, keep = null) => {
    for (const [row, turn] of [...turnHidden]) {
      if (turn !== owner || keep?.has(row)) continue;
      row.removeAttribute(DSC_BODY_TURN_REPLY_HIDDEN);
      row.removeAttribute(DSC_BODY_TURN_REPLY_EARLIER);
      turnHidden.delete(row);
    }
  };

  const syncTurn = turn => {
    if (!turn) return;
    if (!turn.isConnected || !turn.matches?.(DSC_BODY_TURN_PROCESS)) {
      clearTurnHidden(turn);
      return;
    }
    const rows = dscBodyTurnReplyRows(turn);
    const keep = new Set(rows);
    clearTurnHidden(turn, keep);
    const label = turn.querySelector('.dsc-body-turn__label[aria-expanded]');
    const collapsed = label?.getAttribute('aria-expanded') === 'false';
    const hasAnswer = turn.hasAttribute(DSC_BODY_TURN_HAS_ANSWER) || !!turn.querySelector(`[${DSC_BODY_TURN_HAS_ANSWER}]`);
    rows.forEach((row, index) => {
      const hide = collapsed && (!hasAnswer || index < rows.length - 1);
      const earlier = hide && hasAnswer;
      if (hide) {
        if (!row.hasAttribute(DSC_BODY_TURN_REPLY_HIDDEN)) row.setAttribute(DSC_BODY_TURN_REPLY_HIDDEN, '');
        turnHidden.set(row, turn);
      } else {
        if (row.hasAttribute(DSC_BODY_TURN_REPLY_HIDDEN)) row.removeAttribute(DSC_BODY_TURN_REPLY_HIDDEN);
        turnHidden.delete(row);
      }
      if (earlier) {
        if (!row.hasAttribute(DSC_BODY_TURN_REPLY_EARLIER)) row.setAttribute(DSC_BODY_TURN_REPLY_EARLIER, '');
      } else if (row.hasAttribute(DSC_BODY_TURN_REPLY_EARLIER)) row.removeAttribute(DSC_BODY_TURN_REPLY_EARLIER);
    });
  };

  const rescan = () => {
    for (const element of document.querySelectorAll(DSC_BODY_SHIMMER_TARGETS)) evaluateShimmer(element);
    for (const element of document.querySelectorAll('.md-code-block')) evaluateCodeBlock(element);
    for (const flow of document.querySelectorAll(DSC_BODY_COMPACTION_FLOWS)) {
      for (const button of flow.querySelectorAll('button')) evaluateCompaction(button);
    }
    for (const element of document.querySelectorAll(DSC_BODY_FLOWS)) evaluateFlow(element);
    for (const element of document.querySelectorAll(DSC_BODY_TURN_PROCESS)) syncTurn(element);
    evaluateSidebar();
    for (const button of document.querySelectorAll(DSC_BODY_SCROLL_BUTTON)) evaluateBackToBottom(button.parentElement);
    for (const content of document.querySelectorAll('[data-conversation-content]')) evaluateContentFlow(content);
    evaluateConversationFrames();
    for (const element of [...backMarked]) if (!element.isConnected) { element.removeAttribute('data-dsc-back-to-bottom-slot'); backMarked.delete(element); }
    for (const element of [...contentMarked]) if (!element.isConnected) { element.removeAttribute('data-dsc-content-has-flow'); contentMarked.delete(element); }
    for (const element of [...shimmerMarked]) if (!element.isConnected) { element.removeAttribute(DSC_BODY_SHIMMER_PRESENT); shimmerMarked.delete(element); }
    for (const element of [...codeMarked]) if (!element.isConnected) { element.removeAttribute(DSC_BODY_CODE_CONTENT); element.removeAttribute(DSC_BODY_CODE_BANNER); codeMarked.delete(element); }
    for (const element of [...compactionMarked]) if (!element.isConnected) { element.removeAttribute(DSC_BODY_COMPACTION_CONTEXT); compactionMarked.delete(element); }
    for (const element of [...flowMarked]) if (!element.isConnected) { element.removeAttribute(DSC_BODY_FLOW_RUNNING); flowMarked.delete(element); }
    for (const [row, turn] of [...turnHidden]) if (!row.isConnected || !turn.isConnected) {
      row.removeAttribute(DSC_BODY_TURN_REPLY_HIDDEN);
      row.removeAttribute(DSC_BODY_TURN_REPLY_EARLIER);
      turnHidden.delete(row);
    }
  };

  const onRecords = records => {
    const shimmers = new Set(), codeBlocks = new Set(), compactions = new Set(), flows = new Set(), turns = new Set();
    const backParents = new Set(), contents = new Set();
    let sidebarChanged = false, framesChanged = false;
    const addShimmerTarget = element => { if (element?.matches?.(DSC_BODY_SHIMMER_TARGETS)) shimmers.add(element); };
    const addCodeBlock = element => {
      if (!element) return;
      const block = element.closest?.('.md-code-block') ?? (element.matches?.('.md-code-block') ? element : null);
      if (block) codeBlocks.add(block);
    };
    const addCompactionButton = element => { const button = element?.closest?.('button'); if (button) compactions.add(button); };
    const addFlow = element => {
      if (!element) return;
      if (element.matches?.(DSC_BODY_FLOWS)) { flows.add(element); return; }
      const flow = element.closest?.(DSC_BODY_FLOWS);
      if (flow) flows.add(flow);
    };
    const addTurn = element => {
      if (!element) return;
      const owner = dscBodyTurnProcessOf(element);
      if (owner) { turns.add(owner); return; }
      if (element.matches?.('[data-chat-turn]')) {
        const turn = dscBodyTurnForRow(element);
        if (turn) turns.add(turn);
      }
    };
    const collectSubtree = node => {
      if (!node || node.nodeType !== 1) return;
      if (node.matches?.(DSC_BODY_FLOWS)) flows.add(node);
      if (node.matches?.('.dsc-body-turn')) addFlow(node);
      for (const element of node.querySelectorAll?.('.dsc-body-turn') ?? []) addFlow(element);
      if (node.matches?.('.md-code-block')) codeBlocks.add(node);
      for (const element of node.querySelectorAll?.('.md-code-block') ?? []) codeBlocks.add(element);
      if (node.matches?.('[data-code-block-content], [data-code-block-banner]')) addCodeBlock(node);
      for (const element of node.querySelectorAll?.('[data-code-block-content], [data-code-block-banner]') ?? []) addCodeBlock(element);
      if (node.matches?.('[data-compaction-icon="context"]')) addCompactionButton(node);
      for (const element of node.querySelectorAll?.('[data-compaction-icon="context"]') ?? []) addCompactionButton(element);
      if (node.matches?.(DSC_BODY_SHIMMER_TARGETS)) shimmers.add(node);
      for (const element of node.querySelectorAll?.(DSC_BODY_SHIMMER_TARGETS) ?? []) shimmers.add(element);
      if (node.matches?.('[data-shimmer]')) addShimmerTarget(node.closest?.(DSC_BODY_SHIMMER_TARGETS));
      for (const element of node.querySelectorAll?.('[data-shimmer]') ?? []) addShimmerTarget(element.closest?.(DSC_BODY_SHIMMER_TARGETS));
      if (node.matches?.(DSC_BODY_TURN_PROCESS)) turns.add(node);
      for (const element of node.querySelectorAll?.(DSC_BODY_TURN_PROCESS) ?? []) turns.add(element);
      if (node.matches?.('[data-chat-turn]')) addTurn(node);
      for (const element of node.querySelectorAll?.('[data-chat-turn]') ?? []) addTurn(element);
    };
    const contentOf = element => element?.matches?.('[data-conversation-content]')
      ? element : element?.closest?.('[data-conversation-content]') ?? null;
    const collectStructure = (node, target) => {
      if (!node || node.nodeType !== 1) return;
      const structure = '[data-chat-flow], [data-slot="conversation.session"], [data-slot="conversation.view"], [data-conversation-scroll], [data-conversation-content]';
      if (node.matches?.(structure) || node.querySelector?.(structure)) {
        const content = contentOf(target) ?? (node.matches?.('[data-conversation-content]') ? node : null);
        if (content) contents.add(content);
        if (node.matches?.('[data-conversation-content]')) contents.add(node);
        for (const inner of node.querySelectorAll?.('[data-conversation-content]') ?? []) contents.add(inner);
      }
      const frames = '[data-dsc-frame], [data-dsc-center-column], [data-slot="main.conversation"], [data-phase], [data-global-panel]';
      if (node.matches?.(frames) || node.querySelector?.(frames)) framesChanged = true;
      if (node.matches?.(DSC_BODY_SCROLL_BUTTON) && target) backParents.add(target);
      for (const button of node.querySelectorAll?.(DSC_BODY_SCROLL_BUTTON) ?? []) {
        if (button.parentElement) backParents.add(button.parentElement);
      }
    };
    for (const record of records) {
      const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
      if (record.type === 'childList') {
        for (const node of record.addedNodes ?? []) {
          collectSubtree(node);
          collectStructure(node, target);
          if (node.nodeType !== 1) continue;
          if (node.matches?.('[data-dsc-frame]') || node.querySelector?.('[data-dsc-frame]')) sidebarChanged = true;
          if (node.matches?.('[data-shimmer]') || node.querySelector?.('[data-shimmer]')) addShimmerTarget(target?.closest?.(DSC_BODY_SHIMMER_TARGETS));
          if (node.matches?.('[data-code-block-content], [data-code-block-banner]') || node.querySelector?.('[data-code-block-content], [data-code-block-banner]')) {
            const block = target?.closest?.('.md-code-block');
            if (block) codeBlocks.add(block);
          }
          if (node.matches?.('[data-compaction-icon="context"]') || node.querySelector?.('[data-compaction-icon="context"]')) addCompactionButton(target);
          if (node.matches?.('.dsc-body-turn') || node.querySelector?.('.dsc-body-turn')) addFlow(target);
        }
        for (const node of record.removedNodes ?? []) {
          collectSubtree(node);
          collectStructure(node, target);
          if (node.nodeType !== 1) continue;
          if (node.matches?.('[data-dsc-frame]') || node.querySelector?.('[data-dsc-frame]')) sidebarChanged = true;
          if (node.matches?.('[data-shimmer]') || node.querySelector?.('[data-shimmer]')) addShimmerTarget(target?.closest?.(DSC_BODY_SHIMMER_TARGETS));
          if (node.matches?.('[data-code-block-content], [data-code-block-banner]') || node.querySelector?.('[data-code-block-content], [data-code-block-banner]')) {
            const block = target?.closest?.('.md-code-block');
            if (block) codeBlocks.add(block);
          }
          if (node.matches?.('[data-compaction-icon="context"]') || node.querySelector?.('[data-compaction-icon="context"]')) addCompactionButton(target);
          if (node.matches?.('.dsc-body-turn') || node.querySelector?.('.dsc-body-turn')) addFlow(target);
        }
        if (target) addTurn(target);
        continue;
      }
      if (record.type !== 'attributes' || !target) continue;
      const attribute = record.attributeName;
      if (attribute === 'data-sidebar-collapsed' && target.matches?.('[data-dsc-frame]')) sidebarChanged = true;
      if (attribute === 'aria-label' && target.matches?.('button') && target.closest?.('[data-conversation-scroll]')) {
        backParents.add(target.parentElement);
      }
      if (attribute === 'data-content-phase' || attribute === 'data-chat-flow') {
        const content = contentOf(target);
        if (content) contents.add(content);
        if (target.matches?.('[data-conversation-content]')) contents.add(target);
      }
      if (attribute === 'data-phase' || attribute === 'data-global-panel' || attribute === 'data-slot') {
        if (target.matches?.('[data-dsc-frame], [data-dsc-center-column], [data-slot="main.conversation"], [data-phase], [data-global-panel]') ||
            target.closest?.('[data-dsc-frame]')) framesChanged = true;
        if (attribute === 'data-slot') {
          const content = contentOf(target);
          if (content) contents.add(content);
        }
      }
      if (attribute === 'data-shimmer' || attribute === 'data-process-activity' || attribute === 'data-variant' || attribute === 'data-tool') {
        if (target.matches?.(DSC_BODY_SHIMMER_TARGETS) || target.hasAttribute?.(DSC_BODY_SHIMMER_PRESENT)) shimmers.add(target);
        const owner = target.closest?.(DSC_BODY_SHIMMER_TARGETS);
        if (owner) shimmers.add(owner);
      }
      if (attribute === 'data-code-block-content' || attribute === 'data-code-block-banner') {
        const block = target.closest?.('.md-code-block');
        if (block) codeBlocks.add(block);
      }
      if (attribute === 'data-compaction-icon') {
        const button = target.closest?.('button');
        if (button) compactions.add(button);
      }
      if (attribute === 'data-chat-flow-kind') {
        if (target.matches?.(DSC_BODY_COMPACTION_FLOWS)) for (const button of target.querySelectorAll('button')) compactions.add(button);
        for (const button of compactionMarked) if (target.contains?.(button)) compactions.add(button);
        if (target.matches?.(DSC_BODY_TURN_PROCESS)) turns.add(target);
        else if (target.matches?.('[data-chat-turn]')) addTurn(target);
      }
      if (attribute === 'data-dsc-body-running') addFlow(target);
      if (attribute === 'data-chat-flow' || attribute === 'data-slot') {
        if (target.matches?.(DSC_BODY_FLOWS) || flowMarked.has(target)) flows.add(target);
      }
      if (attribute === 'aria-expanded' || attribute === 'data-dsc-turn-has-answer' || attribute === 'data-chat-group-part' || attribute === 'data-chat-turn') {
        addTurn(target);
        const turn = dscBodyTurnProcessOf(target);
        if (turn) turns.add(turn);
      }
    }
    for (const element of shimmers) evaluateShimmer(element);
    for (const element of codeBlocks) evaluateCodeBlock(element);
    for (const element of compactions) evaluateCompaction(element);
    for (const element of flows) evaluateFlow(element);
    for (const element of turns) syncTurn(element);
    if (sidebarChanged) evaluateSidebar();
    for (const parent of backParents) evaluateBackToBottom(parent);
    for (const content of contents) evaluateContentFlow(content);
    if (framesChanged) evaluateConversationFrames();
    for (const [row, turn] of [...turnHidden]) if (!row.isConnected || !turn.isConnected) {
      row.removeAttribute(DSC_BODY_TURN_REPLY_HIDDEN);
      row.removeAttribute(DSC_BODY_TURN_REPLY_EARLIER);
      turnHidden.delete(row);
    }
  };

  rescan();
  const offBus = ownBus.subscribe({
    types: ['childList', 'attributes'],
    attributes: [
      'data-shimmer', 'data-process-activity', 'data-variant', 'data-tool',
      'data-code-block-content', 'data-code-block-banner', 'data-compaction-icon',
      'data-dsc-body-running', 'data-chat-flow', 'data-slot',
      'data-chat-flow-kind', 'data-chat-turn', 'data-chat-group-part',
      'data-dsc-turn-has-answer', 'aria-expanded', 'data-sidebar-collapsed',
      'data-content-phase', 'data-phase', 'data-global-panel', 'aria-label'
    ],
    onRecords,
    onResume: rescan
  });
  return () => {
    offBus();
    if (!bus) ownBus.dispose();
    for (const element of shimmerMarked) element.removeAttribute(DSC_BODY_SHIMMER_PRESENT);
    for (const element of codeMarked) { element.removeAttribute(DSC_BODY_CODE_CONTENT); element.removeAttribute(DSC_BODY_CODE_BANNER); }
    for (const element of compactionMarked) element.removeAttribute(DSC_BODY_COMPACTION_CONTEXT);
    for (const element of flowMarked) element.removeAttribute(DSC_BODY_FLOW_RUNNING);
    for (const row of turnHidden.keys()) { row.removeAttribute(DSC_BODY_TURN_REPLY_HIDDEN); row.removeAttribute(DSC_BODY_TURN_REPLY_EARLIER); }
    for (const element of backMarked) element.removeAttribute('data-dsc-back-to-bottom-slot');
    for (const element of contentMarked) element.removeAttribute('data-dsc-content-has-flow');
    for (const element of conversationMarked) element.removeAttribute('data-dsc-conversation-active');
    document.body.removeAttribute('data-dsc-sidebar-collapsed');
    shimmerMarked.clear(); codeMarked.clear(); compactionMarked.clear(); flowMarked.clear(); turnHidden.clear();
    backMarked.clear(); contentMarked.clear(); conversationMarked.clear();
  };
}

function mountKeyboardFocusMarker() {
  if (typeof document === 'undefined' || typeof window === 'undefined'
      || typeof document.addEventListener !== 'function' || typeof document.removeEventListener !== 'function'
      || typeof window.addEventListener !== 'function' || typeof window.removeEventListener !== 'function') return () => {};
  const marked = new Set();
  let disposed = false, microtask = false, frame = 0;
  const isFocusVisible = element => {
    if (!element || element === document.body || element === document.documentElement) return false;
    try { return element.matches(':focus-visible'); } catch { return false; }
  };
  const sync = () => {
    if (disposed) return;
    const active = document.activeElement;
    const next = new Set();
    if (isFocusVisible(active)) {
      const owners = [
        active.closest?.('[data-disclosure-row][data-expandable]'),
        active.closest?.('.dsc-thread'),
        active.closest?.('.dsc-project'),
        active.closest?.('.dsc-notification-entry')
      ];
      for (const owner of owners) if (owner && owner !== active) next.add(owner);
      if (active.matches?.('button[data-row-part="body"]') && active.parentElement?.matches?.('[data-session-panel-row]')) {
        next.add(active.parentElement);
      }
    }
    for (const owner of [...marked]) {
      if (next.has(owner)) continue;
      if (owner.hasAttribute(DSC_KEYBOARD_FOCUS)) owner.removeAttribute(DSC_KEYBOARD_FOCUS);
      marked.delete(owner);
    }
    for (const owner of next) {
      if (!marked.has(owner)) { owner.setAttribute(DSC_KEYBOARD_FOCUS, ''); marked.add(owner); }
    }
  };
  const schedule = () => {
    if (disposed) return;
    if (!microtask) {
      microtask = true;
      queueMicrotask(() => { microtask = false; sync(); });
    }
    if (!frame && typeof requestAnimationFrame === 'function') {
      frame = requestAnimationFrame(() => { frame = 0; sync(); });
    }
  };
  const onFocusIn = () => { sync(); schedule(); };
  document.addEventListener('focusin', onFocusIn, true);
  document.addEventListener('focusout', schedule, true);
  document.addEventListener('pointerdown', schedule, true);
  document.addEventListener('keydown', schedule, true);
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('blur', schedule);
  sync();
  return () => {
    disposed = true;
    if (frame) cancelAnimationFrame(frame);
    document.removeEventListener('focusin', onFocusIn, true);
    document.removeEventListener('focusout', schedule, true);
    document.removeEventListener('pointerdown', schedule, true);
    document.removeEventListener('keydown', schedule, true);
    document.removeEventListener('visibilitychange', schedule);
    window.removeEventListener('blur', schedule);
    for (const owner of marked) owner.removeAttribute(DSC_KEYBOARD_FOCUS);
    marked.clear();
  };
}

function mountTooltipTintController(bus) {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function'
      || typeof document.addEventListener !== 'function' || typeof document.removeEventListener !== 'function') return () => {};
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const interactive = '[data-slot="conversation.composer.bar"] [data-composer-card] button[aria-haspopup="listbox"]:is(:hover, :focus-visible):not(:disabled)';
  let style = null, disposed = false, microtask = false, frame = 0;
  const styleNode = () => style?.isConnected ? style : (style = document.querySelector('style[data-dsc-composer-tooltip-tint]'));
  const update = () => {
    if (disposed) return;
    const node = styleNode();
    if (!node?.sheet) return;
    const active = !!document.querySelector(interactive);
    if (node.sheet.disabled === active) node.sheet.disabled = !active;
  };
  const schedule = () => {
    if (disposed) return;
    if (!microtask) {
      microtask = true;
      queueMicrotask(() => { microtask = false; update(); });
    }
    if (!frame && typeof requestAnimationFrame === 'function') {
      frame = requestAnimationFrame(() => { frame = 0; update(); });
    }
  };
  const touchesComposer = records => {
    for (const record of records) {
      const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
      if (target?.closest?.('[data-slot="conversation.composer.bar"]')) return true;
      for (const node of [...(record.addedNodes ?? []), ...(record.removedNodes ?? [])]) {
        if (node.nodeType !== 1) continue;
        if (node.matches?.('[data-slot="conversation.composer.bar"]') || node.querySelector?.('[data-slot="conversation.composer.bar"]')) return true;
      }
    }
    return false;
  };
  const onInteraction = () => schedule();
  for (const name of ['pointerover', 'pointerout', 'focusin', 'focusout', 'pointerdown', 'keydown']) {
    document.addEventListener(name, onInteraction, true);
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('blur', onInteraction);
  const offBus = ownBus.subscribe({
    types: ['childList', 'attributes'],
    attributes: ['disabled', 'aria-haspopup'],
    onRecords: records => { if (touchesComposer(records)) schedule(); },
    onResume: schedule
  });
  update();
  queueMicrotask(update);
  return () => {
    disposed = true;
    if (frame) cancelAnimationFrame(frame);
    for (const name of ['pointerover', 'pointerout', 'focusin', 'focusout', 'pointerdown', 'keydown']) {
      document.removeEventListener(name, onInteraction, true);
    }
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') window.removeEventListener('blur', onInteraction);
    offBus();
    if (!bus) ownBus.dispose();
  };
}

function mountCodexBody(ctx) {
  const bus = createMutationBus(document.body);
  const frameScheduler = createBodyFrameScheduler();
  ctx.effect(() => () => bus?.dispose(), 'codex-style: body mutation bus');
  ctx.effect(() => () => frameScheduler.dispose(), 'codex-style: body frame scheduler');
  ctx.effect(() => {
    document.body.setAttribute('data-dsc-codex-body', '');
    const style = document.createElement('style');
    style.dataset.dscCodexBody = '';
    style.textContent = BODY_CSS_TEXT;
    document.head.appendChild(style);
    return () => { style.remove(); document.body.removeAttribute('data-dsc-codex-body'); };
  }, 'codex-style: body stylesheet');
  ctx.effect(() => mountBodyDomProjection(bus), 'codex-style: body DOM state projection');
  ctx.effect(() => typeof mountComposerDomProjection === 'function'
    ? mountComposerDomProjection(bus) : () => {}, 'codex-style: composer DOM state projection');
  ctx.effect(() => mountKeyboardFocusMarker(), 'codex-style: keyboard focus marker');
  ctx.effect(() => mountTooltipTintController(bus), 'codex-style: composer tooltip tint controller');
  ctx.effect(() => {
    const revealMode = createStreamingRevealModeSource(ctx);
    const controller = mountStreamingRevealController(bus, revealMode, frameScheduler);
    return () => {
      controller.dispose();
      revealMode.dispose();
    };
  }, 'codex-style: streaming text reveal');
  ctx.effect(() => mountBodyExpansion(), 'codex-style: process expansion');
  ctx.effect(() => mountBodyThinkingHeader(ctx, bus), 'codex-style: thinking header summary');
  ctx.effect(() => mountBodyToolEntrance(ctx, bus), 'codex-style: tool title entrance');
  ctx.effect(() => mountBodyMessageFold(bus), 'codex-style: user message folding');
  ctx.effect(() => mountChatRowSkip(bus, frameScheduler), 'codex-style: chat offscreen row skip');
  ctx.slots.inject('conversation.chat.node', () => {
    const priorities = ctx.slots.entries('conversation.chat.node').filter(entry => entry.options.key === 'turn-process').map(entry => entry.options.priority ?? 0);
    return ctx.slots.register({ name: 'conversation.chat.node', key: 'turn-process', priority: Math.min(0, ...priorities) - 1 }, CodexTurnProcess);
  });
}

// 正文与顶部是主界面固定效果；随主客户端及所需槽位的生命周期装卸。
function mountCodexPresentation(ctx) {
  mountCodexHeader(ctx);
  ctx.inject(['slots'], mountCodexBody);
}

// 前进后退、图片批注按子组件启停；摘要面板已退役，不再读取 /session-summary 清单。
function watchCodexPresentation(ctx) {
  let disposed = false;
  let revision = 0;
  const effects = [
    { path: '/navigation', name: 'codex-style-navigation-presentation', apply: mountCodexNavigation, inject: ['slots', 'layout', 'sessions', 'uiWorkspace', 'shortcuts'] },
    { path: '/image-annotations', name: 'codex-style-image-annotations-presentation', apply: mountCodexImageAnnotations, inject: ['slots', 'sessions', 'uiSession', 'conversation', 'remote'] }
  ];
  const setEnabled = (effect, enabled) => {
    if (enabled && !effect.feature) effect.feature = ctx.plugin({ name: effect.name, apply: effect.apply, inject: effect.inject });
    else if (!enabled && effect.feature) { effect.feature.dispose(); effect.feature = undefined; }
  };
  const refresh = async () => {
    const request = ++revision;
    try {
      const result = await ctx.remote.pluginInventory.list();
      if (disposed || request !== revision) return;
      if (!result.ok) throw new Error(result.error?.message || '无法读取呈现组件状态');
      const { entries } = result.value;
      for (const effect of effects) setEnabled(effect, entries.some(row => row.moduleName === PLUGIN_PACKAGE + effect.path && row.enabled && row.fiberPhase === 'active'));
    } catch (error) {
      if (disposed || request !== revision) return;
      for (const effect of effects) setEnabled(effect, false);
      console.warn('codex-style: 呈现组件状态读取失败', error);
    }
  };
  const offChanged = ctx.remote.$on('plugin-manager/changed', refresh);
  const offReset = ctx.on('connection/reset', refresh);
  refresh();
  return () => {
    disposed = true; revision++; offChanged(); offReset();
    for (const effect of effects) setEnabled(effect, false);
  };
}
