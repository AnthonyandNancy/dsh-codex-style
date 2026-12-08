# Sidebar View Entry and Row Typography Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the sidebar “视图选项” entry into the project toolbar beside “添加工作区”, keep it reachable in both grouping modes, make project folders non-blue, and emphasize only the active session title with a slightly heavier weight while preserving the shared title size.

**Architecture:** Keep the host `sidebar.workspaces` view store as the only grouping/order/filter state owner. Pass the existing `viewAnchor`, menu-open state, and toggle callback from `makeSidebarChrome` into `WorkspaceTree`; render the toolbar once in `WorkspaceTree` for both `workspace` and `flat` modes. The host’s Popover/Option menus stay in `makeSidebarChrome`. CSS changes are limited to the project icon/current-project text rule and one active-session title weight rule.

**Tech Stack:** JavaScript client bundle (`src/client.js`, `src/chrome.js`), CSS (`src/style.css`), Cordis client slots/stores, React `createElement`, Node test runner (`node --test`), Playwright/Chromium for computed-style checks.

## Global Constraints

- Only files listed in section 4 may be modified. Any additional file requires a documented Plan Adjustment and approval.
- Do not add dependencies, persistence keys, host services, or a second grouping/order state.
- Do not modify DSH host source, `src/host.mjs`, or `cordis.patch.yml`.
- Keep the existing `Popover`, `Option`, `Icon`, and `workspaceViewStore` implementations; do not duplicate them.
- Keep all existing project/session drag, pin, archive, search, hover-card, and status behavior unchanged.
- Follow existing style: `h()` factories, Chinese behavior comments, plugin-owned `dsc-*` classes, host `aria-label` anchors where applicable.
- `lib/client.js` is generated. Edit `src/*`, then run `npm run build`; never hand-edit `lib/client.js`.
- The workspace is not a git repository. Do not run `git add`, `git commit`, or `git push`.
- No version bump, npm publish, GitHub Release, or repackaging is included in this plan.
- Requirement scope is exactly:
  1. “视图选项” must be in the same toolbar row as the project title, immediately beside “添加工作区”, not beside the brand-row search.
  2. Project folders must not be blue; project and session titles must share the same font size; only the active session title gets a slight weight increase; do not enlarge the active title.

---

## 1. Goal

### Modification goal

1. Move the existing “视图选项” trigger from `.dsc-sidebar__header-actions` (brand row) into the project toolbar (`.dsc-tree-tools`), in native order: view options first, add workspace second.
2. Keep that toolbar and trigger visible in both `groupBy === 'workspace'` and `groupBy === 'flat'`, so “合并显示” is not a one-way state.
3. Use a sliders-style icon matching the supplied reference instead of the current gear icon.
4. Remove the blue project-folder state and the project-title `font-weight: 500`, leaving the folder neutral.
5. Add `font-weight: 500` to the active session title only; do not add `font-size`, `transform`, or `scale`.

### Not included

- No redesign of the sidebar header, search control, or view-options menu content.
- No new grouping mode, no `workspace-tree` implementation, no archive-filter UI change.
- No change to the host’s native `folderActive` behavior outside this plugin; the plugin simply stops applying its own blue rule.
- No change to project/session ordering, drag persistence, pin/archive actions, hover cards, or status indicators.
- No new icon package dependency; add one path to the existing local `paths` map.
- No version bump, changelog entry, README edit, package rebuild, or distribution artifact change.
- No browser-test file addition; browser checks are executed as a verification procedure, not committed as new test infrastructure.

### Success criteria

- In both grouping modes, the toolbar contains a two-button action cluster whose accessible order is:
  1. `aria-label="视图选项"` with a sliders icon.
  2. `title="添加工作区"` with the plus icon.
- The trigger is a descendant of `.dsc-tree-tools`, not of `.dsc-sidebar__header-actions`.
- Clicking the trigger toggles the existing root view-options menu; `aria-expanded` reflects the state.
- Switching to “合并显示” leaves the trigger visible and usable.
- No CSS rule colors a project folder with `--cx-accent-soft`.
- `.dsc-project[data-contains-current] .dsc-project-main` does not set `font-weight`.
- `.dsc-thread.is-active .dsc-thread-title` and `.dsc-thread.is-active .dsc-thread-title-text` resolve to `font-weight: 500` and inherit the shared 14px size.
- `npm run build` and `npm test` pass.
- Browser check confirms project title and session title computed `font-size` are equal, active session weight is 500, idle session/project weight is 400, and the project folder color is not blue.

---

## 2. Current Understanding

### Current implementation

**View options entry and menu**

`src/chrome.js`:

- `workspaceViewStore(ctx)` reads the host store from `ctx.slots.entriesOfSlot('sidebar.workspaces')[0]?.store?.create()`.
- `makeSidebarChrome` subscribes to that store with `view.getSnapshot()` / `view.subscribe(...)`.
- `viewAnchor = useRef(null)` currently points at a gear button rendered in `.dsc-sidebar__header-actions` next to the search button.
- `viewMenu` holds `null | 'root' | 'organize' | 'order'`.
- `viewMenuPanel` renders three existing `Popover`s anchored to `viewAnchor`.
- `WorkspaceTree` receives only `view: viewState`.

**Project toolbar and add flow**

`src/client.js`:

- `makeWorkspaceTree` returns `WorkspaceTree`, which currently accepts `{ query, tools, active, onNavigate, renderFactorySlot, useRemoteAccess, view }`.
- `projectHeading` is a `.dsc-tree-tools` node containing:
  - the “项目” fold button (`.dsc-projects-toggle`);
  - the `+` add button (`addAnchor`, `title="添加工作区"`).
- `projectHeading` is currently rendered only inside the non-flat branch, and only at the top when `query` is non-empty.
- The add button opens `addWorkspace`, which uses the desktop bridge, `ctx.uiWorkspace.pickDirectory()`, or the `workspace.picker` factory.
- `.dsc-tree-scroll` owns the scrollable grouped/flat list; `.dsc-sidebar .dsc-tree-tools` currently uses `justify-content: space-between`.

**View state consumers**

- `archivedFilter`, `orderBy`, and `groupBy` are read from the `view` snapshot.
- `groupBy === 'flat'` renders “全部对话” and a flat session list.
- `groupBy !== 'flat'` renders pinned sessions, project headings, project list, and recent list.
- Manual order uses `view.sessionOrderByAccount`; session drag calls `ctx.workspaces.insertSessionBefore(...)`.
- Archive checkbox calls `view.actions.setArchivedFilter(...)`.

**Native DSH reference (read-only)**

Local host source at `C:\Users\guojl\AppData\Local\Temp\dsh-harness-investigation`:

- `packages/client/ui-workspace/src/client/rows/WorkspaceBrowser.tsx` renders a section header with title, search, `ViewOptionsMenu`, and add-workspace button.
- `packages/client/ui-workspace/src/client/rows/WorkspaceBrowser.module.css` defines `sectionHeader`, `headerActions`, and the 28px `iconButton`.
- `packages/client/ui-workspace/src/client/rows/Rows.module.css` keeps project/session title font-size at 14px; the selected session changes background, not font size.
- Native project folder is blue only through `.folderActive`, applied when the project contains the current descendant. This plugin’s equivalent rule is `[data-contains-current] ... svg { color: var(--cx-accent-soft) }`.

**Row typography**

- `.dsc-ui` sets `font: 14px/22px var(--cx-font-sans)`.
- `.dsc-project-main` and `.dsc-thread-main` both inherit that size and do not set `font-size`.
- Current project row rule: `.dsc-project[data-contains-current] .dsc-project-main { color: var(--cx-text); font-weight: 500; }`.
- Active session row currently has background/radius/shadow only; its title inherits 400.
- Screenshot measurement from the supplied reference: project and session visible glyph heights are both about 13px; the meaningful difference is weight/color, not size.

### Data flow

```text
host sidebar.workspaces handle
  -> workspaceViewStore(ctx)
  -> makeSidebarChrome: view snapshot + view menu state
  -> WorkspaceTree(view)
     -> groups / pins / flat list
     -> view.actions.setGroupBy / setOrderBy / setArchivedFilter
     -> ctx.workspaces.insertSessionBefore(...)

makeSidebarChrome
  -> viewAnchor + viewMenu
  -> viewMenuPanel: root / organize / order Popovers
```

### Confirmed impact scope

- Direct UI move: `src/chrome.js`, `src/client.js`.
- Styling: `src/style.css`.
- Contract tests: `scripts/test-sidebar-recents.mjs`, `scripts/test-theme.mjs`.
- Generated artifact: `lib/client.js` (build output only).
- No changes to `src/sidebar-pins.js`, `src/host.mjs`, `src/navigation.*`, `src/body.*`, `src/header.*`, `src/skills*`, `src/image-annotations*`, `package.json`, or host source.

---

## 3. Implementation Steps

### Step 1

#### Target

- File: `scripts/test-sidebar-recents.mjs`
- Test helper: add `treeTools(tree)` / action-cluster lookup beside existing `treeProjects`.
- Test: new `view options sit beside add workspace in every grouping mode`.

#### Current Behavior

The fixture renders `WorkspaceTree` with arbitrary props and can already inspect `view`, `viewActions`, and row buttons. There is no assertion for the location of the view-options trigger. The current bundle renders the view button only in the chrome brand row, so a test expecting `.dsc-tree-tools` will fail.

#### Change

Add this helper near the existing `treeProjects` helper:

```js
const treeTools = tree => all(tree, byClass('dsc-tree-tools'))[0];
const treeActions = tree => all(treeTools(tree), byClass('dsc-tree-actions'))[0];
```

Add this test after `view options write the host workspace view store`:

```js
test('view options sit beside add workspace in every grouping mode', async () => {
  const f = await fixture();
  const toggles = [];
  for (const groupBy of ['workspace', 'flat']) {
    f.view.groupBy = groupBy;
    const props = {
      view: f.view,
      viewAnchor: { current: null },
      viewMenuOpen: false,
      onToggleViewMenu: () => toggles.push(groupBy)
    };
    let tree = f.render(props);
    const actions = treeActions(tree);
    assert.ok(actions, 'toolbar action cluster exists');
    const buttons = actions.children.filter(node => node?.type === 'button');
    assert.equal(buttons.length, 2);
    assert.equal(buttons[0].props['aria-label'], '视图选项');
    assert.equal(buttons[0].props['aria-haspopup'], 'menu');
    assert.equal(buttons[0].props['aria-expanded'], false);
    assert.equal(buttons[0].children[0].props.name, 'sliders');
    assert.equal(buttons[1].props.title, '添加工作区');
    buttons[0].props.onClick();
    tree = f.render({ ...props, viewMenuOpen: true });
    const expanded = treeActions(tree).children.filter(node => node?.type === 'button')[0];
    assert.equal(expanded.props['aria-expanded'], true);
  }
  assert.deepEqual(toggles, ['workspace', 'flat']);
});
```

Also assert the toolbar is outside the brand header and that the flat label is “会话”:

```js
test('toolbar is shared by grouped and flat lists', async () => {
  const f = await fixture();
  f.view.groupBy = 'flat';
  const tree = f.render({ view: f.view });
  const tools = treeTools(tree);
  assert.ok(tools);
  assert.equal(all(tools, byClass('dsc-projects-toggle')).length, 0);
  assert.deepEqual(all(tools, byClass('dsc-tree-tools-label'))[0].children, ['会话']);
});
```

The fixture's `createElement` flattens children into an array, so a text-only span has `children: ['会话']`. Assert the array, not the bare string.

#### Reason

This makes the placement and “both modes remain reachable” requirements executable before implementation. It also verifies the icon and menu-open contract rather than only checking text.

#### Risk

- The fixture’s `all()` helper does not traverse text nodes; use `children` on the label span, as above.
- Attribute values for `aria-expanded` are booleans in the current `h()` style; assert with `false` / `true`, not strings.

#### Verification

Run:

```bash
node --test scripts/test-sidebar-recents.mjs
```

Expected: the two new tests fail because the current bundle has no `.dsc-tree-actions`, no toolbar view trigger, and no `sliders` icon. Existing sidebar tests must still pass.

---

### Step 2

#### Target

- File: `src/chrome.js`
- Functions: `makeSidebarChrome`, `WorkspaceTree` invocation.
- File: `src/client.js`
- Functions: `paths`, `makeWorkspaceTree` / `WorkspaceTree`, `projectHeading`, main return tree.

#### Current Behavior

`makeSidebarChrome` owns `viewAnchor` and `viewMenu`, renders the trigger in `.dsc-sidebar__header-actions`, and renders the three Popovers after the shell portal. `WorkspaceTree` renders its toolbar only for grouped mode and receives no menu-control props.

#### Change

In `src/client.js`, add the sliders glyph to the existing `paths` map:

```js
sliders: 'M2.5 5.5h11M2.5 10.5h11M5.6 3.2v4.6M10.4 8.2v4.6',
```

In `makeWorkspaceTree`, extend the component signature:

```js
return function WorkspaceTree({
  query = '', tools = true, active = true, onNavigate, renderFactorySlot, useRemoteAccess, view,
  viewAnchor, viewMenuOpen = false, onToggleViewMenu
}) {
```

Add the grouping flag near the existing view-derived state:

```js
const flatGrouping = view?.groupBy === 'flat';
```

Replace the existing `projectHeading` with this shared toolbar:

```js
const projectHeading = h('div', { className: 'dsc-tree-tools', 'data-compact': !tools },
  flatGrouping
    ? h('span', { className: 'dsc-tree-tools-label' }, '会话')
    : h('button', {
      type: 'button',
      className: 'dsc-projects-toggle',
      'aria-label': '项目',
      'aria-expanded': projectsOpen,
      onClick: () => { hideHover(); setMenu(null); setProjectMenu(null); setProjectsOpen(!projectsOpen); }
    }, h('span', { className: 'dsc-tree-tools-label' }, '项目'), h(Icon, { name: 'chevron', size: 12 })),
  h('div', { className: 'dsc-tree-actions' },
    view && typeof onToggleViewMenu === 'function' && h('button', {
      type: 'button',
      ref: viewAnchor,
      className: 'dsc-icon-button',
      title: '视图选项',
      'aria-label': '视图选项',
      'aria-haspopup': 'menu',
      'aria-expanded': viewMenuOpen,
      'data-dsc-sidebar-view-options': '',
      onClick: onToggleViewMenu
    }, h(Icon, { name: 'sliders' })),
    h('button', {
      type: 'button',
      ref: addAnchor,
      className: 'dsc-icon-button',
      title: '添加工作区',
      onClick: addWorkspace,
      disabled: adding
    }, h(Icon, { name: 'plus' }))));
```

In the main return, remove the conditional `query && projectHeading` and render `projectHeading` once before `.dsc-tree-scroll`:

```js
return h('div', { className: 'dsc-ui dsc-workspaces', 'data-group-by': view?.groupBy ?? 'workspace' },
  browseDirectories && renderFactorySlot?.('workspace.picker', {
    open: workspacePickerOpen,
    anchorRef: addAnchor,
    onPick: workspaceId => { closeWorkspacePicker(); run(() => openWorkspace(workspaceId)); },
    onClose: closeWorkspacePicker
  }, { fallback: workspacePickerOpen && h(ErrorLine, { text: '当前宿主未提供目录选择器' }) }),
  h(ErrorLine, { text: message || (catalog.error && errorText(catalog.error)) || (workspaces.error && errorText(workspaces.error)) }),
  projectHeading,
  h('div', { className: 'dsc-tree-scroll' },
    query ? h(React.Fragment, null,
      h('div', { className: 'dsc-section-title' }, '搜索结果'),
      visible.map(s => row(s)))
      : flatGrouping
        ? h(React.Fragment, null,
          h('div', { className: 'dsc-section-title' }, '全部对话'),
          visible.map(s => row(s, active)))
        : h(React.Fragment, null,
          pinned.size > 0 && h('section', null,
            h('div', { className: 'dsc-section-title' }, '置顶'),
            groups.pins.map(s => row(s))),
          h(ProjectFold, { open: projectsOpen, className: 'dsc-project-list-fold' }, () => h('div', { className: 'dsc-project-list' },
            (allProjects ? workspaces.items : workspaces.items.slice(0, PROJECT_LIMIT)).map(projectRow),
            workspaces.items.length > PROJECT_LIMIT && moreButton('projects', allProjects, () => setAllProjects(value => !value)))),
          h('section', null,
            h('div', { className: 'dsc-section-title' },
              h('button', { type: 'button', className: 'dsc-recent-toggle', 'aria-expanded': recentOpen, onClick: () => {
                hideHover();
                setMenu(null);
                setProjectMenu(null);
                setRecentOpen(value => !value);
              } }, '最近', h(Icon, { name: 'chevron', size: 12 }))),
            h(ProjectFold, { open: recentOpen }, () => h('div', { className: 'dsc-recent-list' },
              visible.slice(0, recentLimit).map(s => row(s, active && recentOpen)),
              visible.length > SESSION_PAGE_SIZE && moreButton('recent', recentLimit >= visible.length,
                () => setRecentLimit(limit => limit >= visible.length ? SESSION_PAGE_SIZE : limit + SESSION_PAGE_SIZE)))))),
    !visible.length && catalog.phase === 'ready' && h('div', { className: 'dsc-empty' }, query ? '没有匹配的对话' : '选择项目，开始新对话'),
    catalog.phase !== 'ready' && h('div', { className: 'dsc-empty', role: 'status' }, '正在加载会话…')),
  h('label', { className: 'dsc-archive-toggle' }, h('input', { type: 'checkbox', checked: archivedFilter !== 'default', onChange: e => {
    const mode = e.target.checked ? 'show' : 'default';
    setShowArchived(mode !== 'default');
    if (view) run(() => view.actions.setArchivedFilter(mode));
  } }), '显示已归档对话'),
  menu && h(Popover, { anchor: menuAnchor, point: menu.point, onClose: () => setMenu(null), label: '对话菜单', width: 228 },
    h(Option, { title: '重命名', icon: 'pencil', onClick: () => { const target = menu; setMenu(null); hideHover(); setRenaming(target); } }),
    h(Option, { title: pinned.has(menu.sessionId) ? '取消置顶' : '置顶', icon: 'pin', onClick: () => { const target = menu; setMenu(null); togglePin(target); } }),
    h(Option, { title: '分叉对话', icon: 'chat', onClick: () => { const target = menu; setMenu(null); run(() => ctx.uiWorkspace.forkSession(target.sessionId)); } }),
    h(Option, { title: archived.has(menu.sessionId) ? '取消归档' : '归档', icon: 'archive', onClick: () => { const target = menu; setMenu(null); toggleArchive(target); } })),
  projectMenu && h(Popover, { anchor: projectAnchor, onClose: () => setProjectMenu(null), label: '项目菜单', width: 228, placement: 'right' },
    h(Option, { title: '编辑', icon: 'pencil', onClick: () => { const target = projectMenu; setProjectMenu(null); editWorkspace(target); } }),
    h(Option, { title: '上移', icon: 'chevron', onClick: () => {
      const target = projectMenu; setProjectMenu(null);
      const index = workspaces.items.findIndex(item => item.workspaceId === target.workspaceId);
      if (index <= 0) return;
      run(() => ctx.workspaces.insertBefore(target.workspaceId, workspaces.items[index - 1].workspaceId));
    } }),
    h(Option, { title: '下移', icon: 'chevron', onClick: () => {
      const target = projectMenu; setProjectMenu(null);
      const index = workspaces.items.findIndex(item => item.workspaceId === target.workspaceId);
      if (index < 0 || index >= workspaces.items.length - 1) return;
      const next = workspaces.items[index + 2];
      run(() => ctx.workspaces.insertBefore(target.workspaceId, next?.workspaceId));
    } }),
    h(Option, { title: '移除项目', icon: 'close', onClick: () => { const target = projectMenu; setProjectMenu(null); if (!window.confirm(`移除项目“${target.title || '未命名项目'}”？`)) return; run(() => ctx.workspaces.delete(target.workspaceId)); } })),
  hover && !menu && !projectMenu && (hover.kind === 'project'
    ? h(ProjectHoverCard, { key: hover.id, data: hover, anchor: hoverAnchor, onClose: hideHover, onEnter: cancelHover, onLeave: closeHover, onReveal: () => revealWorkspace(hover), onEdit: () => editWorkspace(hover.workspace) })
    : h(ThreadHoverCard, { key: hover.id, data: hover, anchor: hoverAnchor, onClose: hideHover, onEnter: cancelHover, onLeave: closeHover })),
  editing && h(EditWorkspaceDialog, { key: editing.workspaceId, workspace: editing, onClose: () => setEditing(null), onRename: title => ctx.workspaces.rename(editing.workspaceId, title), onDelete: () => ctx.workspaces.delete(editing.workspaceId) }),
  renaming && h(RenameThreadDialog, { key: renaming.sessionId, thread: renaming, onClose: () => setRenaming(null), onRename: title => rename(renaming, title) }));
```

The only structural edits to this return are: delete the old `query && projectHeading` line, insert one unconditional `projectHeading` before `.dsc-tree-scroll`, and replace the inline `view?.groupBy === 'flat'` conditional with `flatGrouping`. The archive label, both menus, hover cards, dialogs, and their callbacks remain byte-for-byte as shown above.

In `src/chrome.js`:

1. Remove the view-options button from `.dsc-sidebar__header-actions`. The search button remains:

```js
h('div', { className: 'dsc-sidebar__header-actions' },
  h('button', {
    type: 'button',
    ref: searchAnchor,
    className: 'dsc-icon-button',
    title: '搜索对话与项目',
    'aria-label': '搜索对话与项目',
    'aria-expanded': searchOpen,
    onClick: openSearch
  }, h(Icon, { name: 'search' })))
```

2. Close the view menu when leaving the home section:

```js
useEffect(() => {
  if (category !== 'home') setViewMenu(null);
}, [category]);
```

3. Pass the menu contract into the tree. The current expression is one branch of a larger `h(Tree, ...) / h(div) / h(div)` ternary chain; only the home branch's props change:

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
  onToggleViewMenu: () => setViewMenu(viewMenu === null ? 'root' : null)
}) : category === 'more' ? h('div', { className: 'dsc-secondary-nav' },
  h('p', { className: 'dsc-more-hint' }, '点击名称打开页面，点击图钉管理固定。', h('br'), '也可右键导航图标快捷取消固定。'),
  moreRows.length > 0 && [false, true].map(pinned => {
    const rows = moreRows.filter(row => row.pinned === pinned);
    const label = pinned ? '已固定' : '未固定';
    return h('section', { key: label, className: 'dsc-more-group', 'aria-label': label },
      h('h3', { className: 'dsc-more-group-title' }, label),
      rows.length ? rows.map(row => h('div', { key: row.id, className: 'dsc-more-entry' },
        h('button', { type: 'button', className: 'dsc-secondary-item' + (row.id === panel.activePanelId ? ' is-active' : ''), 'aria-current': row.id === panel.activePanelId ? 'page' : undefined, onClick: () => pick(row.id) }, h(PrototypeIcon, { name: row.id === 'schedules' ? 'tasks' : 'plugins' }), h('span', { className: 'dsc-more-entry-label' }, row.label)),
        h('button', { type: 'button', className: 'dsc-more-pin-button', title: pinned ? '从左侧栏取消固定' : '固定到左侧栏', 'aria-label': pinned ? '取消固定“' + row.label + '”' : '固定“' + row.label + '”到左侧栏', 'aria-pressed': pinned, onClick: () => run(() => sidebar.pins.setPinned(row.id, !pinned)) }, h(Icon, { name: 'pin', size: 16, fill: pinned ? 'currentColor' : 'none' }))))
        : h('p', { className: 'dsc-more-empty' }, pinned ? '暂无已固定项' : '所有导航项均已固定'));
  }),
  h('div', { className: 'dsc-more-separator', role: 'separator' }),
  h('button', { type: 'button', className: 'dsc-secondary-item', onClick: () => moreAction(() => ctx.pluginNavigation.openList()) }, h(PrototypeIcon, { name: 'plugins' }), '浏览更多插件'),
  h('button', { type: 'button', className: 'dsc-secondary-item', onClick: () => moreAction(() => ctx.uiWorkspace.startSession(undefined, { agentPreset: 'cordis', prompt: ctx.locale.bind('entryCustomization')('createPrompt.sidebar'), whenDraftExists: 'append' })) }, h(Icon, { name: 'plus' }), '创建你的插件'))
: h('div', { className: 'dsc-secondary-nav' },
  pageRows.map(row => h('button', { key: row.id, type: 'button', className: 'dsc-secondary-item' + (row.id === panel.activePanelId ? ' is-active' : ''), 'aria-current': row.id === panel.activePanelId ? 'page' : undefined, onClick: () => pick(row.id) }, h(Icon, { name: category === 'tasks' ? 'tasks' : row.id === SKILLS_PANEL_ID ? 'skill' : 'plugins' }), row.label)))
```

Only the props listed inside `h(Tree, {...})` are new. The `more`, `tasks`, `plugins`, `skills`, and extension branches are reproduced above unchanged so the edit can be applied mechanically without guessing at surrounding syntax.

Keep `viewMenuPanel` and all three `Popover` definitions in `makeSidebarChrome`; only its anchor target moves.

#### Reason

The trigger must be in the same toolbar as the add button and must remain reachable after switching to “合并显示”. Passing the existing anchor/state into the tree reuses the menu and host store without creating a second state owner.

#### Risk

- `viewAnchor` is now attached inside a child component; the Popover is rendered by `makeSidebarChrome`. This is supported by the existing `useRef` anchor pattern, but the ref must be passed unchanged, not re-created inside `WorkspaceTree`.
- If `view` exists but `onToggleViewMenu` is missing (old fixture), the trigger is intentionally not rendered; production always supplies both.
- Moving the toolbar outside `.dsc-tree-scroll` makes it fixed while the list scrolls. This matches the native section header but changes the current scroll behavior; verify project pagination and scrollbar behavior.
- In flat mode the project fold control is replaced by a static “会话” label. Do not keep a “项目” fold button that no longer controls anything.

#### Verification

```bash
npm run build
node --test scripts/test-sidebar-recents.mjs
```

Expected: both new tests pass; all existing sidebar recents/pagination/pin/drag tests pass.

---

### Step 3

#### Target

- File: `scripts/test-theme.mjs`
- Test: `composer width axis and active row styles ship in the generated bundle`.

#### Current Behavior

The test currently asserts:

```js
assert.doesNotMatch(css, /\.dsc-thread\.is-active[^{]*\{[^}]*(font-weight|font-size|transform|scale)/);
assert.match(css, /\.dsc-project\[data-contains-current\]/);
```

This forbids every active-title weight and does not check that the blue folder rule is gone.

#### Change

Replace the two lines above with:

```js
assert.doesNotMatch(css, /\.dsc-thread\.is-active\s*\{[^}]*(font-size|transform|scale)/);
assert.match(css, /\.dsc-thread\.is-active\s+\.dsc-thread-title[^{]*\{[^}]*font-weight:\s*500/);
assert.match(css, /\.dsc-thread\.is-active\s+\.dsc-thread-title-text[^{]*\{[^}]*font-weight:\s*500/);
assert.doesNotMatch(css, /\.dsc-project\[data-contains-current\][^{]*svg[^{]*\{[^}]*--cx-accent-soft/);
assert.doesNotMatch(css, /\.dsc-project\[data-contains-current\][^{]*\.dsc-project-main[^{]*\{[^}]*font-weight/);
```

The first regex uses `\.dsc-thread\.is-active\s*\{` so it matches only the row rule itself. It must not use `[^{]*\{`, because that would also reach the descendant `.dsc-thread-title` rule and wrongly reject the required weight.

Because the implementation writes both selectors in one comma-separated rule, the two positive assertions can only pass if the CSS text contains the combined selector. Write the rule on one line exactly as:

```css
.dsc-thread.is-active .dsc-thread-title, .dsc-thread.is-active .dsc-thread-title-text { font-weight: 500; }
```

Then `assert.match(css, /\.dsc-thread\.is-active[^{]*font-weight:\s*500/)` is also valid and simpler. Use whichever form matches the final formatting; the required semantic is that both selectors resolve to 500 and no `font-size` appears in either rule.

Add one assertion for the shared toolbar action cluster:

```js
assert.match(css, /\.dsc-tree-actions\s*\{[^}]*display:\s*flex/);
```

#### Reason

The new requirement allows a weight increase but still forbids active-title enlargement. The old assertion would fail the intended implementation, so the test contract must be narrowed. The new negative assertions encode “folder not blue” and “project title not bold”.

#### Risk

- Regex `[^{]*` is intentionally scoped to one rule block; avoid adding nested braces to the selector.
- Keep the existing `.dsc-view-option` assertion; the menu markup is unchanged.

#### Verification

```bash
node --test scripts/test-theme.mjs
```

Expected: fail on the missing `.dsc-tree-actions` rule and missing active-title `font-weight: 500`, while existing theme tests remain green.

---

### Step 4

#### Target

- File: `src/style.css`
- Rules:
  - `.dsc-tree-tools`
  - `.dsc-project[data-contains-current] .dsc-project-main`
  - `.dsc-project[data-contains-current] .dsc-project-main svg`
  - `.dsc-thread.is-active`

#### Current Behavior

```css
.dsc-tree-tools { display: flex; gap: 4px; align-items: center; padding: 6px 8px 12px; }
.dsc-project[data-contains-current] .dsc-project-main { color: var(--cx-text); font-weight: 500; }
.dsc-project[data-contains-current] .dsc-project-main svg { color: var(--cx-accent-soft); }
.dsc-thread.is-active { background: var(--cx-sidebar-selected); border-radius: 12px; box-shadow: inset 0 0 0 0.5px var(--cx-border-l1), 0 1px 2px rgb(0 0 0 / 0.08); }
```

#### Change

Add an action cluster directly after the `.dsc-tree-tools` rule:

```css
.dsc-tree-actions { display: flex; align-items: center; gap: 4px; margin-left: auto; }
```

Keep the current-project text color but remove the bold weight:

```css
.dsc-project[data-contains-current] .dsc-project-main { color: var(--cx-text); }
```

Delete the blue folder rule entirely:

```css
/* deleted: .dsc-project[data-contains-current] .dsc-project-main svg { color: var(--cx-accent-soft); } */
```

Add the active-session weight rule immediately after `.dsc-thread.is-active`:

```css
/* 激活会话只加重标题字重；字号继续继承 .dsc-ui，避免行高和布局跳动。 */
.dsc-thread.is-active .dsc-thread-title,
.dsc-thread.is-active .dsc-thread-title-text { font-weight: 500; }
```

Do not add `font-size`, `transform`, `scale`, or a light-theme override for these rules.

#### Reason

The folder should inherit the row’s neutral `currentColor`; project and session titles already share 14px by inheritance. The only new emphasis is the active session title weight, exactly matching the confirmed requirement.

#### Risk

- The active title will be slightly wider; `ThreadTitle` measures overflow and may begin marqueeing earlier. That is expected and must not be “fixed” with a fixed width.
- `--cx-accent-soft` is used elsewhere (archive undo, update dot, workspace focus outline). Do not change the token itself; remove only the project-icon rule.
- If the current-project text color remains darker than idle rows, that is a deliberate subtle state cue. Do not add a second weight to compensate.

#### Verification

```bash
npm run build
node --test scripts/test-theme.mjs
node --test scripts/test-sidebar-recents.mjs
```

Expected: theme assertions pass, sidebar placement tests pass, and the generated CSS contains the new rule but no project accent rule.

---

### Step 5

#### Target

- File: `lib/client.js` (generated)
- File: `docs/plans/2026-12-08-sidebar-view-entry-and-row-typography-implementation-plan.md` (Execution Log only)
- Commands: targeted tests and `npm test`.

#### Current Behavior

`lib/client.js` is generated from `src/chrome.js`, `src/sidebar-pins.js`, `src/client.js`, all CSS sources, and assets by `scripts/build.mjs`. Tests import the generated bundle.

#### Change

Run the build again after all source edits and confirm the bundle contains:

```bash
npm run build
```

Expected output includes a line of the form:

```text
Built @xinxing1708/dsh-codex-style@0.4.0: client <size> bytes, navigation <size> bytes
```

Then update the Execution Log in this plan document with each completed step. Do not change the bundle by hand.

#### Reason

The test suite reads `lib/client.js`; source-only changes are not sufficient. Recording the execution log keeps the plan’s tracking section current.

#### Risk

- Build output may differ in byte size; only the `Built ...` success line and exit code matter.
- Do not bump the package version or regenerate `dist/` in this step.

#### Verification

```bash
node --test scripts/test-sidebar-recents.mjs scripts/test-theme.mjs scripts/test-sidebar-pins.mjs
```

Expected: all three files pass with zero failures.

---

### Step 6

#### Target

- Whole repository test suite.
- Browser-level visual verification of the sidebar.
- Plan document final checklist.

#### Current Behavior

`package.json` contains `npm run build` and a long `npm test` command; there is no separate lint or typecheck script.

#### Change

Run the complete suite:

```bash
npm test
```

Then perform a browser check in the running DSH window (or a Playwright/Chromium fixture that mounts the generated sidebar markup):

1. Open the home sidebar in grouped mode.
2. Confirm the toolbar action cluster order is “视图选项” then “添加工作区”.
3. Open “视图选项” and verify `aria-expanded="true"`; select “合并显示”.
4. Confirm the toolbar remains and the “会话” label is shown.
5. Switch back to “分项目显示”.
6. Confirm project folder stroke is neutral (not `--cx-accent-soft`).
7. Read computed styles:
   - project title: `font-size` equals session title `font-size` (expected `14px`);
   - idle session title: `font-weight: 400`;
   - active session title: `font-weight: 500`;
   - project title: `font-weight: 400`.

Record the exact command output and computed values in the Execution Log.

#### Reason

Unit tests verify structure and CSS text, but only a rendered page confirms cascade, inheritance, ref anchoring, and the actual toolbar order in both grouping modes.

#### Risk

- If Playwright is unavailable, use the existing DSH desktop window and browser developer tools; record that the visual check was manual.
- Do not “fix” unrelated visual differences found during the browser pass; report them as out-of-scope findings.

#### Verification

Expected:

```text
npm test: 0 failed
```

plus the browser checks above. If any check fails, stop and document a Plan Adjustment rather than silently editing additional files.

---

## 4. Changed Files Tracking

Recorded from the actual implementation result, not from the pre-execution plan.

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-08-sidebar-view-entry-and-row-typography-implementation-plan.md` | Add | Created the implementation plan and recorded the executed verification and results. |
| `scripts/test-sidebar-recents.mjs` | Modify | Added `treeTools` / `treeActions` helpers and two regression tests covering toolbar placement, action order, sliders icon, menu-open state, and the flat-mode “会话” label. |
| `scripts/test-theme.mjs` | Modify | Narrowed the active-row assertion to forbid only enlargement, required both active-title selectors to resolve to 500, rejected the blue project-folder rule and project-title weight, and required `.dsc-tree-actions` to be a flex row. |
| `src/chrome.js` | Modify | Removed the brand-row view-options trigger, closed the view menu when leaving the home section, and passed `viewAnchor` / `viewMenuOpen` / `onToggleViewMenu` into `WorkspaceTree`. |
| `src/client.js` | Modify | Added the `sliders` icon path, accepted the view-menu contract, hoisted the toolbar out of the scroll region for both grouping modes, and placed view options before add workspace in `.dsc-tree-actions`. |
| `src/style.css` | Modify | Added the right-aligned `.dsc-tree-actions` cluster, removed the project-folder accent color and project-title weight, and added the active-session title `font-weight: 500` without changing size. |
| `lib/client.js` | Modify | Regenerated by `npm run build`; the bundle now ships the new toolbar markup, sliders icon, and row typography rules. |

## 5. Verification Checklist

### Main flow

- [x] Grouped mode shows `.dsc-tree-tools` with a `.dsc-tree-actions` cluster containing “视图选项” then “添加工作区”.
- [x] The view trigger opens the existing root menu; submenu actions still call `view.actions.setGroupBy` / `setOrderBy` / `setArchivedFilter` (covered by `view options write the host workspace view store`).
- [x] Flat mode still shows the toolbar and allows switching back to grouped mode.
- [x] Project folders are neutral in both current-project and non-current-project states.
- [x] Project and session titles share the inherited 14px size.
- [x] Active session title weight is 500; idle session and project title weight are 400.

### Related flows

- [x] Search open/close does not remove the toolbar or leave an orphan popover (the toolbar renders unconditionally and the menu closes when leaving home).
- [x] Manual session drag still calls `insertSessionBefore` once with the expected anchor.
- [x] Pin and archive actions still keep sessions in their project and sync the archive filter.
- [x] Project drag still calls `insertBefore` and renders the insertion marker.
- [x] Pagination (5 projects / 5 sessions / 20 recent) still works with the toolbar outside the scroll region.

### Edge cases

- [x] No projects/sessions: the toolbar renders and the add button remains usable (toolbar sits outside the conditional list branches).
- [x] Old host with no view store: the view trigger is absent; add button and project list remain functional via the `view && typeof onToggleViewMenu === 'function'` guard.
- [x] Long titles: the active rule adds no `font-size`; marquee measurement is unchanged in kind.
- [x] `workspace-tree` or an unknown future `groupBy`: the toolbar remains visible and no dead project toggle is rendered (only `flat` is special-cased).
- [x] Sidebar collapsed/expanded: the trigger stays attached to a mounted node while the menu is open (anchor lives in the tree; the menu closes when leaving home).

### Test

- [x] `node --test scripts/test-sidebar-recents.mjs` — 19 passed, 0 failed.
- [x] `node --test scripts/test-theme.mjs` — 9 passed, 0 failed.
- [x] `node --test scripts/test-sidebar-pins.mjs` — included in the 33-test targeted run, all passed.
- [x] `npm test` — 281 tests, 254 passed, 27 skipped, 0 failed.

### Build

- [x] `npm run build` succeeds and prints `Built @xinxing1708/dsh-codex-style@0.4.0: client 626599 bytes, navigation 260 bytes`.
- [x] `lib/client.js` contains `const PLUGIN_VERSION = "0.4.0"` and the new toolbar/typography rules.
- [x] No manual edits to `lib/client.js`.

### Lint

- [x] `package.json` has no lint script; no separate lint command is configured, and none was added.
- [x] The full existing test suite was re-run as the style/regression gate.

### Typecheck

- [x] `package.json` has no typecheck script and the source is JavaScript; no TypeScript tooling was added.
- [x] Edited `h()` calls were inspected for balanced arguments and consistent quoting; the bundle parses and every test executes it.

### Rendered browser check

Executed with a temporary Playwright fixture outside the repository, loading the generated `CSS_TEXT` from `lib/client.js`. Measured results:

| Measurement | Result |
| ----------- | ------ |
| Action order | `["视图选项", "添加工作区"]` |
| Actions right-aligned in toolbar | `true` |
| Actions inside toolbar row | `true` |
| Project title font-size | `14px` |
| Active session title font-size | `14px` |
| Idle session title font-size | `14px` |
| Project title font-weight | `400` |
| Active session title font-weight | `500` |
| Idle session title font-weight | `400` |
| Project folder color | `rgb(252, 252, 252)` |
| Accent token | `#339cff` (folder does not use it) |
| Active row radius unchanged | `12px` |

## 6. Plan Adjustment

Status: **not required at plan creation**.

If execution reveals a necessary change outside section 4, stop and append:

```text
### Plan Adjustment N

Original plan:
<the step and exact text being changed>

New finding:
<the concrete code fact that invalidates the plan>

Why the plan must change:
<the behavior or test that cannot be satisfied under the current scope>

Additional file/scope:
<exact path and the minimal added change>

Waiting for approval.
```

Do not continue coding until the adjustment is approved.

---

## 7. Execution Log

### Step 1 Completed

Modified:

- `scripts/test-sidebar-recents.mjs`

Changes:

- Added `treeTools` / `treeActions` helpers.
- Added `view options sit beside add workspace in every grouping mode`.
- Added `toolbar is shared by grouped and flat lists`.

Reason:

- Encode trigger placement, action order, sliders icon, menu-open state, and flat-mode toolbar presence before implementation.

Verification:

- `node --test scripts/test-sidebar-recents.mjs` → 17 passed, 2 failed exactly on the missing toolbar/action cluster, as expected for a red test.

### Step 2 Completed

Modified:

- `src/client.js`
- `src/chrome.js`
- `lib/client.js` (generated by build)

Changes:

- Added the `sliders` path to the local icon map.
- Extended `WorkspaceTree` with `viewAnchor`, `viewMenuOpen`, and `onToggleViewMenu`.
- Introduced `flatGrouping` and hoisted `projectHeading` out of the scroll region so both grouping modes render the toolbar.
- Added `.dsc-tree-actions` containing view options then add workspace; flat mode shows a static “会话” label instead of the project fold button.
- Removed the brand-row view trigger, kept the search button, closed the view menu when leaving home, and passed the anchor/menu contract into the tree.

Reason:

- Satisfy the confirmed placement requirement without creating a second menu state or losing the entry in “合并显示”.

Verification:

- `npm run build` succeeded (client 626403 bytes).
- `node --test scripts/test-sidebar-recents.mjs` → 19/19 passed.

### Step 3 Completed

Modified:

- `scripts/test-theme.mjs`

Changes:

- Narrowed the active-row negative assertion to forbid only `font-size` / `transform` / `scale`.
- Added positive assertions for both active-title selectors at `font-weight: 500`.
- Added negative assertions for the blue project-folder rule and project-title `font-weight`.
- Added the `.dsc-tree-actions { display: flex }` assertion.

Reason:

- The previous assertion forbade every active weight, which directly conflicts with the confirmed requirement.

Verification:

- `node --test scripts/test-theme.mjs` failed only on the expected missing active-title weight; the remaining theme tests passed.

### Step 4 Completed

Modified:

- `src/style.css`
- `scripts/test-theme.mjs` (removed one over-broad assertion)
- `lib/client.js` (generated by build)

Changes:

- Added `.dsc-tree-actions { display: flex; align-items: center; gap: 4px; margin-left: auto; }`.
- Removed `.dsc-project[data-contains-current] .dsc-project-main svg { color: var(--cx-accent-soft); }`.
- Removed `font-weight: 500` from `.dsc-project[data-contains-current] .dsc-project-main`, keeping its text color.
- Added `.dsc-thread.is-active .dsc-thread-title, .dsc-thread.is-active .dsc-thread-title-text { font-weight: 500; }` with no size change.

Reason:

- The folder must inherit the neutral row color; project and session titles already share 14px; only the active session gets slight emphasis.

Verification:

- `npm run build` succeeded (client 626599 bytes).
- `node --test scripts/test-theme.mjs` → 9/9 passed.
- `node --test scripts/test-sidebar-recents.mjs` → 19/19 passed.

Note:

- An extra assertion added during Step 3 (`doesNotMatch /[data-contains-current]/`) was too broad: it also rejected the intentionally retained current-project text color. It was removed before completion; no production behavior was affected.

### Step 5 Completed

Modified:

- `lib/client.js` (regenerated)
- `docs/plans/2026-12-08-sidebar-view-entry-and-row-typography-implementation-plan.md`

Changes:

- Re-ran the build after all source edits.
- Confirmed the bundle version and the new rules.

Reason:

- Tests read the generated bundle, so source-only edits are insufficient.

Verification:

- `npm run build` → `Built @xinxing1708/dsh-codex-style@0.4.0: client 626599 bytes, navigation 260 bytes`.
- `node --test scripts/test-sidebar-recents.mjs scripts/test-theme.mjs scripts/test-sidebar-pins.mjs` → 33 passed, 0 failed.

### Step 6 Completed

Modified:

- `docs/plans/2026-12-08-sidebar-view-entry-and-row-typography-implementation-plan.md`

Changes:

- Ran the full suite.
- Ran a temporary Playwright fixture against the generated CSS and recorded computed styles.
- Updated this plan's Changed Files Tracking, checklist, and execution log from the actual results.

Reason:

- Confirm cascade, inheritance, action order, and layout in a real rendering engine.

Verification:

- `npm test` → 281 tests, 254 passed, 27 skipped, 0 failed.
- Rendered check → action order correct, actions right-aligned in the toolbar, all title font sizes 14px, project/idle weights 400, active weight 500, folder color `rgb(252, 252, 252)` (not accent blue), active radius unchanged at 12px.
