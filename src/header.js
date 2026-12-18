// 顶部重绘随主界面启停；原生会话、视图与按钮动作继续由宿主持有。
const NATIVE_SESSION_PANEL_ENTRY_ID = 'codex-style:native-session-panel-entry';

function makeNativeSessionPanelEntry(scope) {
  return function NativeSessionPanelEntry({ sessionId }) {
    const mainSessionId = useSource(scope.sidebarRight.mounted);
    const marker = useRef(null);
    const button = useRef(null);
    const [surface, setSurface] = useState(null);
    const [expanded, setExpanded] = useState(false);
    const [disabled, setDisabled] = useState(false);
    const [controls, setControls] = useState(undefined);

    useLayoutEffect(() => {
      if (!mainSessionId || mainSessionId !== sessionId) return undefined;
      let alive = true;
      const sync = () => {
        if (!alive) return;
        const header = marker.current?.closest('header[data-window-drag]');
        const validHeader = header?.querySelector('[data-conversation-header-leading]') ? header : null;
        const utilities = validHeader?.querySelector('[data-slot="conversation.session.header.utilities"]');
        const toggle = utilities?.querySelector('[data-session-panel-toggle]') ?? validHeader?.querySelector('[data-session-panel-toggle]');
        const tabs = validHeader?.querySelector('[data-conversation-tabs]');
        const row = tabs?.parentElement;
        const viewRow = row?.hasAttribute('data-dsc-header-view-row') &&
          tabs.closest('header') === validHeader && !row.contains(marker.current) ? row : null;
        const target = toggle && viewRow ? { toggle, row: viewRow } : null;
        setSurface(previous => previous?.toggle === target?.toggle && previous?.row === target?.row ? previous : target);
        setExpanded(toggle?.getAttribute('aria-expanded') === 'true');
        setDisabled(toggle?.getAttribute('aria-disabled') === 'true' || toggle?.disabled === true);
        setControls(toggle?.getAttribute('aria-controls') || undefined);
      };
      const observer = new MutationObserver(sync);
      const header = marker.current?.closest('header');
      if (header) observer.observe(header, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: ['data-dsc-header-view-row', 'data-session-panel-toggle', 'aria-expanded', 'aria-disabled', 'aria-controls']
      });
      sync();
      return () => { alive = false; observer.disconnect(); };
    }, [mainSessionId, sessionId]);

    useEffect(() => {
      const toggle = surface?.toggle;
      if (!toggle || typeof document === 'undefined') return undefined;
      const previousTabIndex = toggle.getAttribute('tabindex');
      toggle.setAttribute('tabindex', '-1');
      const redirect = () => {
        if (document.activeElement === toggle) button.current?.focus({ preventScroll: true });
      };
      toggle.addEventListener('focus', redirect);
      return () => {
        toggle.removeEventListener('focus', redirect);
        if (toggle.isConnected) {
          if (previousTabIndex === null) toggle.removeAttribute('tabindex');
          else toggle.setAttribute('tabindex', previousTabIndex);
        }
      };
    }, [surface?.toggle]);

    if (!mainSessionId || mainSessionId !== sessionId) return null;
    return h(React.Fragment, null,
      h('span', { ref: marker, hidden: true }),
      surface && createPortal(h('button', {
        ref: button,
        type: 'button',
        className: 'dsc-ui dsc-session-panel-trigger',
        'data-dsc-session-panel-trigger': '',
        'data-dsc-session-panel-open': expanded ? '' : undefined,
        'aria-label': '会话面板',
        'aria-expanded': expanded,
        'aria-disabled': disabled || undefined,
        'aria-controls': controls,
        onClick: () => {
          const toggle = surface?.toggle;
          if (!toggle || toggle.getAttribute('aria-disabled') === 'true' || toggle.disabled) return;
          toggle.click();
        },
        onPointerDown: event => {
          // 原生 overlay 的 document pointerdown 会把入口视为外部点击；
          // 阻止冒泡后可让 click 只触发一次原生 toggle。
          event.stopPropagation();
        }
      }, h(PrototypeIcon, { name: 'siteSessionSummary' })), surface.row));
  };
}

function mountCodexHeader(ctx) {
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.dscCodexHeader = '';
    style.textContent = HEADER_CSS_TEXT;
    document.head.appendChild(style);
    document.body.setAttribute('data-dsc-codex-header', '');
    headerPresentation.set(true);
    return () => {
      headerPresentation.set(false);
      style.remove();
      document.body.removeAttribute('data-dsc-codex-header');
    };
  }, 'codex-style: header stylesheet');
  // sidebarRight 缺失时不注册入口；主界面继续正常加载。
  ctx.inject(['slots', 'sidebarRight'], scope => {
    scope.effect(() => scope.slots.inject('conversation.session.header.utilities', () => scope.slots.register({
      name: 'conversation.session.header.utilities',
      id: NATIVE_SESSION_PANEL_ENTRY_ID,
      order: -9
    }, makeNativeSessionPanelEntry(scope))), 'codex-style: native session panel entry');
  });
}
