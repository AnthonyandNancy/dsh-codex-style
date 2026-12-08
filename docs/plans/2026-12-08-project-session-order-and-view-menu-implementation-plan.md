# Project Session Order and View Menu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make project sessions follow the selected order, allow the same drag-to-reorder behavior as native DSH, and render the project toolbar view menu with native card radius and right-opening submenus.

**Architecture:** Keep the host `sidebar.workspaces` view store as the single owner of `orderBy` and `sessionOrderByAccount`. Derive one complete project order from the workspace membership, reconcile it with the persisted manual order, use that same order for rendering and drop anchors, persist successful drags through the existing `view.actions.setSessionOrder`, and keep the host `insertSessionBefore` call as the durable membership write. Reuse the existing `Popover`, `Option`, `Icon`, and `workspaceViewStore`; only add placement modes and a scoped menu class.

**Tech Stack:** JavaScript client bundle (`src/client.js`, `src/chrome.js`), CSS (`src/style.css`), Cordis client slots/stores, React `createElement`, Node test runner (`node --test`), VM fixtures, and Playwright/Chromium against the installed DSH host.

## Global Constraints

- Only files in §4 may be modified. Any additional file requires a Plan Adjustment and approval before editing.
- Do not add dependencies, persistence keys, host services, or a second grouping/order state.
- Do not modify DSH host source, `src/host.mjs`, `cordis.patch.yml`, `package.json`, locale files, navigation, conversation body, skills, image annotations, or unrelated styles.
- Reuse the host `sidebar.workspaces` store handle and its existing actions; never create a competing order store.
- Reuse `ctx.workspaces.insertSessionBefore(workspaceId, sessionId, beforeSessionId?)`; do not change host account semantics.
- Preserve the existing project drag-and-drop, pins, archive behavior, search, hover cards, row status, and workspace pagination.
- Preserve existing project membership semantics: a Session may appear in more than one project; only the active project account is reordered.
- Keep root menus below the trigger and align their trailing edge to the trigger; child page menus open from the parent item's inline-end side, matching the supplied references.
- `lib/client.js` is generated. Edit `src/*`, then run `npm run build`; never hand-edit the generated file.
- Preserve line endings per file: `src/client.js`, `src/chrome.js`, `src/style.css`, `scripts/test-sidebar-recents.mjs`, and `scripts/test-theme.mjs` are LF.
- Follow the existing style: `h()` factories, Chinese behavior comments, plugin-owned `dsc-*` classes, and host `aria-*` anchors.
- Do not commit, tag, publish, or push; implementation ends with a verified working tree and report.
- No version bump, changelog rewrite, README change, npm publish, or release packaging.
- No redesign of unrelated menus, sidebar chrome, rail, conversation header, or settings.

---

# Implementation Plan

## 1. Goal

### Modification goal

1. In grouped sidebar mode, project rows follow the selected “聊天排序方式”:
   - “最近更新” orders by pinned state and recency.
   - “手动排序” follows the persisted per-project manual order.
2. A project Session can be dragged directly in either order mode, matching native DSH:
   - Drop reorders the rows immediately.
   - The first successful drop switches the host view store to `manual`.
   - The resulting order survives remount and reload.
3. The project toolbar “视图选项” menu matches the supplied native references:
   - Root menu opens below the trigger, aligned to its trailing edge.
   - “整理侧边栏” and “聊天排序方式” child menus open toward the inline-end side.
   - The menu card uses the native large radius instead of the current 14px radius.

### Not included

- No new grouping mode, no `workspace-tree` implementation, and no change to flat-list semantics.
- No global session ordering across projects; this plan only persists the owning project's `sessionOrderByAccount` entry.
- No new drag handles, drag previews, animations, or keyboard reorder controls.
- No change to project row dragging (`insertBefore`).
- No change to pin/archive semantics beyond keeping their established leading/trailing positions during reconciliation.
- No redesign of non-view menus (session menu, project menu, settings, model, permission, skills, image annotation).
- No use of private host DOM selectors for menu geometry.

### Success criteria

- Under “最近更新”, dragging a project Session is possible and dropping it changes row order immediately.
- After that drop, the host view store has `orderBy === 'manual'` and a complete `sessionOrderByAccount[workspaceId]` for the active project; other project orders are preserved.
- Under “手动排序”, rendering follows the saved project order; IDs absent from the saved order reconcile as pinned first, then recency, then archived.
- Dragging to the end calculates an omitted anchor; dragging above/below the first/last row calculates the correct neighbor.
- Dragging one Session never starts a project drag and never calls `insertBefore`.
- The project toolbar root menu is trailing-edge aligned and opens below the trigger; its two child menus open on the inline-end side and flip to the other side when the viewport cannot fit them.
- View menu cards use `border-radius: var(--dsw-radius-lg, 16px)`; unrelated `.dsc-menu` consumers remain at their existing radius.
- `npm run build` and `npm test` pass; browser checks confirm geometry, ordering, persistence, light/dark appearance, and keyboard dismissal.

---

## 2. Current Understanding

### 2.1 Current sorting and drag flow

```text
src/client.js apply()
  -> makeSidebarChrome()                           src/chrome.js:338
     -> workspaceViewStore(ctx)                    src/chrome.js:330-336
        -> sidebar.workspaces[0].store.create()
        -> viewSnapshot { groupBy, orderBy, sessionOrderByAccount, archivedFilter }
     -> <Tree view={viewSnapshot} ...>             src/chrome.js:450
        -> makeWorkspaceTree()                     src/client.js:560
           -> useSource(ctx.sessions.list)
           -> useSource(ctx.workspaces.list)
           -> memberships / visible                src/client.js:616-635
           -> groups useMemo                      src/client.js:636-672
           -> row(s)                              src/client.js:730-796
           -> projectRow(w)                       src/client.js:839-899
```

Confirmed facts:

- `memberships` indexes each workspace from `workspaces.items[].sessionIds`; `ordered` starts from `catalog.ids`, filters subagents and blank Sessions, and sorts by `updatedAt` (`src/client.js:616-628`).
- `visible` applies search and archive filters (`src/client.js:631-635`).
- `groups.projects` maps each visible Session into every owning workspace (`src/client.js:636-645`).
- Manual rendering reads only `view.sessionOrderByAccount[workspaceId]`; saved IDs receive a rank and unrecorded IDs fall back to recency (`src/client.js:646-660`).
- Automatic rendering sorts pinned first and then by recency (`src/client.js:661-669`).
- Session dragging is created only when `manual` is true (`src/client.js:738`).
- A successful Session drop calls only `ctx.workspaces.insertSessionBefore(...)` (`src/client.js:760-771`).
- That host method mutates the workspace account order and returns the updated workspace, but the plugin's manual render does not read that returned order.
- The native host browser writes drag results through `actions.setSessionOrder(accountKey, nextOrder, activeSessionOrders)` and switches to manual on drag; it does not make drag availability depend on the current order mode.

### 2.2 Current menu flow

```text
src/client.js Popover()
  -> useLayoutEffect(place)                        src/client.js:181-214
  -> placement 'bottom': left = clamp(box.right - width)
  -> placement 'right': left = box.right + 6, top = box.top - 4
  -> placement 'top-start': left = box.left
src/chrome.js viewMenuPanel()
  -> root Popover placement 'bottom'               src/chrome.js:428
  -> organize Popover placement 'bottom'           src/chrome.js:422
  -> order Popover placement 'bottom'              src/chrome.js:425
src/style.css .dsc-menu
  -> border-radius: 14px                           src/style.css:389
```

Confirmed facts:

- Every view-menu level currently uses `placement:'bottom'`, so child menus are not anchored to their parent row and open left-aligned beneath the toolbar trigger.
- Native DSH uses a root menu aligned to the trigger and a side child menu placed 4px from the parent card, with a left-side fallback when there is not enough room.
- Native card radius is `--dsw-radius-lg` (16px in the inspected host theme).
- `.dsc-menu` is shared by session, project, settings, model, permission, and other menus; changing it globally would create unrelated regressions.
- `Popover` already handles viewport clamping, resize/scroll repositioning, outside click, Escape, focus, and `extraRoots`.

### 2.3 Confirmed impact scope

Directly impacted:

- `src/client.js`
- `src/chrome.js`
- `src/style.css`
- `scripts/test-sidebar-recents.mjs`
- `scripts/test-theme.mjs`
- `lib/client.js` (generated by build only)

Checked and not requiring changes:

- `src/host.mjs`, `cordis.patch.yml`, `package.json`: no host registration, dependency, or metadata change.
- `src/navigation.js`, `src/navigation.css`: navigation rail and desktop window controls are unrelated.
- `src/body.js`, `src/body.css`, `src/header.js`, `src/header.css`: conversation body/header are unrelated.
- `src/skills.js`, `src/skills.css`: skills page has its own `Popover` consumer.
- `src/sidebar-pins.js`: navigation pins, not Session pin state.
- `src/image-annotations*`: attachment annotation drag/floating UI has separate state.
- DSH host source: read-only reference only.

### 2.4 Requirement/code discrepancies to preserve explicitly

- The user's text says “本插件是在左侧”; the supplied figure 5 shows the desired child menu opening to the right of the parent menu. This plan treats the text as a description of the current defect and implements the reference direction: root menu remains below with trailing-edge alignment, child menus open inline-end. If the operator intended “keep opening left,” that is a requirement conflict and must be resolved before Step 3 rather than changed silently.
- Native DSH permits drag in both order modes and switches to manual after a successful drag. The current plugin restricts dragging to manual mode; this plan follows native behavior because the confirmed requirement says project Sessions should be draggable “跟原来 dsh 一样”.
- Native DSH reconciles manual order from the complete account membership, not only currently rendered rows. The plugin currently ranks only visible/rendered rows; this plan fixes that mismatch without changing requirement semantics.

---

## 3. Implementation Steps

### Step 1

#### Target

- File: `scripts/test-sidebar-recents.mjs`
- Fixture: `fixture(input)`, `viewActions`, the default `onSessionOrder` callback
- Tests: the existing manual-order and drag tests plus new regressions for updated-mode drag, complete persistence, reconciliation, append, and pinned partitions

#### Current Behavior

- The fixture exposes `viewActions.setSessionOrder` but no callback recorder for the tree's future `onSessionOrder` prop.
- The current drag test starts in manual mode and asserts only `insertSessionBefore`.
- There is no regression proving that drag starts in `updated` mode, writes the view store, preserves other account orders, appends with an omitted anchor, or persists members beyond the five-row render limit.
- Tests use `Promise.resolve()` chains even though `run()` wraps an async host call; this is timing-sensitive.

#### Change

This is the red-test step: add these regressions before changing production code. Add a deterministic settle helper immediately after the imports:

```js
const settle = () => new Promise(resolve => setTimeout(resolve, 0));
```

Extend the fixture's records and make `setSessionOrder` behave like the host action:

```js
  const inserted = [], sessionInserted = [], sessionOrders = [];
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
      view.sessionOrderByAccount = mode === 'manual'
        ? Object.fromEntries(Object.entries(initialOrders).map(([key, order]) => [key, [...order]]))
        : {};
      view.orderBy = mode;
    },
    setArchivedFilter(mode) { view.archivedFilter = mode; },
    setSessionOrder(accountKey, order, initialOrders = {}) {
      view.sessionOrderByAccount = Object.fromEntries(
        Object.entries(initialOrders).map(([key, entries]) => [key, [...entries]])
      );
      view.orderBy = 'manual';
      view.sessionOrderByAccount[accountKey] = [...order];
    }
  };
```

Add the default callback that the tree will receive. This mirrors the production seam: `WorkspaceTree` calls the synchronous order writer only after the host membership write resolves.

```js
  const activeOrders = [];
  const onSessionOrder = (accountKey, order, initialOrders = {}) => {
    sessionOrders.push([
      accountKey,
      [...order],
      Object.keys(initialOrders).sort()
    ]);
    viewActions.setSessionOrder(accountKey, order, initialOrders);
  };
  const onActiveOrders = orders => {
    activeOrders.push(Object.fromEntries(
      Object.entries(orders).map(([key, order]) => [key, [...order]])
    ));
  };
```

Render with that callback unless a test overrides it:

```js
  const Tree = plugin.fixture.makeWorkspaceTree(ctx, completions, { show() {} });
  return {
    catalog, workspaces, opened, status, completions, inserted, sessionInserted,
    sessionOrders, activeOrders,
    view, viewActions,
    render: props => { cursor = 0; return Tree({ onSessionOrder, onActiveOrders, ...(props || {}) }); }
  };
```

Replace the existing `dragging a session calls insertSessionBefore with the workspace and anchor` test with this regression. The test names the new tree prop `onSessionOrder` before it exists; that is intentional red coverage for Step 2.

```js
test('dragging a session in updated mode switches to manual and persists the complete order', async () => {
  const f = await fixture();
  f.view.sessionOrderByAccount = { two: ['b', 'a'] };
  let tree = f.render({ view: f.view });
  openProject(tree, 'two');
  tree = f.render({ view: f.view });
  const projectRows = all(project(tree, 'two'), byClass('dsc-thread'));
  assert.deepEqual(projectRows.map(node => node.props.key), ['b', 'a']);
  const source = projectRows[1];
  assert.equal(source.props.draggable, true, 'drag is available without manual mode');
  source.props.onDragStart({
    dataTransfer: { effectAllowed: 'move', setData() {} },
    preventDefault() {}, stopPropagation() {}
  });
  tree = f.render({ view: f.view });
  const target = all(project(tree, 'two'), byClass('dsc-thread'))[0];
  target.props.onDragOver({
    preventDefault() {}, stopPropagation() {},
    clientY: 1,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  tree = f.render({ view: f.view });
  const dropTarget = all(project(tree, 'two'), byClass('dsc-thread'))[0];
  dropTarget.props.onDrop({
    preventDefault() {}, stopPropagation() {},
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  await settle();
  assert.deepEqual(f.sessionInserted, [['two', 'a', 'b']]);
  assert.equal(f.view.orderBy, 'manual');
  assert.deepEqual(f.view.sessionOrderByAccount.one, ['p', 'a'], 'other account orders survive');
  assert.deepEqual(f.view.sessionOrderByAccount.two, ['a', 'b']);
  assert.deepEqual(f.sessionOrders, [['two', ['a', 'b'], ['one', 'two']]]);
});
```

Add a regression proving the complete active order is reported for the manual-mode baseline:

```js
test('renders complete per-project orders for manual-mode initialization', async () => {
  const f = await fixture();
  f.render({ view: f.view });
  const latest = f.activeOrders.at(-1);
  assert.deepEqual(latest.one, ['p', 'a', 'archived'], 'complete membership includes hidden archives');
  assert.deepEqual(latest.two, ['b', 'a']);
});
```

Add an append regression:

```js
test('dragging the first session below the last appends with an omitted anchor', async () => {
  const f = await fixture();
  let tree = f.render({ view: f.view });
  openProject(tree, 'two');
  tree = f.render({ view: f.view });
  const rows = all(project(tree, 'two'), byClass('dsc-thread'));
  rows[0].props.onDragStart({
    dataTransfer: { effectAllowed: 'move', setData() {} },
    preventDefault() {}, stopPropagation() {}
  });
  tree = f.render({ view: f.view });
  const target = all(project(tree, 'two'), byClass('dsc-thread'))[1];
  target.props.onDragOver({
    preventDefault() {}, stopPropagation() {},
    clientY: 29,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  tree = f.render({ view: f.view });
  const dropTarget = all(project(tree, 'two'), byClass('dsc-thread'))[1];
  dropTarget.props.onDrop({
    preventDefault() {}, stopPropagation() {},
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  await settle();
  assert.deepEqual(f.sessionInserted, [['two', 'b', undefined]]);
  assert.deepEqual(f.view.sessionOrderByAccount.two, ['a', 'b']);
});
```

Add a complete-membership regression that proves the five-row display limit does not truncate persistence:

```js
test('dragging a visually truncated project persists every workspace member', async () => {
  const sessions = Array.from({ length: 7 }, (_, index) => ({
    id: `s${index + 1}`,
    title: `Session ${index + 1}`,
    updatedAt: 100 - index
  }));
  const f = await fixture({
    sessions,
    workspaces: {
      items: [{ workspaceId: 'many', title: 'Many', sessionIds: sessions.map(row => row.id) }],
      archivedSessionIds: [],
      pinnedSessionIds: []
    }
  });
  let tree = f.render({ view: f.view });
  openProject(tree, 'many');
  tree = f.render({ view: f.view });
  const rows = all(project(tree, 'many'), byClass('dsc-thread'));
  assert.equal(rows.length, 5, 'the UI still paginates at five rows');
  rows[0].props.onDragStart({
    dataTransfer: { effectAllowed: 'move', setData() {} },
    preventDefault() {}, stopPropagation() {}
  });
  tree = f.render({ view: f.view });
  const lastRendered = all(project(tree, 'many'), byClass('dsc-thread'))[4];
  lastRendered.props.onDragOver({
    preventDefault() {}, stopPropagation() {},
    clientY: 29,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  tree = f.render({ view: f.view });
  const dropTarget = all(project(tree, 'many'), byClass('dsc-thread'))[4];
  dropTarget.props.onDrop({
    preventDefault() {}, stopPropagation() {},
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  await settle();
  assert.deepEqual(f.sessionInserted, [['many', 's1', 's6']]);
  assert.deepEqual(f.view.sessionOrderByAccount.many, ['s2', 's3', 's4', 's5', 's1', 's6', 's7']);
  assert.deepEqual(f.sessionOrders[0][2], ['many']);
});
```

Add a reconciliation test for unrecorded members:

```js
test('manual order inserts unrecorded members as pinned, recency, then archived', async () => {
  const f = await fixture();
  f.view.orderBy = 'manual';
  f.view.sessionOrderByAccount = {};
  f.view.archivedFilter = 'show';
  openProject(f.render({ view: f.view }), 'one');
  assert.deepEqual(ids(project(f.render({ view: f.view }), 'one')), ['p', 'a', 'archived']);
});
```

Add a test for incompatible pinned partitions:

```js
test('a session drag cannot target a row in the other pinned partition', async () => {
  const f = await fixture();
  let tree = f.render({ view: f.view });
  openProject(tree, 'one');
  tree = f.render({ view: f.view });
  const rows = all(project(tree, 'one'), byClass('dsc-thread'));
  const pinnedRow = rows.find(node => node.props.key === 'p');
  const ordinaryRow = rows.find(node => node.props.key === 'a');
  pinnedRow.props.onDragStart({
    dataTransfer: { effectAllowed: 'move', setData() {} },
    preventDefault() {}, stopPropagation() {}
  });
  tree = f.render({ view: f.view });
  const target = all(project(tree, 'one'), byClass('dsc-thread'))
    .find(node => node.props.key === 'a');
  let prevented = 0;
  target.props.onDragOver({
    preventDefault() { prevented += 1 }, stopPropagation() {},
    clientY: 1,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  target.props.onDrop({
    preventDefault() {}, stopPropagation() {},
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  await settle();
  assert.equal(prevented, 0, 'cross-partition target rejects the drag');
  assert.equal(target.props['data-session-drop-before'], undefined);
  assert.equal(ordinaryRow.props.draggable, true);
  assert.deepEqual(f.sessionInserted, []);
  assert.deepEqual(f.sessionOrders, []);
});
```

#### Reason

These tests make the user-visible ordering, the store write, the complete-membership rule, append behavior, and pinned partitioning executable before implementation. They also expose the current defects: no drag in updated mode, no store write, and order derived from the truncated visible list.

#### Risk

- The VM React fixture flattens children and does not run effects; assert props directly and use `settle()` after the async host call.
- The default project `one` has two visible ordinary rows (`p` is pinned, `a` is ordinary, `archived` is hidden), so cross-partition behavior is tested there. Reordering uses project `two` (`b`, `a`), where both rows share the ordinary partition.
- The fixture's `workspaces` input replaces the default data completely; the seven-member test must supply `archivedSessionIds` and `pinnedSessionIds` explicitly.
- `f.view.archivedFilter = 'show'` only bypasses the tree's view-store archive filter; the fixture's separate `showArchived` state stays false, and the derived `archivedFilter` prefers the view value, so the archived row is visible for the reconciliation test.
- These tests intentionally fail before Step 2; do not treat expected red tests as an implementation failure.

#### Verification

Run:

```bash
DSH_RECENTS_BUNDLE=lib/client.js node --test scripts/test-sidebar-recents.mjs
```

Expected before implementation: the new assertions fail at drag availability, store callback, append, and reconciliation. Existing unrelated sidebar tests remain green.

---

### Step 2

#### Target

- File: `src/client.js`
- New pure helpers above `makeWorkspaceTree`: `sortProjectMembers`, `sessionDropOrder`
- Function: `makeWorkspaceTree`; memos `projectMembers`, `activeProjectOrders`, `visibleIds`; `groups`; `row`; `projectRow`
- File: `src/chrome.js`
- Function: `SidebarChrome`; props passed to `Tree`

#### Current Behavior

- `groups.projects` starts from `visible`, so archived visibility, search, and the five-row render limit influence the order used for drag anchors.
- Manual mode only ranks IDs already present in `sessionOrderByAccount`; unrecorded IDs are appended by recency.
- The drag handler records only workspace and session identity; it does not record the pinned partition.
- A successful drop calls only `ctx.workspaces.insertSessionBefore(...)`.
- `WorkspaceTree` receives only the `view` snapshot, not the store instance, so it cannot call `view.actions.setSessionOrder` directly.
- Session drag is limited to `manual` mode and is attached to every row with a workspace, including recent/flat/search surfaces.

#### Change

Add these helpers above `makeWorkspaceTree`:

```js
// Manual order follows the persisted account order, then inserts new members by
// pinned partition, recency, and archive state. Automatic order keeps pinned
// members first. Both operate on complete membership so the five-row display
// limit never truncates a saved order.
function sortProjectMembers(members, savedOrder, pinnedOrder, archived, updatedAtOf, manual) {
  if (!manual) {
    return [...members].sort((a, b) => {
      const aPinned = !archived.has(a.sessionId) && pinnedOrder.has(a.sessionId);
      const bPinned = !archived.has(b.sessionId) && pinnedOrder.has(b.sessionId);
      if (aPinned !== bPinned) return aPinned ? -1 : 1;
      if (aPinned && bPinned) return pinnedOrder.get(a.sessionId) - pinnedOrder.get(b.sessionId);
      return updatedAtOf(b) - updatedAtOf(a);
    });
  }
  const byId = new Map(members.map(session => [session.sessionId, session]));
  const included = new Set();
  const ordered = [];
  for (const id of savedOrder ?? []) {
    const session = byId.get(id);
    if (!session || included.has(id)) continue;
    ordered.push(session);
    included.add(id);
  }
  const append = (filter, compare) => {
    const next = members.filter(session =>
      !included.has(session.sessionId) && filter(session));
    if (compare) next.sort(compare);
    for (const session of next) {
      ordered.push(session);
      included.add(session.sessionId);
    }
  };
  append(session => !archived.has(session.sessionId) && pinnedOrder.has(session.sessionId),
    (a, b) => pinnedOrder.get(a.sessionId) - pinnedOrder.get(b.sessionId));
  append(session => !archived.has(session.sessionId), (a, b) => updatedAtOf(b) - updatedAtOf(a));
  append(session => archived.has(session.sessionId), (a, b) => updatedAtOf(b) - updatedAtOf(a));
  return ordered;
}

// Compute the next complete order without removing members hidden by the
// five-row display limit or the current archived filter.
function sessionDropOrder(order, sourceId, targetId, half) {
  const ids = order.map(session => session.sessionId);
  const sourceIndex = ids.indexOf(sourceId);
  const targetIndex = ids.indexOf(targetId);
  if (sourceIndex === -1 || targetIndex === -1 || sourceId === targetId) return null;
  const next = ids.filter(id => id !== sourceId);
  const targetAfterRemoval = next.indexOf(targetId);
  if (targetAfterRemoval === -1) return null;
  next.splice(targetAfterRemoval + (half === 'after' ? 1 : 0), 0, sourceId);
  return next;
}
```

`sortProjectMembers` intentionally appends in three passes. For the manual path, this preserves the native rule: saved members keep their relative order; new pinned members lead in global pin order; new ordinary members follow by recency; new archived members trail by recency. `projectMembers` preserves the host account's membership order as the base for deterministic ties.

Remove the existing `sessionDropTarget` helper; it is replaced by `sessionDropOrder`. Do not change `projectDropTarget`.

Add complete-membership memos after `visible`:

```js
    const visibleIds = useMemo(() => new Set(visible.map(session => session.sessionId)), [visible]);
    const projectMembers = useMemo(() => {
      const index = new Map();
      for (const workspace of workspaces.items) {
        const members = workspace.sessionIds
          .map(id => catalog.byId[id])
          .filter(session => session && session.origin !== 'subagent' && !session.blank)
          .map(session => ({
            ...session,
            sessionId: session.id,
            title: session.title || session.displayTitle,
            workspaceId: workspace.workspaceId
          }));
        index.set(workspace.workspaceId, members);
      }
      return index;
    }, [catalog.byId, workspaces.items]);
    const activeProjectOrders = useMemo(() => {
      const orders = new Map();
      const pinnedOrder = new Map(workspaces.pinnedSessionIds.map((id, index) => [id, index]));
      for (const [workspaceId, members] of projectMembers) {
        const saved = view?.sessionOrderByAccount?.[workspaceId];
        orders.set(workspaceId, sortProjectMembers(
          members, saved, pinnedOrder, archived, sessionUpdatedAt, manual
        ));
      }
      return orders;
    }, [projectMembers, view?.sessionOrderByAccount, workspaces.pinnedSessionIds, archived, manual]);
```

Replace `groups` with the complete-order projection:

```js
    const groups = useMemo(() => {
      const projects = new Map(), pins = [];
      for (const session of visible) if (pinned.has(session.sessionId)) pins.push(session);
      for (const workspace of workspaces.items) {
        const ordered = activeProjectOrders.get(workspace.workspaceId) ?? [];
        projects.set(workspace.workspaceId, ordered.filter(session => visibleIds.has(session.sessionId)));
      }
      return { projects, pins };
    }, [visible, visibleIds, pinned, workspaces.items, activeProjectOrders]);
```

Change `row` to accept a project scope. Only project children receive drag props; recent, pinned, search, and flat rows remain non-draggable because their reorder account is not defined by this requirement:

```js
    const row = (s, rowActive = active, reorderWorkspaceId = null) => {
```

Replace the drag prop block with:

```js
      const sessionDragProps = reorderWorkspaceId && typeof onSessionOrder === 'function' ? {
        draggable: !archived.has(s.sessionId),
        onDragStart: event => {
          event.stopPropagation();
          sessionDropCommitted.current = false;
          setSessionDrag({
            workspaceId: reorderWorkspaceId,
            sessionId: s.sessionId,
            pinned: pinned.has(s.sessionId),
            over: null
          });
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', s.sessionId);
        },
        onDragOver: event => {
          if (!sessionDrag || sessionDrag.workspaceId !== reorderWorkspaceId) return;
          if (sessionDrag.sessionId === s.sessionId
            || sessionDrag.pinned !== pinned.has(s.sessionId)) {
            setSessionDrag(current => current?.over ? { ...current, over: null } : current);
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer.dropEffect = 'move';
          const box = event.currentTarget.getBoundingClientRect();
          const half = event.clientY < box.top + box.height / 2 ? 'before' : 'after';
          setSessionDrag(current => current === null ? current : { ...current, over: { id: s.sessionId, half } });
        },
        onDragLeave: event => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          setSessionDrag(current => current?.over?.id === s.sessionId ? { ...current, over: null } : current);
        },
        onDrop: event => {
          if (!sessionDrag || sessionDropCommitted.current
            || sessionDrag.workspaceId !== reorderWorkspaceId
            || sessionDrag.pinned !== pinned.has(s.sessionId)) return;
          event.preventDefault();
          event.stopPropagation();
          const half = sessionDrag.over?.id === s.sessionId ? sessionDrag.over.half : 'after';
          const drag = sessionDrag;
          const order = activeProjectOrders.get(reorderWorkspaceId) ?? [];
          const complete = sessionDropOrder(order, drag.sessionId, s.sessionId, half);
          sessionDropCommitted.current = true;
          setSessionDrag(null);
          if (complete === null) return;
          const current = order.map(row => row.sessionId);
          if (complete.length === current.length && complete.every((id, index) => id === current[index])) return;
          const initialOrders = Object.fromEntries(
            [...activeProjectOrders].map(([workspaceId, rows]) => [
              workspaceId,
              rows.map(row => row.sessionId)
            ])
          );
          const anchor = complete[complete.indexOf(drag.sessionId) + 1];
          run(async () => {
            await ctx.workspaces.insertSessionBefore(reorderWorkspaceId, drag.sessionId, anchor);
            onSessionOrder(reorderWorkspaceId, complete, initialOrders);
          });
        },
        onDragEnd: () => {
          setSessionDrag(null);
          sessionDropCommitted.current = false;
        },
      } : {};
```

Update the project-child call site to pass the owning workspace explicitly:

```js
          ? h(React.Fragment, null, children.slice(0, limit).map(s => row(s, active && projectsOpen && open, w.workspaceId)),
```

Leave all other `row(...)` call sites unchanged. This preserves the confirmed scope: only rows inside a project folder are reorderable.

Add `onSessionOrder` and `onActiveOrders` to the tree props:

```js
  return function WorkspaceTree({
    query = '', tools = true, active = true, onNavigate, renderFactorySlot, useRemoteAccess, view,
    viewAnchor, viewMenuOpen = false, onToggleViewMenu, onSessionOrder, onActiveOrders
  }) {
```

Report the complete active orders to chrome so “手动排序” can seed the host store from the last visible order:

```js
    useEffect(() => {
      if (typeof onActiveOrders !== 'function') return;
      onActiveOrders(Object.fromEntries(
        [...activeProjectOrders].map(([workspaceId, rows]) => [
          workspaceId,
          rows.map(row => row.sessionId)
        ])
      ));
    }, [activeProjectOrders, onActiveOrders]);
```

In `src/chrome.js`, pass the store write callback into the tree. Add it to the existing `Tree` props:

```js
        category === 'home' ? h(Tree, {
          query,
          tools: false,
          active: shown,
          onNavigate: sidebar.hide,
          renderFactorySlot,
          useRemoteAccess,
          view: viewState,
          viewAnchor,
          viewMenuOpen: viewMenu !== null,
          onToggleViewMenu: () => setViewMenu(viewMenu === null ? 'root' : null),
          onSessionOrder: (workspaceId, order, initialOrders) =>
            view.actions.setSessionOrder(workspaceId, order, initialOrders),
          onActiveOrders: orders => setActiveOrders(orders)
        }) : category === 'more' ? ...
```

Do not pass the whole store into the tree and do not create a second order state. The callback is the minimal write seam from the tree to the existing host store.

#### Reason

One complete active order now drives rendering and drop anchors. The tree persists a successful drag through the existing store action after the host membership write succeeds. Project-scoped drag avoids manufacturing a flat/recent ordering account that this requirement does not define. The chrome callback supplies the store write without exposing the store instance to the tree.

#### Risk

- `insertSessionBefore` may reject; the existing `run()` reports it and the view-store write is skipped, preventing UI/account divergence.
- `complete[complete.indexOf(drag.sessionId) + 1]` is `undefined` at the end, which is the host append contract; the append test locks this path.
- `activeProjectOrders` contains complete membership, including hidden archived rows. The `visibleIds` filter keeps rendering behavior unchanged.
- `sortProjectMembers` must sort each append partition (pinned by global pin order, ordinary and archived by recency) before appending. Do not rely on the host account's current order for newly recorded members.
- A Session in multiple projects is reordered only in the account passed to `insertSessionBefore`; it may still appear in another project at that project's position.
- Removing drag from recent/flat/search is intentional scope containment. If a later requirement wants flat-list reordering, that needs a separate account and plan.
- Do not nest `run()`: the tree calls `onSessionOrder` only after `await insertSessionBefore(...)` succeeds inside its own `run()`. The chrome callback writes the synchronous store action without invoking `applyView`/`run` again, so there is one owner for error reporting and no swallowed persistence failure.
- If `onSessionOrder` is unexpectedly absent, drag stays disabled; do not render a draggable row whose result would be discarded.
- The project child call site must pass `w.workspaceId`; leaving `row(s, active && projectsOpen && open)` unchanged would keep drag disabled and the tests would fail.

#### Verification

Run:

```bash
DSH_RECENTS_BUNDLE=lib/client.js node --test scripts/test-sidebar-recents.mjs
```

Expected: all sidebar tests pass, including updated-mode drag, append, complete-membership persistence, reconciliation, and pinned-partition tests.

---

### Step 3

#### Target

- File: `src/chrome.js`
- Function: `SidebarChrome`
- Refs: `viewRootPanel`, `viewChildPanel`, `viewOrganizeAnchor`, `viewOrderAnchor`
- Function: `viewMenuPanel`

#### Current Behavior

- `viewMenu` holds only one value: `root`, `organize`, or `order`.
- Opening a child replaces the root menu; no parent row remains to anchor a true side submenu.
- Every view-menu level uses `placement:'bottom'`, so child menus do not open inline-end.

#### Change

Add refs and chrome state beside the existing `viewAnchor`/`viewMenu` declarations. The root row refs become the child menu anchors; the panel refs keep each portal in the other portal's outside-click/focus boundary:

```js
    const viewRootPanel = useRef(null);
    const viewChildPanel = useRef(null);
    const viewOrganizeAnchor = useRef(null);
    const viewOrderAnchor = useRef(null);
```

Add the baseline state next to the existing `viewMenu` state:

```js
    const [activeOrders, setActiveOrders] = useState({});
```

Replace the `viewMenuPanel` IIFE with this structure:

```js
    const viewMenuPanel = (() => {
      if (!viewMenu || !view) return null;
      const childOpen = viewMenu === 'organize' || viewMenu === 'order';
      const root = h(Popover, {
        anchor: viewAnchor,
        onClose: closeView,
        label: '视图选项',
        width: 240,
        placement: 'bottom-end',
        className: 'dsc-view-menu',
        panelRef: viewRootPanel,
        extraRoots: childOpen ? [viewChildPanel] : []
      },
        h('button', {
          ref: viewOrganizeAnchor,
          type: 'button',
          className: 'dsc-view-option',
          'aria-haspopup': 'menu',
          'aria-expanded': viewMenu === 'organize',
          onClick: () => setViewMenu('organize')
        }, h(Icon, { name: 'folder' }), h('span', null, '整理侧边栏'), h(Icon, { name: 'chevron', size: 14 })),
        h('button', {
          ref: viewOrderAnchor,
          type: 'button',
          className: 'dsc-view-option',
          'aria-haspopup': 'menu',
          'aria-expanded': viewMenu === 'order',
          onClick: () => setViewMenu('order')
        }, h(Icon, { name: 'more' }), h('span', null, '聊天排序方式'), h(Icon, { name: 'chevron', size: 14 })));
      if (!childOpen) return root;
      const childAnchor = viewMenu === 'organize' ? viewOrganizeAnchor : viewOrderAnchor;
      const child = viewMenu === 'organize'
        ? h(Popover, {
          anchor: childAnchor,
          onClose: closeView,
          label: '整理侧边栏',
          width: 260,
          placement: 'right-start',
          className: 'dsc-view-menu dsc-view-menu--child',
          panelRef: viewChildPanel,
          extraRoots: [viewRootPanel]
        },
          h(Option, { title: '分项目显示', icon: 'folder', selected: viewState?.groupBy === 'workspace', onClick: () => { closeView(); applyView(() => view.actions.setGroupBy('workspace')); } }),
          h(Option, { title: '合并显示', icon: 'more', selected: viewState?.groupBy === 'flat', onClick: () => { closeView(); applyView(() => view.actions.setGroupBy('flat')); } }))
        : h(Popover, {
          anchor: childAnchor,
          onClose: closeView,
          label: '聊天排序方式',
          width: 260,
          placement: 'right-start',
          className: 'dsc-view-menu dsc-view-menu--child',
          panelRef: viewChildPanel,
          extraRoots: [viewRootPanel]
        },
          h(Option, { title: '最近更新', icon: 'chevron', selected: viewState?.orderBy === 'updated', onClick: () => { closeView(); applyView(() => view.actions.setOrderBy('updated', {})); } }),
          h(Option, { title: '手动排序', icon: 'chevron', selected: viewState?.orderBy === 'manual', onClick: () => { closeView(); applyView(() => view.actions.setOrderBy('manual', activeOrders)); } }));
      return h(React.Fragment, null, root, child);
    })();
```

Do not change `viewAnchor`, `viewMenu`, `closeView`, `applyView`, store actions, labels, icons, or the trigger button. Keep the root menu mounted while a child is open so the child is visually and semantically attached to its row.

#### Reason

This preserves the current one-state menu model while giving root and child cards independent geometry. `extraRoots` keeps both cards inside the outside-click boundary so interacting with one card does not dismiss the other. The child follows the actual root row, not the toolbar trigger; the root card stays mounted to preserve that anchor and match the reference layout.

#### Risk

- `Popover` currently derives its effect dependencies from `anchor`, `point`, `width`, and `placement`; the anchor ref identity stays stable while its current node changes from the toolbar to a parent row. Step 4 must add `panelRef` to the position effect dependencies and make `isInsideMenuTarget` accept refs transparently, or the child can remain at stale coordinates.
- Both cards share `closeView`; Escape or a selection closes the whole menu.
- Child `aria-expanded` is carried by the root row; keep the root card mounted while a child is open.
- The child anchor row must exist in the same render as the child. If it is null, `Popover` stays hidden rather than falling back to the trigger.
- The root menu's width, labels, and selected options remain unchanged.
- Root and child use separate portal roots. Without two-way `extraRoots`, clicking the root while the child is open will trigger the child's document-level outside-click handler. Keep `extraRoots` on both sides.

#### Verification

Node tests do not render `SidebarChrome` directly; run `node --test scripts/test-client.mjs`, then execute the browser checklist for root/child geometry. Before the browser pass, run `npm run build` so `lib/client.js` contains these chrome changes.

Root/child geometry acceptance:

- Root card's trailing edge is within 1 CSS px of the view-options trigger's trailing edge.
- Child card's inline-start edge is 4–6 CSS px from the root card's inline-end edge.
- Child card's top edge is aligned to the clicked row's top edge unless clamped by the viewport.
- At a narrow window where the child cannot fit inline-end, it flips to the inline-start side and remains fully visible.

---

### Step 4

#### Target

- File: `src/client.js`
- Function `isInsideMenuTarget`
- Component `Popover`: placement branches, effect dependencies, and ref-aware outside-click bounds
- Downstream consumers: root/child view menus in `src/chrome.js` (wired in Step 3)

#### Current Behavior

- `placement:'bottom'` clamps `left` to `box.right - width` and places the menu below the trigger.
- `placement:'right'` uses `box.right + 6` and `top = box.top - 4`, but always prefers right and does not expose a start-aligned side mode.
- Unknown placement falls through to the default top behavior.
- `isInsideMenuTarget(target, primary, extras)` expects DOM nodes, but the root/child menu wiring needs refs because each panel is rendered by a separate `Popover` portal.
- The position effect dependencies omit `panelRef`; a child `Popover` mounted in place with a new anchor can otherwise retain stale coordinates.

#### Change

Make the shared containment helper accept either nodes or refs:

```js
// 齿轮菜单会把公开 sidebar.footer.action 的原生节点作为“菜单上方分组”一并显示；
// 这些节点不在 Popover 的 DOM 子树内，因此把“点内/键盘范围”判定独立出来，供菜单与测试复用。
function isInsideMenuTarget(target, primary, extras) {
  if (!target) return false;
  const node = root => root?.current !== undefined ? root.current : root;
  const inside = root => {
    const element = node(root);
    return Boolean(element && typeof element.contains === 'function' && element.contains(target));
  };
  return inside(primary) || (extras || []).some(inside);
}
```

Keep `menuFocusItems` node-only for now; it is used for focus cycling and no view-menu focus requirement needs cross-panel traversal. While the root and child are both mounted, `extraRoots` makes the root part of the child's outside-click boundary; clicking a root row must not dismiss the child before its click handler runs.

Add two explicit branches to `place()` after the existing `bottom` branch:

```js
      if (placement === 'bottom-end') {
        const left = Math.max(12, Math.min(window.innerWidth - w - 12, box.right - w));
        const top = Math.max(12, Math.min(box.bottom + 9, window.innerHeight - size.height - 12));
        setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
        return;
      }
      if (placement === 'right-start') {
        const spaceRight = window.innerWidth - box.right - 12;
        const left = spaceRight >= w ? box.right + 6 : Math.max(12, box.left - w - 6);
        const top = Math.max(12, Math.min(box.top, window.innerHeight - size.height - 12));
        setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
        return;
      }
```

Add `panelRef` to the position effect dependencies:

```js
  }, [anchor, point, width, placement, panelRef]);
```

Do not add `ref` or `panelRef` to the event-listener effect dependencies: the listeners read `extras.current` through a stable ref, and adding panel refs would re-register them every render.

Keep `'bottom'`, `'right'`, `'top-start'`, and the default top branch unchanged.

#### Reason

`bottom-end` expresses the root-menu requirement without changing the existing `'bottom'` behavior used by the skills menu. `right-start` expresses the native side-menu direction with a viewport flip while preserving the current top edge. Ref-aware containment lets root and child cards coexist as sibling portals without a second menu state system.

#### Risk

- `right-start` flips to the inline-start side when the inline-end side is too narrow; that is required near the window edge.
- The menu height can exceed the viewport; the existing `maxHeight` clamp still applies.
- `bottom-end` is functionally close to the existing `'bottom'`; keep both because other menus rely on the current semantics.
- Allowing refs in `isInsideMenuTarget` is backward-compatible: existing callers pass nodes and keep working.
- Root and child remain separate `Popover` instances; there is still one `viewMenu` state. If both were rendered without `extraRoots`, either outside-click handler could close the whole menu when the other card is clicked. The planned root/child `extraRoots` must cover both directions.

#### Verification

Run the sidebar and theme tests. In Chromium, open the menu at narrow and wide sidebar widths; verify no horizontal overflow, top/bottom clamping, right-to-left flip, and clicking either the root card or the child card does not close the whole menu.

---

### Step 5

#### Target

- File: `src/style.css`
- Rule: `.dsc-menu` near line 389
- New scoped classes: `.dsc-menu.dsc-view-menu`, `.dsc-menu.dsc-view-menu--child`

#### Current Behavior

- All `.dsc-menu` cards use `border-radius: 14px`.
- The view menu has no dedicated class, so changing the shared radius would affect unrelated menus.
- The reference also shows a roomier child card than the current 260px-wide option list; width alone is already supplied by `Popover`, so only the card surface needs a scoped rule.

#### Change

Leave the shared rule unchanged and add these rules immediately after it:

```css
/* 视图选项沿用宿主原生大圆角；会话、模型、权限等菜单保持原有 14px。 */
.dsc-menu.dsc-view-menu { border-radius: var(--dsw-radius-lg, 16px); }
.dsc-menu.dsc-view-menu--child { padding: 6px; }
```

In `src/chrome.js`, pass `className: 'dsc-view-menu dsc-view-menu--child'` on both child `Popover`s (Step 3). The root menu keeps `className: 'dsc-view-menu'`.

Do not change `.dsc-view-option`, hover colors, shadows, or typography in this step.

#### Reason

The requirement calls out the view menu radius specifically. A scoped override fixes it without regressing every plugin menu.

#### Risk

- If the host theme does not define `--dsw-radius-lg`, the 16px fallback preserves the inspected native value.
- Specificity is intentionally two classes; later broad `.dsc-menu` rules must not override it. Verify the generated CSS order.
- Do not use `!important`; no current rule requires it.

#### Verification

Run `node --test scripts/test-theme.mjs`. Browser computed style check: `.dsc-view-menu` resolves to 16px; a session menu remains 14px.

---

### Step 6

#### Target

- File: `scripts/test-theme.mjs`
- Test: `composer width axis and active row styles ship in the generated bundle`

#### Current Behavior

- The test asserts `.dsc-view-option` exists but does not lock the view-menu radius, the child card padding, or the unchanged shared radius.

#### Change

Add these assertions after the existing `.dsc-view-option` assertion:

```js
  assert.match(css, /\.dsc-menu\.dsc-view-menu\s*\{[^}]*border-radius:\s*var\(--dsw-radius-lg/);
  assert.match(css, /\.dsc-menu\.dsc-view-menu--child\s*\{[^}]*padding:\s*6px/);
  assert.match(css, /\.dsc-menu\s*\{[^}]*border-radius:\s*14px/);
```

#### Reason

The tests freeze the scoped-radius decision and prevent a future global menu restyle from silently changing unrelated surfaces.

#### Risk

- All target source and test files are LF; preserve that convention when editing.
- The CSS is JSON-stringified in the bundle, so JSON-parse `CSS_TEXT` before matching; a raw JSON string contains escaped newlines and cannot be matched with this CSS pattern.
- Match only the stable prefix `var(--dsw-radius-lg`; the fallback text may be tokenized differently by later edits while the shared `14px` rule remains the regression guard.

#### Verification

Run `node --test scripts/test-theme.mjs`; expected pass.

---

### Step 7

#### Target

- Files: `src/client.js`, `src/chrome.js`, `src/style.css`
- Generated artifact: `lib/client.js`
- Focused tests: `scripts/test-sidebar-recents.mjs`, `scripts/test-theme.mjs`, `scripts/test-client.mjs`
- Full suite: `npm test`

#### Current Behavior

- Source changes are not shipped until the build regenerates `lib/client.js`.

#### Change

Run the build and full suite:

```bash
npm run build
npm test
```

Confirm the generated bundle contains both new placement strings and the scoped menu class:

```bash
grep -n "bottom-end\|right-start\|dsc-view-menu" lib/client.js
```

Expected: matches in the generated `CSS_TEXT` and chrome source.

#### Reason

`lib/client.js` is the shipped artifact; tests load it. Build-first verification catches stale generated output and syntax errors.

#### Risk

- `npm test` is long-running; allow it to finish and report failures with the exact test name.
- Do not hand-fix generated output; fix `src/*` and rebuild.
- Browser-only behavior cannot be proven by the Node suite; execute the manual/browser checklist.

#### Verification

All Node tests pass; generated artifact contains the new code; browser checklist passes.

---

## 4. Changed Files Tracking

| File | Action | Reason |
| ---- | ------ | ------ |
| `src/client.js` | Modify | Replaced truncated manual ranking with complete-membership reconciliation; added project-scoped drag persistence, active-order reporting, and `bottom-end` / `right-start` Popover placement with ref-aware containment. |
| `src/chrome.js` | Modify | Kept the root view menu mounted, anchored child menus to their rows with scoped classes, reported active orders, and seeded manual ordering from them. |
| `src/style.css` | Modify | Added scoped native radius and child-card padding for the view menu; shared `.dsc-menu` radius remains 14px. |
| `scripts/test-sidebar-recents.mjs` | Modify | Added regressions for updated-mode drag, complete membership persistence, append, manual reconciliation, pinned partitions, and manual-mode initialization. |
| `scripts/test-theme.mjs` | Modify | Added generated-CSS assertions for the scoped view-menu radius and child padding plus the unchanged shared radius. |
| `lib/client.js` | Modify | Regenerated by `npm run build`; includes the ordering, drag, menu, and CSS changes. |

Any file not listed above requires a Plan Adjustment and approval before editing.

---

## 5. Verification Checklist

### Main flow

- [ ] Under “最近更新”, a project Session row has `draggable=true`.
- [ ] Dragging a Session emits exactly one `insertSessionBefore` call with the correct workspace, source, and anchor.
- [ ] Successful drop changes `orderBy` to `manual` and writes a complete `sessionOrderByAccount[workspaceId]`.
- [ ] Dragging a row in the pinned partition only targets pinned rows; ordinary drags only target ordinary rows.
- [ ] A second project’s saved order remains unchanged.
- [ ] Remount/reload preserves the new manual order.
- [ ] Switching to “最近更新” discards the manual order and recency takes over, matching the native host behavior.

### Related flow

- [ ] “手动排序” renders the reconciled saved order.
- [ ] Switching to “最近更新” clears `sessionOrderByAccount` and restores recency ordering.
- [ ] Switching to “手动排序” invokes `setOrderBy('manual', initialOrders)` with the current complete active orders, so the last visible order becomes the manual baseline.
- [ ] The chrome `setOrderBy('manual', ...)` click handler passes `activeOrders`, not `{}`; `scripts/test-sidebar-recents.mjs` asserts the complete report and browser QA confirms the seeded manual order.
- [ ] Project row drag still calls `insertBefore` once and never calls `insertSessionBefore`.
- [ ] Session drag does not trigger the project hover card, project menu, or project drag.
- [ ] Pin, archive, search, flat grouping, pagination, hover cards, and row status remain unchanged.
- [ ] Root view menu opens below the trigger with trailing-edge alignment.
- [ ] “整理侧边栏” and “聊天排序方式” open toward the inline-end side and flip at the viewport edge.
- [ ] Escape, outside click, resize, and scroll still reposition/close correctly.
- [ ] Session/project/settings/model/permission/skills menus keep their prior geometry except where explicitly shared.

### Edge cases

- [ ] Dragging to the end uses an omitted anchor and appends.
- [ ] Dragging above the first row uses the first row as anchor.
- [ ] Dragging a Session already in the target position is a no-op (no host call, no store write).
- [ ] Dragging across projects is rejected.
- [ ] Dragging across pinned/ordinary partitions is rejected.
- [ ] Archived rows are not draggable; saved order keeps archived members last when they become visible.
- [ ] More than five members persist in full even when only five render.
- [ ] A Session referenced by multiple projects only reorders the active project account.
- [ ] Narrow viewport flips the child menu to the left; tall menu clamps within the viewport.
- [ ] Rapid duplicate drops call the host once per drag.

### Test

- [ ] `DSH_RECENTS_BUNDLE=lib/client.js node --test scripts/test-sidebar-recents.mjs`
- [ ] `node --test scripts/test-theme.mjs`
- [ ] `npm test`

### Build

- [ ] `npm run build`
- [ ] Generated `lib/client.js` contains `bottom-end`, `right-start`, and `dsc-view-menu`.
- [ ] No hand edits to generated output.

### Lint

- [ ] No lint script exists in `package.json`; record that explicitly in the final report.
- [ ] Manually verify no unused helper, duplicate declaration, or forbidden globals.
- [ ] Check that `sortProjectMembers`, `sessionDropOrder`, `onSessionOrder`, `bottom-end`, and `right-start` each have real call sites after implementation.
- [ ] Check that `.dsc-menu.dsc-view-menu` and `.dsc-menu.dsc-view-menu--child` are emitted in the built CSS and not duplicated.

### Typecheck

- [ ] No standalone typecheck script exists in `package.json`; the bundle is plain JavaScript and is validated by `node --check`-style VM execution in the tests.
- [ ] `npm test` successfully parses both source-built bundles.
- [ ] Run `node --check src/client.js && node --check src/chrome.js` to catch syntax errors in the edited source files before building.

### Browser / real host

- [ ] Light and dark schemes: view menu radius, fill, border, shadow, hover, and check mark match the references.
- [ ] 1280×900 and a narrow sidebar: root menu trailing edge tracks the trigger; child menu sits inline-end.
- [ ] Child card's inline-start edge is 4–6 CSS px from the root card, with its top edge on the clicked row (or viewport-clamped).
- [ ] Right screen edge: child menu flips left and remains fully visible.
- [ ] Reload: manual order survives; project membership order changes are reflected after the host response.
- [ ] No console errors or unhandled Promise rejections during drag/drop or menu open/close.
- [ ] `npm run build` completes before any browser/manual geometry pass; otherwise the inspected artifact is stale.

---

## Execution Order

1. Step 1: add/adjust the sidebar regression tests first.
2. Step 4: add placement modes and ref-aware menu containment dependencies.
3. Step 3: implement the root/child view-menu structure against the new placement API.
4. Step 2: implement complete project ordering and project-scoped drag persistence, including the chrome order-write callback.
5. Step 5: add the scoped native radius and child-card padding.
6. Step 6: lock the generated CSS surface.
7. Step 7: rebuild, run focused tests, run the full suite, then perform browser QA.

Step ordering note: the section numbering is thematic, not chronological. This order applies the shared `Popover` contract before its menu consumers and keeps the ordering implementation independent of the menu work.

Steps 3–4 must land together before the menu is exercised in a browser; the child `Popover` intentionally depends on the new placement modes and ref-aware containment.

---

## Self-Review

### Spec coverage

- Requirement 1 (project Sessions ignore the selected sort): Step 2 replaces the partial rank logic with complete reconciliation and consumes it for rendering.
- Requirement 2 (project Sessions cannot be dragged like native DSH): Step 2 enables drag in both modes, records pinned partitions, and writes the view store after the host call.
- Requirement 3 (menu style, radius, and direction differ from native): Steps 3–5 add trailing-edge root placement, inline-end child placement, and scoped native radius.

### Placeholder scan

No TBD/TODO placeholders, no “write tests for the above” without code, and every code-changing step includes exact code plus commands.

### Type/identifier consistency

- `sortProjectMembers(members, savedOrder, pinnedOrder, archived, updatedAtOf, manual)` is introduced once and consumed by `activeProjectOrders`.
- `sessionDropOrder(order, sourceId, targetId, half)` returns an array or `null`; callers compare with `null` and map `sessionId`.
- `setSessionOrder(accountKey, order, initialOrders)` matches the host store action shape already used by the fixture.
- `insertSessionBefore(workspaceId, sessionId, beforeSessionId?)` matches the host service contract.
- `onSessionOrder(workspaceId, order, initialOrders)` is the tree-to-chrome persistence seam; drag is gated on its presence.
- `setOrderBy('manual', initialOrders)` receives `activeOrders`, the tree's complete-order report. The chrome line must no longer pass `{}`.
- Placement names `bottom-end` and `right-start` are used consistently in `Popover` and `viewMenuPanel`.
- Scoped class is `dsc-view-menu` in JS and CSS; tests match the same spelling.
- `isInsideMenuTarget(target, primary, extras)` accepts nodes or `{ current }` refs; existing node-only call sites remain valid.

### Residual issues to resolve during Coding

- None known at approval time. Any newly discovered scope change must pause implementation and add a Plan Adjustment before proceeding.

---

## Execution Log

### Step 1 Completed

Modified:

- `scripts/test-sidebar-recents.mjs`

Changes:

- Added deterministic `settle`, recorded `onSessionOrder` / `onActiveOrders`, and added regressions for updated-mode drag, complete membership persistence, append, manual reconciliation, pinned partitions, and manual-mode baseline reporting.

Verification:

- Before production changes: 27 tests, 21 pass / 6 fail for the expected missing behaviors.
- After implementation: 27/27 pass.

### Step 4 Completed

Modified:

- `src/client.js`

Changes:

- Added `bottom-end` and `right-start` placement branches.
- Made menu containment accept DOM nodes or refs.
- Added `panelRef` to the positioning effect dependencies.

Verification:

- `node --check src/client.js`.
- Focused client/theme suites remained green.

### Step 3 Completed

Modified:

- `src/chrome.js`

Changes:

- Kept the root view menu mounted while a child is open.
- Anchored child menus to their root rows and added two-way `extraRoots`.
- Added scoped view-menu classes, stable active-order reporting, and manual ordering seeded from the reported active orders.

Verification:

- `node --check src/chrome.js`.
- `node --test scripts/test-client.mjs`: 23/23 pass.

### Step 2 Completed

Modified:

- `src/client.js`
- `src/chrome.js`

Changes:

- Added complete-membership auto/manual ordering.
- Added project-scoped drag handlers, pinned-partition validation, complete drop-order calculation, host write, and view-store write-back.
- Added complete-order reporting and chrome wiring for manual-mode initialization.

Verification:

- `node --test scripts/test-sidebar-recents.mjs`: 27/27 pass.

### Step 5 Completed

Modified:

- `src/style.css`

Changes:

- Added scoped view-menu radius and child-card padding; kept the shared menu radius at 14px.

Verification:

- `npm run build`.

### Step 6 Completed

Modified:

- `scripts/test-theme.mjs`

Changes:

- Added generated-CSS assertions for the scoped radius, child padding, and unchanged shared radius.

Verification:

- `node --test scripts/test-theme.mjs`: 12/12 pass.

### Step 7 Completed

Modified:

- `lib/client.js`
- `docs/plans/2026-12-08-project-session-order-and-view-menu-implementation-plan.md`

Changes:

- Rebuilt the generated bundle and updated actual changed-file tracking.

Verification:

- `node --check src/client.js && node --check src/chrome.js`.
- Focused suites: 62/62 pass.
- `npm test`: 301 tests, 274 pass / 27 skipped / 0 fail.
- Host-enabled suite with `DSH_ASAR`, Playwright, and `DSC_BROWSER_CHANNEL=chromium`: 303/303 pass, 0 skipped.
- Merged to `main` at `26b2006`; merged `main` reran 62 focused checks and 301 full checks successfully, plus the 303-test host-enabled suite.
