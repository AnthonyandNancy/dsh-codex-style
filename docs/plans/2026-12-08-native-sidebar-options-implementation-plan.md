# Native Sidebar Options · To-Bottom Alignment · Active Title Weight Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore DSH's native sidebar view-options capabilities inside the custom sidebar, align the native back-to-bottom button with the composer, and reduce the active session title weight to match native Codex.

**Architecture:** Reuse the host's `sidebar.workspaces` store handle for grouping, ordering, and archive filtering, and reuse `ctx.workspaces.insertSessionBefore()` for manual session order. Restyle the host's existing back-to-bottom button rather than creating a second control. Change only the active-title font weight in CSS.

**Tech Stack:** JavaScript client bundle (`src/client.js`, `src/chrome.js`), CSS (`src/style.css`), Cordis slots/stores, React `createElement`, Node test runner, Playwright/Chromium for geometry checks.

## Global Constraints

- Do not modify files outside the list in section 4 without a Plan Adjustment and approval.
- Do not add dependencies or new persistence keys.
- Do not duplicate group/order/archive state; read and write the host `sidebar.workspaces` store.
- Do not create a second back-to-bottom button or duplicate scroll logic.
- Do not modify host source, `src/host.mjs`, or `cordis.patch.yml`.
- Preserve the existing project drag-and-drop, pin, archive, search, and session-status behavior.
- Follow the existing code style: `h()` factories, Chinese behavior comments, `data-*` anchors for host nodes.
- `lib/client.js` is generated; edit `src/*`, then run `npm run build`.
- Do not commit unless separately authorized.
- Requirement 1 is interpreted exactly as the supplied references: restore the native “视图选项” menu with “整理侧边栏（分项目显示 / 合并显示）” and “聊天排序方式（最近更新 / 手动排序）”, including manual session ordering.
- Requirement 2 is a positioning-only change to the host's existing `aria-label="回到底部"` / localized “Back to bottom” button.
- Requirement 3 changes only the active session title weight; no other row typography changes.

---

## 1. Goal

### Modification goal

1. Add the native sidebar view-options entry and working submenus:
   - 整理侧边栏 → 分项目显示 / 合并显示
   - 聊天排序方式 → 最近更新 / 手动排序
   - Manual mode must support reordering sessions inside a project.
2. Align the native back-to-bottom button with the composer width axis, matching the reference where the control sits within the input card's horizontal band.
3. Reduce the active project session title weight from the current over-heavy value to a subtle emphasis matching native Codex.

### Not included

- No redesign of the sidebar header or menus.
- No new grouping modes beyond the host's `workspace` and `flat` modes. `workspace-tree` remains out of scope because the plugin renders a flat project list.
- No new archive-filter UI beyond what is needed to keep the existing checkbox and the host store in sync.
- No new back-to-bottom behavior, animation, icon, or accessibility label.
- No change to project drag-and-drop (`insertBefore`).
- No change to search, hover cards, pin/archive actions, or session status indicators.
- No change to `src/navigation.js`, `src/body.js`, `src/header.js`, image annotations, `src/sidebar-pins.js`, or host services.

### Success criteria

- Clicking the new view-options button opens a menu with the two primary rows and their submenus.
- “分项目显示” sets host `groupBy='workspace'`; “合并显示” sets `groupBy='flat'`.
- “最近更新” sets host `orderBy='updated'`; “手动排序” sets `orderBy='manual'`.
- In manual mode, dragging a session within its project calls `ctx.workspaces.insertSessionBefore(workspaceId, sessionId, beforeSessionId)` and the rendered order follows `sessionOrderByAccount`.
- The existing archive checkbox and the host `archivedFilter` never disagree after either is used.
- The back-to-bottom button's horizontal center/right edge aligns with the composer card within 1 CSS px at 1280×900 and 1600×1000, in one-line, multi-line, and dock-expanded states.
- Active session title computed `font-weight` is `500`; inactive rows remain at the inherited weight.
- `npm run build` and `npm test` pass; browser checks confirm geometry and computed styles.

---

## 2. Current Understanding

### Current implementation

The plugin replaces the host `sidebar.workspaces` body with its own `WorkspaceTree`.

Call chain:

```text
src/client.js apply()
  -> register('sidebar.workspaces', makeSidebarChrome(...))
     -> makeWorkspaceTree()
        -> ctx.sessions.list
        -> ctx.workspaces.list
        -> ctx.uiSession.sessionStatus
        -> ctx.layout.panelInfo
        -> local state: expanded, projectLimits, allProjects, recentLimit,
           projectsOpen, recentOpen, showArchived, search query
        -> groups = { projects, pins }
        -> renders custom project/session rows
```

The host's native `WorkspaceBrowser` has a `ViewOptionsMenu` backed by a persisted store:

```text
createWorkspaceViewStore()
  state:
    groupBy: 'workspace' | 'workspace-tree' | 'flat'
    orderBy: 'manual' | 'updated'
    groupExpansion
    sessionOrderByAccount: Record<workspaceKey, string[]>
    archivedFilter: 'default' | 'show' | 'only'
  persist: 'dsh.workspace.view.v5'
  actions:
    setGroupBy
    setOrderBy
    setGroupExpanded
    setArchivedFilter
    setSessionOrder
```

The store is attached to the `sidebar.workspaces` slot registration and is reachable from the plugin through:

```js
const entry = ctx.slots.entriesOfSlot('sidebar.workspaces')[0];
const store = entry?.store?.create();
```

`store.create()` returns the same live instance because the host normalizes the handle to a single shared `viewInstance`.

Host manual session ordering:

```js
ctx.workspaces.insertSessionBefore(workspaceId, sessionId, beforeSessionId?)
```

is available on the client workspace service. The native browser calls it in `commitSessionDrag` after computing the next order with `sessionDragOrder`.

The plugin currently:

- renders no view-options entry;
- ignores `groupBy`, `orderBy`, and `archivedFilter`;
- sorts project sessions by pinned first, then `updatedAt` descending;
- keeps its own `showArchived` checkbox state instead of the host store;
- has no session drag handlers.

### Back-to-bottom button

Host `ui-chat/ChatView.tsx` renders:

```jsx
{!scroll.followingTail && (
  <div className={css.toBottomSlot}>
    <button
      type="button"
      className={css.toBottom}
      aria-label={t('chat.toBottom')}
      onClick={scroll.returnToBottom}
    >
      <IconChevronDownOutlineRegular size={16} />
    </button>
  </div>
)}
```

Host CSS:

```css
.toBottomSlot {
  position: absolute;
  right: 0;
  bottom: 16px;
  left: 0;
  height: 0;
  display: flex;
  justify-content: flex-end;
  padding-right: max(
    calc(var(--dsh-composer-side-clearance) + 16px),
    calc((100% - var(--dsh-chat-content-width)) / 2)
  );
  pointer-events: none;
}
.toBottomSlot:is([data-conversation-scroll] *) {
  position: sticky;
  bottom: calc(var(--dsh-composer-height, 152px) + 16px);
}
.toBottom {
  width: 34px;
  height: 34px;
  border-radius: 100px;
  pointer-events: auto;
}
```

The plugin sets `--dsc-composer-visual-width` from the composer card and uses it for the transcript column, but the host button still uses `--dsh-chat-content-width`, so its right inset no longer matches the composer.

### Active title weight

Current plugin CSS:

```css
.dsc-thread.is-active .dsc-thread-title,
.dsc-thread.is-active .dsc-thread-title-text {
  font-weight: 600;
  color: var(--cx-text);
}
```

Host row title has no explicit weight, so it inherits ~400. The reference shows only a subtle emphasis.

### Involved modules

| File | Responsibility |
| --- | --- |
| `src/chrome.js` | Sidebar shell, header actions, tree mount, reusable `Popover`/`Option` |
| `src/client.js` | Sidebar tree, grouping, rows, drag handlers, store consumers |
| `src/style.css` | Menu, sidebar, row, back-to-bottom, and composer-related styles |
| `scripts/test-sidebar-recents.mjs` | VM tests for tree derivation and row interactions |
| `scripts/test-theme.mjs` | Generated CSS assertions |
| `lib/client.js` | Generated bundle |

### Confirmed impact scope

Directly impacted:

- `src/chrome.js`
- `src/client.js`
- `src/style.css`
- `scripts/test-sidebar-recents.mjs`
- `scripts/test-theme.mjs`

Checked and not requiring changes:

- `src/sidebar-pins.js` (navigation pins, not session ordering)
- `src/navigation.js`
- `src/body.js`
- `src/header.js`
- `src/image-annotations*`
- `src/host.mjs`
- `src/skills-host.mjs`
- `cordis.patch.yml`
- host `ui-workspace` and `ui-chat` source

---

## 3. Implementation Steps

### Step 1: Extend the sidebar fixture and write failing tests for view options and manual order

#### Target

- File: `scripts/test-sidebar-recents.mjs`
- Functions: `fixture()`, project assertions
- New tests: view-options store actions, flat grouping, manual order, session drag

#### Current Behavior

- The fixture has no `ctx.slots` and no `sidebar.workspaces` store handle.
- No test asserts grouping/order/archive actions.
- No test asserts `insertSessionBefore`.
- The current project order is always `updatedAt`-descending with pinned rows first.

#### Change

Create a host-like view store in the fixture:

```js
const view = {
  groupBy: 'workspace',
  orderBy: 'updated',
  groupExpansion: {},
  sessionOrderByAccount: {},
  archivedFilter: 'default'
};
const viewActions = {
  setGroupBy(mode) { view.groupBy = mode; },
  setOrderBy(mode, initialOrders = {}) {
    if (mode === 'manual') view.sessionOrderByAccount = { ...initialOrders };
    else view.sessionOrderByAccount = {};
    view.orderBy = mode;
  },
  setArchivedFilter(mode) { view.archivedFilter = mode; },
  setSessionOrder(accountKey, order) {
    view.orderBy = 'manual';
    view.sessionOrderByAccount[accountKey] = [...order];
  }
};
const viewStore = {
  getSnapshot: () => view,
  subscribe: () => () => {},
  actions: viewActions
};
```

Expose the slot handle:

```js
ctx.slots = {
  entriesOfSlot: name => name === 'sidebar.workspaces'
    ? [{ store: { create: () => viewStore } }]
    : []
};
```

Add `insertSessionBefore` spy:

```js
const sessionInserted = [];
ctx.workspaces.insertSessionBefore = input?.insertSessionBefore
  ?? (async (workspaceId, sessionId, beforeSessionId) => {
    sessionInserted.push([workspaceId, sessionId, beforeSessionId]);
  });
```

Return `view`, `viewActions`, and `sessionInserted` from `fixture()`.

Add tests:

```js
test('view options write the host workspace view store', async () => {
  const f = await fixture();
  const tree = f.render();
  assert.equal(tree.props.className.includes('dsc-workspaces'), true);
  f.viewActions.setGroupBy('flat');
  assert.equal(f.view.groupBy, 'flat');
  f.viewActions.setOrderBy('manual', { one: ['a', 'p'] });
  assert.equal(f.view.orderBy, 'manual');
  assert.deepEqual(f.view.sessionOrderByAccount.one, ['a', 'p']);
  f.viewActions.setArchivedFilter('only');
  assert.equal(f.view.archivedFilter, 'only');
});
```

```js
test('flat grouping renders sessions without project sections', async () => {
  const f = await fixture();
  f.view.groupBy = 'flat';
  const tree = f.render();
  assert.deepEqual(ids(recent(tree)), ['a', 'p', 'b']);
  assert.equal(all(tree, byClass('dsc-project-list')).length, 0);
});
```

```js
test('manual order follows the host sessionOrderByAccount', async () => {
  const f = await fixture();
  f.view.orderBy = 'manual';
  f.view.sessionOrderByAccount = { one: ['a', 'p'] };
  openProject(f.render(), 'one');
  assert.deepEqual(ids(project(f.render(), 'one')), ['a', 'p']);
});
```

```js
test('dragging a session calls insertSessionBefore with the workspace and anchor', async () => {
  const f = await fixture();
  f.view.orderBy = 'manual';
  f.view.sessionOrderByAccount = { one: ['a', 'p'] };
  let tree = f.render();
  const rows = all(project(tree, 'one'), byClass('dsc-thread'));
  rows[1].props.onDragStart({
    dataTransfer: { effectAllowed: 'move', setData() {} },
    preventDefault() {}
  });
  tree = f.render();
  const target = all(project(tree, 'one'), byClass('dsc-thread'))[0];
  target.props.onDragOver({
    preventDefault() {}, stopPropagation() {},
    clientY: 1,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  tree = f.render();
  const dropTarget = all(project(tree, 'one'), byClass('dsc-thread'))[0];
  dropTarget.props.onDrop({
    preventDefault() {}, stopPropagation() {},
    clientY: 1,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  assert.deepEqual(f.sessionInserted, [['one', 'p', 'a']]);
});
```

Expected before implementation:

- no menu button exists;
- flat mode still renders projects;
- manual mode still uses `updatedAt`;
- session rows have no drag handlers.

#### Reason

These tests define the host-store contract and the manual-order interaction before implementation.

#### Risk

- The VM fixture does not implement real HTML5 drag. Only fields read by the handlers should be provided.
- `ctx.slots` is optional for other fixtures; adding it must not break existing tests.

#### Verification

Run:

```bash
npm run build
node --test scripts/test-sidebar-recents.mjs
```

Expected: new tests fail; existing tests pass.

---

### Step 2: Add the native-style view options menu and connect it to the host store

#### Target

- File: `src/chrome.js`
- Function: `makeSidebarChrome`
- Files: `src/style.css`

#### Current Behavior

The sidebar header has only a search button. No group/order menu exists.

#### Change

Add a store accessor above `makeSidebarChrome`:

```js
// 宿主把视图选项 store 挂在 sidebar.workspaces 的注册项上；直接复用同一实例，
// 不另建偏好状态。旧宿主没有该 store 时不显示入口。
function workspaceViewStore(ctx) {
  try {
    return ctx.slots.entriesOfSlot('sidebar.workspaces')[0]?.store?.create();
  } catch (_error) {
    return undefined;
  }
}
```

Inside `makeSidebarChrome`:

```js
const view = workspaceViewStore(ctx);
const useView = () => {
  const [snapshot, setSnapshot] = useState(() => view?.getSnapshot());
  useEffect(() => {
    if (!view) return undefined;
    setSnapshot(view.getSnapshot());
    return view.subscribe(() => setSnapshot(view.getSnapshot()));
  }, []);
  return snapshot;
};
```

Track menu anchors:

```js
const viewAnchor = useRef(null);
const [viewMenu, setViewMenu] = useState(null); // 'root' | 'organize' | 'order'
```

Add the header button next to search:

```js
view && h('button', {
  type: 'button',
  ref: viewAnchor,
  className: 'dsc-icon-button',
  title: '视图选项',
  'aria-label': '视图选项',
  'aria-haspopup': 'menu',
  'aria-expanded': viewMenu !== null,
  onClick: () => setViewMenu(viewMenu === null ? 'root' : null)
}, h(Icon, { name: 'settings' }))
```

Add submenu state and actions:

```js
const viewState = useView();
const applyView = action => {
  run(() => action());
};
const closeView = () => setViewMenu(null);
```

Root menu:

```js
viewMenu === 'root' && h(Popover, {
  anchor: viewAnchor,
  onClose: closeView,
  label: '视图选项',
  width: 240,
  placement: 'bottom',
},
  h('button', {
    type: 'button',
    className: 'dsc-view-option',
    onClick: () => setViewMenu('organize'),
  }, h(Icon, { name: 'folder' }), h('span', null, '整理侧边栏'), h(Icon, { name: 'chevron', size: 14 })),
  h('button', {
    type: 'button',
    className: 'dsc-view-option',
    onClick: () => setViewMenu('order'),
  }, h(Icon, { name: 'more' }), h('span', null, '聊天排序方式'), h(Icon, { name: 'chevron', size: 14 })))
```

Organize submenu:

```js
viewMenu === 'organize' && h(Popover, {
  anchor: viewAnchor,
  onClose: closeView,
  label: '整理侧边栏',
  width: 260,
  placement: 'bottom',
},
  h(Option, {
    title: '分项目显示',
    icon: 'folder',
    selected: viewState?.groupBy === 'workspace',
    onClick: () => { setViewMenu(null); applyView(() => view.actions.setGroupBy('workspace')); },
  }),
  h(Option, {
    title: '合并显示',
    icon: 'more',
    selected: viewState?.groupBy === 'flat',
    onClick: () => { setViewMenu(null); applyView(() => view.actions.setGroupBy('flat')); },
  }))
```

Order submenu:

```js
viewMenu === 'order' && h(Popover, {
  anchor: viewAnchor,
  onClose: closeView,
  label: '聊天排序方式',
  width: 260,
  placement: 'bottom',
},
  h(Option, {
    title: '最近更新',
    icon: 'chevron',
    selected: viewState?.orderBy === 'updated',
    onClick: () => { setViewMenu(null); applyView(() => view.actions.setOrderBy('updated', {})); },
  }),
  h(Option, {
    title: '手动排序',
    icon: 'chevron',
    selected: viewState?.orderBy === 'manual',
    onClick: () => { setViewMenu(null); applyView(() => view.actions.setOrderBy('manual', {})); },
  }))
```

Pass the store snapshot into the tree:

```js
h(Tree, {
  query,
  tools: false,
  active: shown,
  onNavigate: sidebar.hide,
  renderFactorySlot,
  useRemoteAccess,
  view: viewState,
})
```

Add CSS:

```css
.dsc-view-option {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-height: 34px;
  padding: 7px 8px;
  border-radius: 8px;
  text-align: left;
}
.dsc-view-option:hover,
.dsc-view-option:focus-visible {
  background: #ffffff12;
}
.dsc-view-option > span {
  flex: 1;
}
.dsc-view-option > svg:last-child {
  color: var(--cx-sidebar-muted);
}
```

#### Reason

This restores the native entry and submenu structure while keeping the host as the single source of truth.

#### Risk

- `workspace.picker` and the tree already receive props; adding `view` must not change their identity or remount behavior.
- `ctx.slots.entriesOfSlot('sidebar.workspaces')` may return no entry before the host registers; the button must stay hidden rather than crash.
- Nested `Popover` anchoring to the same button can cause focus fights. Each submenu must replace the parent menu, not stack.
- The host store's `setOrderBy('manual', initialOrders)` expects initial orders; passing `{}` keeps existing saved orders, but on first switch it may render the recency order until a drag occurs. Confirm with the browser.

#### Verification

- Button appears and opens the root menu.
- Both submenus show the two options and a check on the active option.
- Selecting an option updates the button state and closes the menu.
- No view-options button when the host store is absent.
- Keyboard: Enter opens; Esc closes; Tab stays inside the menu.

---

### Step 3: Make the tree consume `groupBy`, `orderBy`, and `archivedFilter`

#### Target

- File: `src/client.js`
- Function: `makeWorkspaceTree`
- Derivation: `visible`, `groups`, render branch

#### Current Behavior

- Always renders pinned section + project list + recent list.
- `showArchived` is local state.
- Project sessions are always sorted by pin then `updatedAt`.

#### Change

Accept the host view snapshot:

```js
function makeWorkspaceTree(ctx, completionStore, archiveNotice) {
  return function WorkspaceTree({
    query = '',
    tools = true,
    active = true,
    onNavigate,
    renderFactorySlot,
    useRemoteAccess,
    view,
  }) {
```

Derive filter mode:

```js
const archivedFilter = view?.archivedFilter ?? (showArchived ? 'show' : 'default');
const showArchivedRows = archivedFilter !== 'default';
const onlyArchived = archivedFilter === 'only';
```

Update `visible`:

```js
const visible = useMemo(() => ordered.filter(s => {
  if (onlyArchived && !archived.has(s.sessionId)) return false;
  if (!onlyArchived && !showArchivedRows && archived.has(s.sessionId)) return false;
  return !searchText || `${s.title || ''} ${memberships.get(s.sessionId)?.[0]?.title || ''}`
    .toLowerCase().includes(searchText);
}), [ordered, archived, archivedFilter, onlyArchived, showArchivedRows, searchText, memberships]);
```

Update project session ordering:

```js
const manual = view?.orderBy === 'manual';
// 当前项目会话的宿主手动顺序；missing ids 交给 recency 兜底。
const sessionOrderFor = workspaceId => {
  const saved = view?.sessionOrderByAccount?.[workspaceId];
  const current = groups.projects.get(workspaceId) ?? [];
  if (!Array.isArray(saved) || saved.length === 0) return current;
  const byId = new Map(current.map(session => [session.sessionId, session]));
  return saved.map(id => byId.get(id)).filter(Boolean);
};

for (const [workspaceId, sessions] of projects.entries()) {
  if (manual) {
    const order = sessionOrderFor(workspaceId);
    const rank = new Map(order.map((session, index) => [session.sessionId, index]));
    sessions.sort((a, b) => {
      const ai = rank.get(a.sessionId);
      const bi = rank.get(b.sessionId);
      if (ai !== undefined || bi !== undefined) {
        if (ai === undefined) return 1;
        if (bi === undefined) return -1;
        return ai - bi;
      }
      return sessionUpdatedAt(b) - sessionUpdatedAt(a);
    });
  } else {
    sessions.sort((a, b) => {
      const aPinned = pinned.has(a.sessionId);
      const bPinned = pinned.has(b.sessionId);
      if (aPinned !== bPinned) return aPinned ? -1 : 1;
      if (aPinned && bPinned) return pinnedOrder.get(a.sessionId) - pinnedOrder.get(b.sessionId);
      return sessionUpdatedAt(b) - sessionUpdatedAt(a);
    });
  }
}
```

Render branch:

```js
query
  ? h(React.Fragment, null, h('div', { className: 'dsc-section-title' }, '搜索结果'), visible.map(s => row(s)))
  : view?.groupBy === 'flat'
    ? h(React.Fragment, null,
        h('div', { className: 'dsc-section-title' }, '全部对话'),
        visible.map(s => row(s)))
    : h(React.Fragment, null,
        pinned.size > 0 && h('section', null, h('div', { className: 'dsc-section-title' }, '置顶'), groups.pins.map(s => row(s))),
        projectHeading,
        h(ProjectFold, { open: projectsOpen }, () => h('div', { className: 'dsc-project-list' },
          (allProjects ? workspaces.items : workspaces.items.slice(0, PROJECT_LIMIT)).map(projectRow))),
        h('section', null, ...recent list...))
```

Sync the archive checkbox to the host store:

```js
const setArchivedFilter = mode => {
  view?.actions?.setArchivedFilter(mode);
  setShowArchived(mode !== 'default');
};

h('label', { className: 'dsc-archive-toggle' },
  h('input', {
    type: 'checkbox',
    checked: archivedFilter !== 'default',
    onChange: e => setArchivedFilter(e.target.checked ? 'show' : 'default'),
  }),
  '显示已归档对话')
```

#### Reason

This makes the new menu state actually affect the rendered tree and prevents a second archive-preference truth.

#### Risk

- In flat mode, pinned rows are part of the single list; do not also render the “置顶” section or the same session appears twice.
- Manual order arrays may be missing new sessions or contain archived sessions; fall back to recency and filter with `visible` before rendering.
- Project sorting currently includes pinned sessions in projects; manual mode must still respect the user's explicit order, including pinned rows.
- The archive checkbox is used by existing tests; retain its handler and label.

#### Verification

- `workspace` mode shows projects; `flat` mode shows one list.
- `updated` mode re-sorts when a session's `updatedAt` changes; `manual` mode ignores recency and follows saved order.
- `default` hides archived; `show` displays them; `only` displays only archived.
- Checkbox and menu agree after either changes.
- Search still returns one row per session.

---

### Step 4: Add session drag reordering in manual mode

#### Target

- File: `src/client.js`
- Function: `makeWorkspaceTree`
- Component: `row()`

#### Current Behavior

Session rows have context-menu and action handlers but no drag handlers.

#### Change

Add state:

```js
const [sessionDrag, setSessionDrag] = useState(null);
const sessionDropCommitted = useRef(false);
```

Add a pure helper above `makeWorkspaceTree`:

```js
// 手动排序落点：复用当前项目渲染顺序；anchor 省略表示追加。
function sessionDropTarget(items, sourceId, targetId, half) {
  const ids = items.map(item => item.sessionId);
  const sourceIndex = ids.indexOf(sourceId);
  const targetIndex = ids.indexOf(targetId);
  if (sourceIndex === -1 || targetIndex === -1 || sourceId === targetId) return { move: false };
  const anchor = half === 'before' ? ids[targetIndex] : ids[targetIndex + 1];
  if (anchor === ids[sourceIndex + 1]) return { move: false };
  if (anchor === undefined && sourceIndex === ids.length - 1) return { move: false };
  return { move: true, anchor };
}
```

Add drag props to `row()` only when manual mode and inside a project:

```js
const sessionDragProps = manual && s.workspaceId
  ? {
      draggable: !archived.has(s.sessionId),
      onDragStart: event => {
        sessionDropCommitted.current = false;
        setSessionDrag({
          workspaceId: s.workspaceId,
          sessionId: s.sessionId,
          over: null,
        });
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', s.sessionId);
      },
      onDragOver: event => {
        if (!sessionDrag
          || sessionDrag.workspaceId !== s.workspaceId
          || sessionDrag.sessionId === s.sessionId) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = 'move';
        const box = event.currentTarget.getBoundingClientRect();
        const half = event.clientY < box.top + box.height / 2 ? 'before' : 'after';
        setSessionDrag(current => current === null
          ? current
          : { ...current, over: { id: s.sessionId, half } });
      },
      onDragLeave: event => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        setSessionDrag(current => current?.over?.id === s.sessionId
          ? { ...current, over: null }
          : current);
      },
      onDrop: event => {
        event.preventDefault();
        event.stopPropagation();
        if (!sessionDrag || sessionDropCommitted.current) return;
        const half = sessionDrag.over?.id === s.sessionId ? sessionDrag.over.half : 'after';
        const order = sessionOrderFor(sessionDrag.workspaceId);
        const target = sessionDropTarget(order, sessionDrag.workspaceId, sessionDrag.sessionId, s.sessionId, half);
        sessionDropCommitted.current = true;
        const drag = sessionDrag;
        setSessionDrag(null);
        if (!target.move) return;
        run(() => ctx.workspaces.insertSessionBefore(drag.workspaceId, drag.sessionId, target.anchor));
      },
      onDragEnd: () => {
        setSessionDrag(null);
        sessionDropCommitted.current = false;
      },
    }
  : {};
```

Apply to the row root:

```js
h('div', {
  key: s.sessionId,
  className: 'dsc-thread' + (activeClass) + (archivedClass) + (pinnedClass),
  'data-session-drop-before': sessionDrag?.over?.id === s.sessionId && sessionDrag.over.half === 'before' ? '' : undefined,
  'data-session-drop-after': sessionDrag?.over?.id === s.sessionId && sessionDrag.over.half === 'after' ? '' : undefined,
  ...sessionDragProps,
  ...existing handlers
}, ...)
```

Add `workspaceId` to the session objects so the row knows its project:

```js
.map(s => ({
  ...s,
  sessionId: s.id,
  title: s.title || s.displayTitle,
  workspaceId: memberships.get(s.id)?.[0]?.workspaceId,
}))
```

Add CSS:

```css
.dsc-thread[data-session-drop-before]::before,
.dsc-thread[data-session-drop-after]::after {
  content: '';
  position: absolute;
  z-index: 1;
  left: 8px;
  right: 8px;
  height: 2px;
  border-radius: 1px;
  background: var(--cx-accent);
  pointer-events: none;
}
.dsc-thread[data-session-drop-before]::before { top: -1px; }
.dsc-thread[data-session-drop-after]::after { bottom: -1px; }
```

#### Reason

Manual sorting is not usable without session drag. This reuses the host's durable `insertSessionBefore` action.

#### Risk

- Project drag and session drag both use HTML5 drag. Session drag must not bubble into the project section and trigger `insertBefore`.
- The row may be rendered in the pinned section and project list; only project-list rows should be draggable.
- `stopPropagation` in `onDragStart` / `onDrop` is needed to keep project drag isolated.
- The drop anchor must be the session id before/after, not the row index; the host service validates membership and anchor.
- Archived rows must not be draggable.

#### Verification

- Manual mode: drag session A below B; `insertSessionBefore(workspaceId, A, nextIdAfterB)` called once; list reorders.
- Drag session within pinned block only; cannot drop into ordinary block.
- Drag archived row: no drag start.
- Project drag still works and does not call `insertSessionBefore`.
- Reload: host store order persists; UI follows.

---

### Step 5: Align the back-to-bottom button with the composer

#### Target

- File: `src/style.css`
- Selectors:
  - back-to-bottom button and its slot
  - composer visual width variable

#### Current Behavior

The host button uses `--dsh-chat-content-width`, not the plugin's measured `--dsc-composer-visual-width`, so it sits too far right.

#### Change

Add a public-anchor rule:

```css
/* 回到底部按钮沿用宿主节点与点击；只把横向锚点改为插件输入卡宽度。 */
body[data-dsh-codex-style]
  [data-conversation-scroll] :has(> button[aria-label="回到底部"]) {
  justify-content: center;
  padding-right: 0;
}
body[data-dsh-codex-style]
  [data-conversation-scroll] :has(> button[aria-label="回到底部"]) > button {
  transform: translateX(calc(var(--dsc-composer-visual-width, 0px) / 2 - 17px));
}
```

If localized labels are a concern, add the same rule for English:

```css
:is([aria-label="回到底部"], [aria-label="Back to bottom"])
```

Prefer a wrapper rule that does not depend on the label at all if the parent has a stable public attribute; otherwise document the two labels.

Do not change vertical positioning; keep `bottom: calc(var(--dsh-composer-height, 152px) + 16px)`.

#### Reason

This places the control within the input card's horizontal band and matches the reference.

#### Risk

- `:has()` support is available in DSH's Chromium, but keep a safe fallback where the button remains right-aligned.
- `transform` may create a stacking context; verify it stays below the composer and above transcript chrome.
- The expression assumes a 34px button; if the host changes size, the center offset will drift.
- Localized `aria-label` may differ; the rule should cover at least zh/en.

#### Verification

Browser at 1280×900 and 1600×1000:

- one-line composer: button center is within 1px of `composer.right - 17px`;
- multi-line composer: same;
- Todo expanded: same horizontal anchor, vertical gap preserved;
- narrow viewport: button stays inside the viewport and does not overlap the composer.

---

### Step 6: Reduce active session title weight

#### Target

- File: `src/style.css`
- Selector: `.dsc-thread.is-active .dsc-thread-title`, `.dsc-thread.is-active .dsc-thread-title-text`

#### Current Behavior

`font-weight: 600`.

#### Change

```css
.dsc-thread.is-active .dsc-thread-title,
.dsc-thread.is-active .dsc-thread-title-text {
  font-weight: 500;
  color: var(--cx-text);
}
```

#### Reason

Matches the reference's subtle emphasis without turning the row into a heavy bold label.

#### Risk

- `500` may not exist in the bundled font; the browser will synthesize or snap. Verify computed weight and visual width.
- Some platforms render `500` as `400`; if so, use `font-synthesis-weight: none` or accept the native fallback after visual comparison.
- The selector also affects recent/search rows; verify they remain consistent.

#### Verification

- Computed active title weight is `500` in Chromium.
- Inactive rows remain inherited/400.
- No row height change or ellipsis regression.
- Compare project, recent, and search active rows.

---

### Step 7: Build, run tests, and perform browser regression

#### Target

- Build: `npm run build`
- Tests: `npm test`
- Browser: existing Playwright/Chromium harness

#### Change

No production code. Update tests from Steps 1–6.

#### Verification

Run:

```bash
npm run build
npm test
```

Expected:

- build succeeds;
- all tests pass.

Browser:

- view-options root and both submenus;
- grouped/flat rendering;
- updated/manual ordering;
- archive filter tri-state;
- session drag and reload persistence;
- back-to-bottom geometry;
- active title weight;
- light/dark;
- reduced motion.

---

## 4. Changed Files Tracking

Actual modifications made during execution:

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-08-native-sidebar-options-implementation-plan.md` | Add | Formal execution plan; later updated with actual changed-file tracking |
| `scripts/test-sidebar-recents.mjs` | Modify | Added host view-store fixture and `insertSessionBefore` spy; added view-options store test, flat grouping test, manual-order test, and session drag test; passed `view` into tree renders |
| `src/chrome.js` | Modify | Added `workspaceViewStore` accessor, subscribed to host store, added “视图选项” header button and root/organize/order popovers, passed `view` snapshot into `WorkspaceTree` |
| `src/client.js` | Modify | Added `sessionDropTarget`; accepted `view`; consumed `groupBy`/`orderBy`/`archivedFilter`; added flat list branch; manual-order sorting; session drag handlers; `data-group-by`, session drop markers; synced archive checkbox to host store |
| `src/style.css` | Modify | Added view-option menu styles, session drop-marker lines, back-to-bottom horizontal alignment, and reduced active title weight 600 → 500 |
| `scripts/test-theme.mjs` | Modify | Added generated-CSS assertions for weight 500, back-to-bottom anchor, session drop markers, and view-option styles |
| `lib/client.js` | Modify (generated) | Rebuilt via `npm run build` after source changes |

---

## 5. Verification Checklist

### Main flow

- [ ] View options button opens root menu.
- [ ] “整理侧边栏” shows “分项目显示 / 合并显示”.
- [ ] “聊天排序方式” shows “最近更新 / 手动排序”.
- [ ] Selecting an option updates the host store and the check mark.
- [ ] Flat mode renders a single session list.
- [ ] Manual mode allows session drag and persists order.
- [ ] Back-to-bottom button aligns with the composer.
- [ ] Active title weight is 500.

### Related flow

- [ ] Project drag still uses `insertBefore` and is not triggered by session drag.
- [ ] Pinned sessions appear once in flat mode and remain in projects in grouped mode.
- [ ] Archive filter and checkbox stay in sync.
- [ ] Search still shows one result per session.
- [ ] Hover cards, pin/archive actions, running/pending/completed indicators unchanged.
- [ ] Sidebar collapsed preview still shows the menu and tree.
- [ ] Light and dark themes both render correctly.
- [ ] Reduced motion has no new animations.

### Edge cases

- [ ] No `sidebar.workspaces` store: button hidden, existing tree works.
- [ ] Store appears after plugin mount: button appears when available.
- [ ] Fewer than two sessions: drag is a no-op.
- [ ] Drag session onto itself: no call.
- [ ] Drag session to the end: `insertSessionBefore` called with `undefined` anchor.
- [ ] Drag archived session: no drag start.
- [ ] Manual order missing new session: falls back to recency and appends.
- [ ] Flat mode with pinned sessions: no duplicate row.
- [ ] Back-to-bottom button with multi-line input, Todo expanded, narrow viewport.
- [ ] English label `Back to bottom` positioning.
- [ ] Active title weight on project, recent, search rows.

### Test

- [ ] `npm run build`
- [ ] `npm test`
- [ ] `node --test scripts/test-sidebar-recents.mjs scripts/test-theme.mjs`
- [ ] Browser geometry and computed-style checks.

### Build

- [ ] `npm run build` exits 0.
- [ ] `lib/client.js` contains the new CSS and JS.

### Lint

- [ ] No lint script exists in `package.json`; if added, run it.
- [ ] No new lint violations in modified files.

### Typecheck

- [ ] No typecheck script exists in `package.json`; if added, run it.
- [ ] `npm run build` validates bundle syntax.
