const queuePrimitives = require('@deepseek-ai/dsh-client-ui-primitives');

function mountCodexQueue(ctx) {
  const slots = ctx.slots;
  const name = 'conversation.input.dock';
  if (typeof slots.entries !== 'function' || typeof slots.subscribe !== 'function'
    || ['Menu', 'InlineEditor', 'Tooltip', 'FileTypeIcon', 'fileSizeText',
      'IconTrashOutlineRegular',
      'IconEllipsisOutlineRegular', 'IconEditOutlineRegular', 'IconChevronUpOutlineRegular',
      'IconChevronDownOutlineRegular', 'IconCheckOutlineRegular', 'IconCloseOutlineRegular'
    ].some(key => queuePrimitives[key] == null)) return;
  const Dock = makeCodexQueueDock(ctx);
  return slots.inject(name, () => {
    let owner, ownEntry, dispose;
    let stopped = false, scheduled = false;
    const sync = () => {
      const entries = Array.from(slots.entries(name));
      const queue = entries.filter(entry => entry.options.id === 'queue' && entry !== ownEntry);
      const native = queue.find(entry => entry.registrant === 'conversation-queue-dock'
        && entry.options.order === 20 && entry.locale === 'conversation'
        && typeof entry.inject === 'function');
      const priority = native && Math.min(0, ...queue.map(entry => entry.options.priority ?? 0)) - 1;
      if (native === owner && priority === ownEntry?.options.priority) return;
      dispose?.();
      owner = native;
      dispose = ownEntry = undefined;
      if (!native) return;
      dispose = slots.register({ name, id: 'queue', order: native.options.order,
        priority, locale: native.locale, inject: native.inject }, Dock);
      ownEntry = slots.entries(name).find(entry => !entries.includes(entry)
        && entry.options.id === 'queue' && entry.options.priority === priority
        && entry.locale === native.locale && entry.inject === native.inject);
    };
    // 注册和注销也会触发订阅；等当前变更完成后再协调。
    const unsubscribe = slots.subscribe(name, () => {
      if (stopped || scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        if (!stopped) sync();
      });
    });
    sync();
    return () => {
      stopped = true;
      unsubscribe();
      dispose?.();
    };
  });
}

const QUEUE_PREVIEW_FACTS = { collapseWhitespace: true, trimWhitespace: true };

function getQueueDockRows(inbox, pendingSubmissions) {
  const inChat = new Set(pendingSubmissions.filter(item => item.placement === 'transcript').map(item => item.requestId));
  const queue = (inbox?.['next-turn'] ?? []).filter(({ source }) =>
    source.kind !== 'user' || !('rpcId' in source) || !inChat.has(source.rpcId));
  const admitted = new Set(queue.flatMap(({ source }) =>
    source.kind === 'user' && 'rpcId' in source ? [source.rpcId] : []));
  return { queue, pendingQueue: pendingSubmissions.filter(item =>
    item.placement === 'queued' && !admitted.has(item.requestId)) };
}

function makeCodexQueueDock(ctx) {
  return function CodexQueueDock(props) {
    if (['useSession', 'useProjection', 'updateQueue', 'notify', 'loadImage', 'renderFactorySlot', 't']
      .some(key => typeof props[key] !== 'function')) {
      // A normal session list entry can abdicate; the renderer then elects the native queue.
      throw new Error('Codex queue: incompatible session slot props');
    }
    return h(CodexQueueSession, { ...props, key: props.sessionId, locale: ctx.locale });
  };
}

function CodexQueueSession({ useSession, useProjection, updateQueue, notify, loadImage, renderFactorySlot, t, locale }) {
  const inbox = useProjection('inbox');
  const pendingSubmissions = useSession(s => s.pendingSubmissions);
  const running = useSession(s => s.running);
  const mutable = useSession(s => s.subagent === null || s.subagent.address.mode === 'continuable');
  const { active: language } = useSource(locale);
  const { queue, pendingQueue } = useMemo(() => getQueueDockRows(inbox, pendingSubmissions), [inbox, pendingSubmissions]);
  const [editing, setEditing] = useState(null);
  const [openMenu, setOpenMenu] = useState(null);
  const [busy, setBusy] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  const inFlight = useRef(false), mounted = useRef(false);
  const listId = useId();
  const rowCount = queue.length + pendingQueue.length;
  const editRow = mutable && editing ? queue.find(row => row.id === editing.id) : undefined;
  const editDraft = editRow?.content.every(block => block.type === 'text') ? editing : null;
  const interactionActive = mutable && (!!editDraft || busy);
  const expanded = !collapsed || interactionActive;
  const listVisible = rowCount === 1 || expanded;
  const menuRow = mutable && listVisible && !busy && !editDraft ? queue.find(row => row.id === openMenu) : undefined;
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (editing && !editDraft) setEditing(null);
    if (openMenu !== null && !menuRow) setOpenMenu(null);
    if (!rowCount && !collapsed) setCollapsed(true);
  }, [editing, editDraft, openMenu, menuRow, rowCount, collapsed]);

  if (!rowCount) return null;

  const applyAction = async (row, action) => {
    if (!mounted.current || inFlight.current || !mutable || !queue.includes(row)
      || (action.kind === 'steer' && !running)) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await updateQueue(row.id, action);
      if (mounted.current && action.kind === 'edit') setEditing(null);
    } catch {
      if (mounted.current) notify('error', t(`queue.${action.kind}Failed`));
    } finally {
      if (mounted.current) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  };

  const { IconChevronDownOutlineRegular, IconChevronUpOutlineRegular,
    IconCheckOutlineRegular, IconCloseOutlineRegular, IconTrashOutlineRegular,
    InlineEditor } = queuePrimitives;
  const lead = () => h(PrototypeIcon, { name: 'queueLead', className: 'dsc-queue-lead' });
  const preview = text => h('span', { className: 'dsc-queue-preview' },
    text && renderFactorySlot('conversation.user.text', {
      text, facts: QUEUE_PREVIEW_FACTS, interactive: false, ellipsis: true
    }));
  const status = () => h('span', { className: 'dsc-queue-status', role: 'status' }, t('queue.sending'));
  const nativeSteer = t('queue.steer');
  const chinese = /^zh(?:-|$)/i.test(language);
  const steerText = chinese ? '引导' : /^en(?:-|$)/i.test(language) ? 'Steer' : nativeSteer;
  const steerLabel = chinese ? `${steerText}（${nativeSteer}）` : nativeSteer;
  return h('div', { 'data-dsc-queue-dock': '' },
    rowCount > 1 && h('button', {
      type: 'button', className: 'dsc-queue-header', 'aria-controls': listId, 'aria-expanded': expanded,
      disabled: interactionActive, onClick: () => { setOpenMenu(null); setCollapsed(value => !value); }
    }, lead(), h('span', { className: 'dsc-queue-preview' }, t('queue.count', { n: rowCount })),
    !listVisible && pendingQueue.length > 0 && status(),
    h(expanded ? IconChevronDownOutlineRegular : IconChevronUpOutlineRegular, { className: 'dsc-queue-lead', 'aria-hidden': true })),
    h('ul', { id: listId, className: 'dsc-queue-list', hidden: !listVisible },
      listVisible && queue.map(row => {
        const text = row.content.filter(block => block.type === 'text').map(block => block.text).join('');
        const attachments = row.content.filter(block => (block.type === 'image' || block.type === 'file') && block.attachment)
          .map(block => ({ type: block.type, value: block.attachment }));
        const editable = row.content.every(block => block.type === 'text');
        const draft = editDraft?.id === row.id ? editDraft : null;
        const cancel = () => { if (!inFlight.current) setEditing(null); };
        const save = () => {
          if (draft?.text.trim()) void applyAction(row, { kind: 'edit', content: [{ type: 'text', text: draft.text }] });
        };
        return h('li', { key: 'queue:' + row.id, className: 'dsc-queue-row', 'data-editing': draft ? '' : undefined },
          lead(),
          draft ? h(InlineEditor, {
            value: draft.text, label: t('queue.edit'), className: 'dsc-queue-editor',
            onChange: text => { if (!inFlight.current) setEditing({ id: row.id, text }); },
            onSave: save, onCancel: cancel
          }) : h(React.Fragment, null, h(CodexQueueAttachments, { attachments, loadImage, t }), preview(text)),
          mutable && h('div', { className: 'dsc-queue-actions' }, draft
            ? h(React.Fragment, null,
              h(CodexQueueButton, { icon: IconCheckOutlineRegular, label: t('queue.save'), disabled: busy || !draft.text.trim(), onClick: save }),
              h(CodexQueueButton, { icon: IconCloseOutlineRegular, label: t('queue.cancelEdit'), disabled: busy, onClick: cancel }))
            : h(React.Fragment, null,
              h(CodexQueueButton, { glyph: h(PrototypeIcon, { name: 'queueSteer' }), label: steerLabel, tooltip: nativeSteer, text: steerText,
                unavailable: running ? undefined : t('queue.steer.unavailable'), disabled: busy || !running,
                onClick: () => { void applyAction(row, { kind: 'steer' }); } }),
              h(CodexQueueButton, { icon: IconTrashOutlineRegular, label: t('queue.remove'), disabled: busy,
                onClick: () => { void applyAction(row, { kind: 'remove' }); } }),
              h(CodexQueueMore, {
                open: menuRow === row, editable, disabled: busy || !!editDraft, t,
                onToggle: () => setOpenMenu(id => id === row.id ? null : row.id),
                onClose: () => setOpenMenu(null),
                onEdit: () => { setOpenMenu(null); setEditing({ id: row.id, text }); }
              }))));
      }),
      listVisible && pendingQueue.map(submission => h('li', {
        key: 'pending:' + submission.requestId, className: 'dsc-queue-row', 'data-submission-echo': ''
      }, lead(), h(CodexQueueAttachments, { attachments: submission.attachments, t }), preview(submission.text), status()))
    ));
}

function CodexQueueButton({ icon: Icon, glyph, label, tooltip = label, text, unavailable, buttonRef, ...buttonProps }) {
  return h(queuePrimitives.Tooltip, { label: tooltip, disabled: !!unavailable, side: 'bottom', delayMs: 500, portal: true },
    h('button', {
      ...buttonProps, ref: buttonRef, type: 'button', className: text ? 'dsc-queue-action dsc-queue-steer' : 'dsc-queue-action',
      'aria-label': label, title: unavailable
    }, glyph ?? h(Icon, { size: 14, 'aria-hidden': true }),
    text && h('span', { className: 'dsc-queue-steer-label' }, text)));
}

function CodexQueueMore({ open, editable, disabled, t, onToggle, onClose, onEdit }) {
  const { Menu, IconEllipsisOutlineRegular, IconEditOutlineRegular } = queuePrimitives;
  const anchorRef = useRef(null);
  const returnFocus = useCallback(() => {
    const button = anchorRef.current;
    return button?.isConnected && !button.disabled ? button : null;
  }, []);
  const label = t('queue.edit');
  return h(Menu, {
    anchor: h(CodexQueueButton, {
      buttonRef: anchorRef, icon: IconEllipsisOutlineRegular, label: t('header.more'), disabled,
      'aria-haspopup': 'menu', 'aria-expanded': open, onClick: onToggle
    }),
    anchorRef, returnFocus, open, onClose, autoFocus: true, align: 'end', portal: true,
    listClassName: 'dsc-queue-menu',
    items: [{
      id: 'edit', label: editable ? label : label + ' — ' + t('queue.edit.unsupported'),
      disabled: !editable, icon: h(IconEditOutlineRegular, { size: 14, 'aria-hidden': true })
    }],
    onSelect: id => { if (id === 'edit' && editable && !disabled) onEdit(); }
  });
}

function CodexQueueAttachments({ attachments, loadImage, t }) {
  if (!attachments.length) return null;
  return h('span', { className: 'dsc-queue-attachments' }, attachments.map(({ type, value }, index) => {
    const key = `${value.attachmentId ?? value.previewUrl}:${index}`;
    if (type === 'image') {
      const label = t('queue.image');
      return loadImage
        ? h(CodexQueueImage, { key, attachment: value, loadImage, label })
        : h('img', { key, className: 'dsc-queue-thumb', src: value.previewUrl, alt: label });
    }
    const { FileTypeIcon, fileSizeText } = queuePrimitives;
    return h('span', { key, className: 'dsc-queue-file', title: value.name, 'aria-label': t('queue.file', { name: value.name }) },
      h('span', { 'aria-hidden': true }, h(FileTypeIcon, { path: value.name, size: 16 })),
      h('span', { className: 'dsc-queue-file-name' }, value.name),
      h('span', { className: 'dsc-queue-file-size' }, fileSizeText(value.bytes)));
  }));
}

function CodexQueueImage({ attachment, loadImage, label }) {
  const [loaded, setLoaded] = useState(null);
  useEffect(() => {
    let live = true;
    loadImage(attachment).then(url => {
      if (live) setLoaded({ attachment, loadImage, url });
    }, () => {});
    return () => { live = false; };
  }, [attachment, loadImage]);
  return loaded?.attachment === attachment && loaded.loadImage === loadImage && loaded.url
    ? h('img', { className: 'dsc-queue-thumb', src: loaded.url, alt: label })
    : h('span', { className: 'dsc-queue-thumb', 'aria-hidden': true });
}
