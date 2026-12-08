# Sidebar Sections, Codex Rail Icons, and Live Reasoning Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the three confirmed defects: separate the sidebar “置顶” section from the project section without removing pinned sessions from their projects, replace the four custom rail glyphs with the supplied Codex artwork, and show live reasoning summaries plus expandable reasoning content while a turn is running.

**Architecture:** Keep DSH host stores as the only data owners. `WorkspaceTree` continues deriving project memberships and pinned shortcuts from `ctx.workspaces.list`; the change is limited to rendering a clear project section and section-local toolbar. Rail artwork is embedded in the plugin’s own `assets/icons.json` from the exact Codex sprite symbols supplied by the user, with a fill-specific style boundary in the existing `PrototypeIcon` wrapper. Reasoning remains the host `ReasoningRow`; the plugin only removes its own summary-hiding CSS and extends its existing disclosure animation selector to cover the host reasoning row.

**Tech Stack:** JavaScript client bundle (`src/client.js`, `src/chrome.js`, `src/body.js`), CSS (`src/style.css`, `src/body.css`, `assets/chrome.css`), Cordis client slots, host workspace/pin stores, React `createElement`, Node test runner, VM contract fixtures, and Playwright/Chromium against an installed DSH `app.asar`.

## Global Constraints

- Original request scope is exactly three defects:
  1. Projects must be visibly grouped under the project section, not under “置顶”.
  2. The left rail must use the supplied Codex home / calendar-checkmark / plugin / ellipsis glyphs; the SVG is the icon and its `span` is the container.
  3. While a session runs, both “正在思考” and “思考” process rows must expose live reasoning content.
- Read the current files before editing. Preserve existing line endings per file (`src/client.js`, `src/chrome.js`, `src/style.css`, `src/body.css`, and `scripts/test-sidebar-recents.mjs` are CRLF).
- Only files in §4 may be modified. Any additional file requires a Plan Adjustment and approval before editing.
- Do not add dependencies, services, persistence keys, icon CDNs, runtime network fetches, or project-level pin state.
- Do not hand-edit `lib/client.js`; regenerate it with `npm run build`.
- Do not modify DSH host source, `src/host.mjs`, `cordis.patch.yml`, `package.json`, locale files, or unrelated styles.
- Preserve pinned sessions inside their owning projects. “置顶” is a shortcut section, not a replacement for project membership.
- Preserve the host `ReasoningRow`, `ReasoningContent`, disclosure state, Tool row presentation, turn-process grouping, and body smoothing behavior.
- Do not add a second reasoning body component. First remove the plugin CSS that hides the host output; replace JS only if the installed-host browser regression proves it is necessary.
- Do not commit, tag, publish, or push. This workspace is not a git repository.
- No version bump is part of this plan.

---

# Implementation Plan

## 1. Goal

### Modification goal

1. Render “置顶”, “项目”, and “最近” as three distinct sections in grouped sidebar mode.
2. Give the project section its own heading/container so project rows are no longer visually owned by the “置顶” heading.
3. Keep the existing project toolbar behavior: `视图选项`, `添加工作区`, project collapse, project pagination, drag/drop, hover cards, menus, archive visibility, and search.
4. Replace rail `home`, `tasks`, `plugins`, and `more` artwork with the exact Codex glyphs requested by the user.
5. Keep the rail buttons’ accessible names, active state, hover preview, pin context menu, and navigation dispatch unchanged.
6. Stop hiding the host reasoning summary and process-row leading content while a turn runs.
7. Keep the host reasoning row independently expandable with live-updated content in both running and settled states.
8. Reuse the existing expansion animation infrastructure for reasoning rows.

### Not included

- No project-level pinning; DSH has no public `pinnedWorkspaceIds` state.
- No removal of pinned sessions from projects.
- No redesign of the rail, sidebar shell, settings menu, or native third-party navigation.
- No new icon component, icon font, sprite loader, CDN request, or runtime asset fetch.
- No replacement of the host reasoning row/content component.
- No new reasoning Markdown renderer, reasoning store, or streaming protocol.
- No change to host model selection, reasoning effort, permissions, sessions, attachments, tools, or approval flows.
- No broad refactor of `WorkspaceTree`, `mountBodyExpansion`, `mountBodySmoothing`, or `mountBodyToolEntrance`.
- No visual redesign beyond the section boundary needed to make project ownership explicit.

### Success criteria

- With pinned sessions present, grouped mode shows a “置顶” section whose rows are shortcuts and a separate “项目” section containing all projects.
- A pinned session still appears both in “置顶” and inside its owning project, leading ordinary project rows when automatic order is active.
- The project toolbar and project list live inside the project section and disappear in search and flat modes; search shows only “搜索结果”, flat mode shows only “全部对话”.
- Rail `首页`, `定时任务`, `自定义`, and `更多` use the supplied Codex glyph artwork and remain operable in expanded/collapsed states.
- Running reasoning exposes the host real title/summary and expands to live reasoning content; no CSS pseudo-element replaces the summary with “正在思考”.
- Completed reasoning retains its disclosure state and content.
- Existing unit, VM, and real-host regression tests pass or are explicitly reported as skipped with the missing precondition.

---

## 2. Current Understanding

### 2.1 Sidebar project / pinned flow

Current call chain:

```text
src/client.js apply()
  -> ctx.slots.inject('sidebar.workspaces')
     -> makeSidebarChrome()                         src/chrome.js:338
        -> makeWorkspaceTree()                      src/client.js:560
           -> useSource(ctx.sessions.list)
           -> useSource(ctx.workspaces.list)
           -> groups useMemo                        src/client.js:636-672
           -> projectHeading                        src/client.js:827-833
           -> main grouped render                   src/client.js:900-930
```

Facts confirmed from source:

- `visible` is derived from the host session list and host workspace memberships.
- `groups.projects` adds every visible session to each owning project, including pinned sessions.
- `groups.pins` independently collects pinned visible sessions.
- Automatic ordering deliberately puts pinned rows before ordinary rows inside a project, using host `pinnedSessionIds` order.
- The current grouped render places `projectHeading` outside `.dsc-tree-scroll`, then renders the “置顶” section, then the project fold, then “最近”.
- Consequence: the project rows physically follow the “置顶” title, and the project toolbar is detached from the project rows. This is the rendering defect reported in image 1.
- The host has no project-pin state. `pinnedSessionIds` is registry-global session pin state; removing a pinned session from its project would change host semantics.
- Flat and search modes have their own headings and must not inherit the grouped section split.

### 2.2 Rail icon flow

Current call chain:

```text
src/chrome.js makeNavigationRail()             src/chrome.js:276-313
  -> item('home', '首页', 'home', ...)
  -> item('tasks', '定时任务', 'tasks', ...)
  -> item('plugins', '自定义', 'plugins', ...)
  -> hasMore && item('more', '更多', 'more', openMore)
  -> Icon('more') or PrototypeIcon(name)
  -> assets/icons.json                         build input
  -> scripts/build.mjs PROTOTYPE_ICONS         embedded JSON
```

Facts confirmed from source:

- `PrototypeIcon` already renders `span.dsc-proto-icon > injected svg`, satisfying the required container structure.
- `home`, `tasks`, and `plugins` currently use hand-drawn stroke-only artwork.
- `more` bypasses `PrototypeIcon` and uses `Icon({ name: 'more', size: 20 })`.
- `src/style.css` applies `fill: none; stroke: currentColor; stroke-width: 1.4` to every `.dsc-proto-icon svg`; fill-only glyphs would be drawn incorrectly.
- The exact requested Codex sprite symbols are available and have been extracted:
  - `codex-icon-home-fill-light-20`
  - `codex-icon-calendar-checkmark-fill-light-20`
  - `codex-icon-plugin-light-20` (the long custom path supplied by the user)
  - `codex-icon-ellipsis-horizontal-light-20`
- The plugin must not use `<use href="/cdn/...">` because the asset belongs to the host and is not guaranteed across versions/offline use.
- `assets/chrome.css` has plugin-specific opacity/color rules for `.rail__plugin-icon`; they must remain useful for the new fill artwork.

### 2.3 Live reasoning flow

Current call chain:

```text
host conversation.chat.node (assistant-step)
  -> host AssistantNodeView
  -> host ReasoningRow
       data-variant="think"
       data-state="running" | "ok"
       data-expanded
       data-disclosure-row
       collapsed summary span[data-streaming]
       expanded conversation.chat.reasoning.body
  -> plugin src/body.js mountCodexBody()
       registers only turn-process
       does not replace reasoning body
  -> plugin src/body.css
       hides reasoning leading and summary
       hides process shimmer
       substitutes pseudo-element content '正在思考'
```

Facts confirmed from source:

- The host reasoning row already emits the required state and disclosure attributes.
- The host already registers a default reasoning body; replacing it is unnecessary for the basic display path.
- The plugin currently hides the reasoning leading element and summary, causing the reported missing content.
- The plugin currently suppresses the host thinking shimmer and paints “正在思考” with `::after`.
- The plugin’s generic disclosure reveal rule already animates content following `[data-disclosure-header]`, but `mountBodyExpansion` does not recognize the reasoning row as an expand control.
- The body smoothing path deliberately excludes reasoning roots via `DSC_BODY_REASONING`; this must remain unchanged.
- Tool title entrance logic excludes `[data-process-activity="thinking"]`; it must continue to exclude thinking so reasoning does not receive tool-only shimmer behavior.

### 2.4 Confirmed impact scope

Direct edits:

- `src/client.js`
- `src/style.css`
- `assets/icons.json`
- `src/chrome.js`
- `assets/chrome.css`
- `src/body.css`
- `src/body.js`
- `scripts/test-sidebar-recents.mjs`
- `scripts/test-client.mjs`
- `scripts/test-theme.mjs`
- `scripts/test-body-reasoning.mjs`
- generated `lib/client.js` after build

Read-only inspections / likely no change:

- `src/sidebar-pins.js` — navigation pin adapter, not session pin state.
- `src/chrome.js useNativeExtensionNavigation` — native third-party rail integration, not owned rail glyphs.
- `src/client.js groups useMemo` — current sorting and dual membership are already correct.
- `scripts/test-body-work-steps.mjs` — must be run because reasoning is part of process groups.
- `scripts/test-body-smoothing.mjs` — must be run because reasoning streaming must remain outside the reveal effect.
- `src/host.mjs`, `cordis.patch.yml`, `package.json` — unchanged.

### 2.5 Requirement / code discrepancy

The confirmed requirement says “项目归项目，置顶归置顶”, while the host data model defines “置顶” as a shortcut section whose sessions remain in their owning project. The code and prior documented behavior follow the host model. This plan therefore interprets the requirement as a **section ownership and visual grouping fix**, not as deletion of pinned sessions from projects. No requirement text is changed; this discrepancy is explicit.

---

## 3. Implementation Steps

### Step 1

#### Target

- File: `scripts/test-sidebar-recents.mjs`
- Module: `WorkspaceTree` VM fixture
- Function: test helpers near line 90 and grouped-mode tests near line 220

#### Current Behavior

- Tests verify totals of pinned and project rows but do not assert section order or ownership.
- `treeTools(tree)` finds the toolbar anywhere in the tree, so it cannot prove the toolbar belongs to the project section.
- There is no assertion that the project section has an independent heading/container.
- Existing semantics that must remain are already covered by `test('a pinned session remains in its project and leads ordinary project rows')`.

#### Change

1. Add a section helper after `treeTools`/`treeActions`:

```js
const treeSection = (tree, name) => all(tree, n =>
  n.type === 'section' && n.props['data-dsc-sidebar-section'] === name)[0];
const treeScroll = tree => all(tree, byClass('dsc-tree-scroll'))[0];
```

2. Add this regression directly before the existing `view options sit beside...` test:

```js
test('grouped sidebar separates pinned shortcuts from the project section', async () => {
  const f = await fixture();
  const tree = f.render();
  assert.deepEqual(
    treeScroll(tree).children.filter(node => node?.type === 'section')
      .map(node => node.props['data-dsc-sidebar-section']),
    ['pinned', 'projects', 'recent'],
    'pinned, projects, and recent are independent top-level sections'
  );
  assert.ok(treeSection(tree, 'projects'), 'project section exists');
  assert.ok(treeSection(tree, 'pinned'), 'pinned section exists');
  assert.ok(all(treeSection(tree, 'projects'), byClass('dsc-tree-tools')).length === 1,
    'the toolbar belongs to the project section');
  assert.ok(all(treeSection(tree, 'projects'), byClass('dsc-project-list')).length === 1,
    'project rows belong to the project section');
  assert.equal(all(treeSection(tree, 'pinned'), byClass('dsc-project-list')).length, 0,
    'pinned section does not contain project rows');
  assert.deepEqual(ids(treeSection(tree, 'pinned')), ['p']);
  assert.deepEqual(projectIds(tree), ['one', 'two']);
});
```

3. Extend the existing flat/search expectations with precise structural assertions:

```js
test('flat and search render no project section wrapper', async () => {
  const f = await fixture();
  f.view.groupBy = 'flat';
  let tree = f.render({ view: f.view });
  assert.equal(treeSection(tree, 'projects'), undefined);
  assert.equal(treeSection(tree, 'pinned'), undefined);
  f.view.groupBy = 'workspace';
  tree = f.render({ view: f.view, query: 'Alpha' });
  assert.equal(treeSection(tree, 'projects'), undefined);
  assert.equal(treeSection(tree, 'pinned'), undefined);
  assert.equal(all(treeScroll(tree), byClass('dsc-section-title'))[0].children[0], '搜索结果');
});
```

4. Do not change the existing assertion that `p` appears in project `one`; it is the guard against removing pinned rows from projects.

#### Reason

The defect is structural and visual; asserting row counts alone cannot catch a render that places project rows under the pinned title.

#### Risk

The helper uses React-component-shaped objects and the fixture’s closed fold rendering. The new section wrapper must therefore be a plain `section` node, not a component, or `all()` will not find it.

#### Verification

```bash
node --test scripts/test-sidebar-recents.mjs
```

Expected before implementation: the new tests fail because `data-dsc-sidebar-section` does not exist and the project heading/rows are outside a project section. Expected after Step 3: all sidebar tests pass.

---

### Step 2

#### Target

- File: `src/client.js`
- Component: `WorkspaceTree`
- Functions/blocks: `projectHeading` near line 827; grouped render near lines 900-932

#### Current Behavior

`projectHeading` is rendered once before `.dsc-tree-scroll`. The grouped branch renders a pinned `section`, then a project `ProjectFold`, then a recent `section`. Project rows have no independent project-section wrapper, and the toolbar is outside the scroll area.

#### Change

1. Keep the existing `projectHeading` markup and all button behavior. Do not change the view-options or add-workspace handlers.
2. Remove the standalone `projectHeading,` child from the outer `.dsc-workspaces` node.
3. Replace the grouped branch with this structure (preserve all existing child props and callbacks):

```js
: h(React.Fragment, null,
  pinned.size > 0 && h('section', {
    'data-dsc-sidebar-section': 'pinned'
  },
    h('div', { className: 'dsc-section-title' }, '置顶'),
    groups.pins.map(s => row(s))),
  h('section', {
    'data-dsc-sidebar-section': 'projects',
    'aria-labelledby': 'dsc-sidebar-projects-title'
  },
    projectsOpen
      ? h(React.Fragment, null,
        h('div', { id: 'dsc-sidebar-projects-title' }, projectHeading),
        h(ProjectFold, { open: projectsOpen, className: 'dsc-project-list-fold' },
          () => h('div', { className: 'dsc-project-list' },
            (allProjects ? workspaces.items : workspaces.items.slice(0, PROJECT_LIMIT)).map(projectRow),
            workspaces.items.length > PROJECT_LIMIT &&
              moreButton('projects', allProjects, () => setAllProjects(value => !value)))))
      : h('div', { id: 'dsc-sidebar-projects-title' }, projectHeading)),
  h('section', { 'data-dsc-sidebar-section': 'recent' },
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
        () => setRecentLimit(limit => limit >= visible.length ? SESSION_PAGE_SIZE : limit + SESSION_PAGE_SIZE))))))
```

4. Keep the `query` branch and `flatGrouping` branch exactly as they are, with no `data-dsc-sidebar-section` wrapper.
5. Keep the empty/loading rows, archive checkbox, popovers, dialogs, and hover cards as siblings/children in their current positions unless the tree requires them to be reindented.
6. Do not change `groups useMemo`, `memberships`, `workspaceOf`, `currentId`, or any sorting logic.
7. Because `projectHeading` contains refs, rendering it under the projects section must not duplicate it in the same render. Use exactly one instance.

If any behavior mismatch appears during implementation (for example the project toolbar must remain mounted when the project fold is closed), stop and record a Plan Adjustment before deviating from this structure.

#### Reason

This makes the project section the owner of its toolbar and rows and physically separates it from the pinned shortcut section while preserving host pin semantics.

#### Risk

- Moving `projectHeading` inside `.dsc-tree-scroll` changes scrolling behavior: the toolbar now scrolls with the list. This is required for section ownership, but it is a visual behavior change; verify the toolbar remains reachable.
- The `aria-labelledby` target is the toolbar wrapper, not a text node. Keep it stable and unique; it does not add user-visible copy.
- The project section heading is the existing toolbar toggle, so no new “项目” string is introduced.
- `ProjectFold` must remain inside the projects section; moving it outside would recreate the original defect.

#### Verification

```bash
node --test scripts/test-sidebar-recents.mjs
```

Expected: new section-order tests pass; pinned/project/recent row counts stay `3` for `a` and `3` for `p`; existing drag/drop, pagination, view-option, and search tests remain green.

---

### Step 3

#### Target

- File: `src/style.css`
- Selectors: `.dsc-tree-tools`, `.dsc-section-title`, `.dsc-project-fold`, `.dsc-project-list`
- Optional plugin-owned selector: `[data-dsc-sidebar-section]`

#### Current Behavior

- `.dsc-tree-tools` uses `padding: 12px 0 4px 8px`.
- `.dsc-section-title` uses `padding: 12px 8px 6px`.
- The project fold has no section-level separation.
- Section titles are plain inline blocks with no shared section rhythm.

#### Change

1. Add a section boundary and stable spacing:

```css
.dsc-tree-scroll > [data-dsc-sidebar-section] { display: block; min-width: 0; }
.dsc-tree-scroll > [data-dsc-sidebar-section] + [data-dsc-sidebar-section] { margin-top: 4px; }
.dsc-tree-scroll > [data-dsc-sidebar-section="projects"] > #dsc-sidebar-projects-title { position: relative; }
```

2. Keep the existing toolbar padding and section-title typography unchanged. Do not add a border, background card, or new color token.
3. If the project toolbar now scrolls with the list and the first section is “置顶”, preserve the top spacing by leaving `.dsc-tree-tools` padding intact. Do not duplicate the same padding through both a title and wrapper.
4. Ensure the existing `.dsc-project-fold` animation still targets:

```css
.dsc-project-fold[data-open=true] > .dsc-project-clip > :is(.dsc-project-children, .dsc-project-list, .dsc-recent-list)
```

No selector may be changed to require a removed wrapper.

#### Reason

The React structure alone can still look like one continuous block if sections share the same title padding and no vertical boundary. This is the minimal visual enforcement of distinct ownership.

#### Risk

Adding vertical margins can shift the list by a few pixels. Keep the change limited to section gaps; do not alter row height, line height, font size, icon size, or toolbar dimensions.

#### Verification

```bash
node --test scripts/test-theme.mjs
```

Plus a browser check at 1280×900 and 1600×1000:
- “置顶” rows are followed by a visible project toolbar/title.
- Project rows are clearly inside the project block.
- Project fold animation still starts and ends cleanly.
- No extra blank line appears when there are no pinned sessions.

---

### Step 4

#### Target

- File: `scripts/test-client.mjs`
- Fixture: new `railFixture()` near `moreFixture()`
- Test: new rail artwork test before the existing “more entry selects...” test

#### Current Behavior

No test asserts that `home`, `tasks`, `plugins`, and `more` use plugin-owned prototype icons. `more` currently uses the generic `Icon`, and `assets/icons.json` has no `more` entry.

#### Change

1. Add a small VM fixture that loads the generated bundle and exposes `PrototypeIcon` and `PROTOTYPE_ICONS`:

```js
async function railFixture() {
  let plugin;
  const React = {
    Component: class {}, Fragment: 'fragment',
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) }),
    useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
    useMemo: fn => fn(), useCallback: fn => fn,
    useRef: current => ({ current }), useEffect() {}, useLayoutEffect() {},
    useSyncExternalStore: (_, snapshot) => snapshot(), useId: () => 'rail-fixture'
  };
  const store = value => ({ getSnapshot: () => value, subscribe: () => () => {}, set() {} });
  const window = { __ModuleLoader__: { load: definition => {
    plugin = definition.factory(name => {
      if (name === 'react') return React;
      if (name === 'react-dom') return { createPortal: node => node };
      if (name === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: store };
      return {};
    });
  } }, localStorage: { getItem: () => null } };
  const document = {
    body: {}, documentElement: { hasAttribute: () => false },
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {}
  };
  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', 'module.exports.fixture = { PrototypeIcon, PROTOTYPE_ICONS }; return module.exports;');
  new Script(bundle).runInNewContext({ window, document, console: { warn() {}, error() {} }, queueMicrotask, requestAnimationFrame: () => 1, cancelAnimationFrame() {} });
  return plugin.fixture;
}
```

2. Add the artwork test:

```js
test('rail uses the plugin Codex artwork for home, tasks, plugins, and more', async () => {
  const { PrototypeIcon, PROTOTYPE_ICONS } = await railFixture();
  for (const name of ['home', 'tasks', 'plugins', 'more']) {
    assert.equal(Object.prototype.hasOwnProperty.call(PROTOTYPE_ICONS, name), true, name + ' artwork exists');
    const icon = PrototypeIcon({ name });
    assert.equal(icon.type, 'span');
    assert.equal(icon.props.className, 'dsc-proto-icon ');
    assert.match(icon.props.dangerouslySetInnerHTML.__html, /^<svg\b/);
    assert.match(icon.props.dangerouslySetInnerHTML.__html, /viewBox="0 0 20 20"/);
  }
  assert.match(PROTOTYPE_ICONS.home, /dsc-rail__fill-icon/);
  assert.match(PROTOTYPE_ICONS.tasks, /dsc-rail__fill-icon/);
  assert.match(PROTOTYPE_ICONS.more, /dsc-rail__fill-icon/);
  assert.match(PROTOTYPE_ICONS.plugins, /dsc-rail__plugin-icon/);
});
```

3. Add an assertion on the rail item’s child shape. Extend the fixture to expose `makeNavigationRail` if needed, or keep the test at the `PrototypeIcon` contract level and add one source-level assertion:

```js
const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
assert.doesNotMatch(bundle, /icon === 'more' \? h\(Icon/);
assert.match(bundle, /PrototypeIcon, \{ name: icon \}/);
```

#### Reason

This locks both asset availability and the render path, including the previously special-cased `more` icon.

#### Risk

`PrototypeIcon` is not currently exported; expose it only inside the test bundle seam, not as a plugin public API. VM objects use a different realm, so compare strings and primitive fields only.

#### Verification

```bash
node --test scripts/test-client.mjs
```

Expected before implementation: `more` asset missing and/or the bundle still contains the `Icon('more')` branch. Expected after Steps 5-7: pass.

---

### Step 5

#### Target

- File: `assets/icons.json`
- Keys: `home`, `tasks`, `plugins`, `more`

#### Current Behavior

`home` and `tasks` are simple stroke drawings; `plugins` is a short stroke plug; no `more` key exists.

#### Change

Replace the three affected values and add `more`, preserving valid JSON. Use these exact values:

```json
{
  "home": "<svg class=\"dsc-rail__fill-icon\" width=\"20\" height=\"20\" aria-hidden=\"true\" viewBox=\"0 0 20 20\"><path d=\"M10 2.5c.281 0 .547.031.828.094.64.187 1.203.625 2.016 1.265l3.094 2.375c.53.422.906.703 1.187 1.078.234.297.406.657.5 1.032.125.406.125.828.125 1.422V14c0 .453 0 .828-.031 1.14a2.35 2.35 0 0 1-.219.922 2.4 2.4 0 0 1-1.031 1.016c-.282.14-.578.203-.907.235-.312.015-.687.015-1.124.015h-1.735a.66.66 0 0 1-.656-.656v-2.5c0-1.14-.922-2.047-2.047-2.047a2.044 2.044 0 0 0-2.047 2.047v2.5a.66.66 0 0 1-.656.656H5.563c-.438 0-.829 0-1.125-.015-.329-.032-.625-.094-.907-.235A2.3 2.3 0 0 1 2.5 16.063a2.35 2.35 0 0 1-.219-.922c-.031-.297-.031-.688-.031-1.141V9.766c0-.594 0-1.016.125-1.422.094-.375.266-.735.5-1.031.281-.375.656-.657 1.188-1.079L7.156 3.86c.813-.64 1.375-1.078 2.016-1.265A3.7 3.7 0 0 1 10 2.5\"/></svg>",
  "tasks": "<svg class=\"dsc-rail__fill-icon\" width=\"20\" height=\"20\" aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill-rule=\"evenodd\" clip-rule=\"evenodd\"><path d=\"M13.328 1.828c.375 0 .672.297.672.672v.578h.61a3.13 3.13 0 0 1 3.124 3.14v8.391c0 1.735-1.39 3.141-3.125 3.141H5.391a3.13 3.13 0 0 1-3.125-3.14V6.218c0-1.735 1.39-3.14 3.125-3.14H6V2.5a.664.664 0 1 1 1.328 0v.578h5.344V2.5c0-.375.297-.672.656-.672m-.5 5.86a.64.64 0 0 0-.547.28l-3.156 4.688-1.469-1.578a.65.65 0 0 0-.484-.203.664.664 0 0 0-.672.656c0 .172.063.328.188.453l1.859 2a.9.9 0 0 0 .64.282.86.86 0 0 0 .735-.391l3.453-5.156a.67.67 0 0 0 .125-.375.664.664 0 0 0-.672-.656\"/></svg>",
  "plugins": "<svg class=\"dsc-rail__plugin-icon\" width=\"20\" height=\"20\" aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill-rule=\"evenodd\" clip-rule=\"evenodd\"><path d=\"M10.516 1.875c5.203 0 7.797 3.844 7.797 7.313 0 1.468-.625 2.984-1.704 3.843a3.23 3.23 0 0 1-2.03.719c-.657 0-1.345-.203-2.032-.61-.672.532-1.484.907-2.36.907-.812 0-1.624-.328-2.28-1.016l-.032-.047-1.266-1.328-.062-.062a.9.9 0 0 1-.188-.547c0-.219.094-.453.266-.625l.219-.203-.985-1.016a.7.7 0 0 1-.187-.469.66.66 0 0 1 .656-.656c.172 0 .36.063.485.188l.984 1.03 1.797-1.733-.985-1.016a.664.664 0 0 1 .469-1.125c.188 0 .36.062.485.203l.984 1.016c.266-.25.437-.454.828-.454.234 0 .469.094.64.266l1.298 1.375c.64.656.953 1.422.953 2.203s-.313 1.5-.766 2.11c.406.203.766.28 1.078.28.453 0 .844-.155 1.203-.421.703-.578 1.203-1.656 1.203-2.812 0-2.829-2.078-5.97-6.468-5.97-3.657 0-6.813 2.782-7.063 6.313-.015.172-.015.36-.015.531 0 3.704 2.718 6.72 6.765 6.735 1.61 0 3.203-.406 4.313-1.266a.667.667 0 0 1 1.078.531c0 .188-.094.391-.266.516-1.406 1.094-3.328 1.547-5.125 1.547-4.828 0-8.094-3.672-8.094-8.062 0-.22 0-.422.016-.626.297-4.28 4.094-7.562 8.39-7.562m-2.641 9.188.969 1.015.031.031c.406.422.86.61 1.313.61.062 0 .109-.016.156-.016.531-.047 1.11-.312 1.656-.844.484-.468.938-1.125.938-1.828 0-.422-.172-.86-.579-1.281l-.984-1.031z\"/></svg>",
  "more": "<svg class=\"dsc-rail__fill-icon\" width=\"20\" height=\"20\" aria-hidden=\"true\" viewBox=\"0 0 20 20\"><path d=\"M4.172 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M10 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M15.828 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3\"/></svg>"
}
```

Keep the existing `settings` and `newChat` entries untouched in the final file. The displayed object above lists only changed/added keys.

#### Reason

These are the exact geometries of the requested Codex symbols. Embedding them keeps the rail deterministic and offline-safe, with no runtime dependency on the host CDN.

#### Risk

The JSON values are large and easy to corrupt; validate with `JSON.parse` after editing. Keep all quotes escaped as shown.

#### Verification

```bash
node -e "const d=require('./assets/icons.json'); for (const k of ['home','tasks','plugins','more']) { if (!d[k] || !d[k].startsWith('<svg')) throw new Error(k); } console.log(Object.keys(d).join(','))"
npm run build
```

Expected: `home,tasks,plugins,settings,newChat,more` (order may differ) and build succeeds.

---

### Step 6

#### Target

- File: `src/chrome.js`
- Function: `makeNavigationRail`, `PrototypeIcon`

#### Current Behavior

`makeNavigationRail` renders `more` with `Icon`, all other glyphs with `PrototypeIcon`. There is no distinct class boundary for fill artwork beyond the SVG’s own class.

#### Change

1. In the `item` child expression, change:

```js
}, icon === 'more' ? h(Icon, { name: 'more', size: 20 }) : h(PrototypeIcon, { name: icon }));
```

to:

```js
}, h(PrototypeIcon, { name: icon }));
```

2. Keep `item()` accessible names and all event handlers unchanged.
3. Do not add a new icon component or alter `Icon`; it is still used elsewhere.
4. Keep the `home`, `tasks`, `plugins`, and `more` call sites and their labels unchanged.

#### Reason

`more` must use the same plugin-owned artwork path as the other rail glyphs; otherwise the supplied ellipsis asset would be unused.

#### Risk

`PrototypeIcon` must never be called before `PROTOTYPE_ICONS` is defined. In the bundle, `PROTOTYPE_ICONS` is declared before the source blocks, so this is safe. Verify build output.

#### Verification

```bash
node --test scripts/test-client.mjs
```

Expected after assets and CSS: the rail-artwork test passes; no `Icon` fallback remains for `more`.

---

### Step 7

#### Target

- File: `src/style.css`
- Selectors: `.dsc-proto-icon svg`, new `.dsc-proto-icon svg.dsc-rail__fill-icon`
- File: `assets/chrome.css`
- Selectors: `.rail__plugin-icon`, `.rail__item:hover .rail__plugin-icon`, `.rail__item--active .rail__plugin-icon`

#### Current Behavior

Every injected SVG is forced to `fill: none; stroke: currentColor; stroke-width: 1.4`, which destroys fill-only glyphs. `.rail__plugin-icon` uses `stroke-width` and opacity suitable for the old line drawing.

#### Change

1. Keep the existing base rule unchanged:

```css
.dsc-proto-icon svg {
  display: block;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
```

2. Add a fill-only override directly after it:

```css
.dsc-proto-icon svg.dsc-rail__fill-icon {
  fill: currentColor;
  stroke: none;
}
```

3. In `assets/chrome.css`, keep `.rail__plugin-icon` opacity/color behavior but remove the obsolete stroke-width dependency:

```css
.rail__plugin-icon {
  color: #efefef;
  opacity: .5;
  transition: opacity var(--cx-dur-fast) var(--cx-ease);
}
```

4. Keep the hover/active rule:

```css
.rail__item:hover .rail__plugin-icon,
.rail__item--active .rail__plugin-icon {
  opacity: 1;
  color: #fcfcfc;
}
```

5. Keep the existing light-theme overrides `light .rail__plugin-icon` and `light .rail__item--active .rail__plugin-icon`.

#### Reason

Fill glyphs must inherit `currentColor` without a stroke outline, while existing stroke glyphs (`settings`, `newChat`) keep their current appearance.

#### Risk

If the fill override is not scoped to `.dsc-rail__fill-icon`, every prototype icon becomes fill-only and regressions appear in settings and new-chat. Keep the scoping exact.

#### Verification

```bash
node --test scripts/test-theme.mjs
npm run build
```

Browser check:
- Home/tasks/more are solid silhouettes.
- Plugin stays a filled path with its intended opacity.
- Settings and new-chat still look unchanged.
- Hover/active colors work in light and dark.

---

### Step 8

#### Target

- File: `scripts/test-theme.mjs`
- Test: CSS assertions at the end of the file

#### Current Behavior

There is no assertion that the generated body CSS has stopped hiding reasoning summaries or substituted “正在思考”.

#### Change

Add this test at the end of `scripts/test-theme.mjs`:

```js
test('generated body CSS keeps host reasoning content visible', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const cssMatch = bundle.match(/\bconst\s+BODY_CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(cssMatch, 'BODY_CSS_TEXT literal must exist');
  const css = JSON.parse(cssMatch[1]);
  assert.doesNotMatch(css, /content:\s*'正在思考'/);
  assert.doesNotMatch(css, /@keyframes\s+dsc-body-thinking/);
  assert.doesNotMatch(css, /\[data-variant="think"\] \[data-disclosure-row\] > :first-child\s*\{\s*display:\s*none/);
  assert.doesNotMatch(css, /\[data-variant="think"\] \[data-disclosure-row\] > span:last-child > span:first-child > span:not\(:first-child\)\s*\{\s*display:\s*none/);
  assert.match(css, /\[data-variant="think"\]/);
  assert.match(css, /\[data-disclosure-row\]\[data-expandable\]/);
});
```

Do not remove the existing “turn duration label matches...” test.

#### Reason

The CSS hiding rules are the direct cause of the reported invisible reasoning content; a generated-bundle assertion prevents them from being reintroduced.

#### Risk

The regexes must match the serialized CSS after `JSON.stringify`, where quotes are escaped. The test parses `BODY_CSS_TEXT` first, so it evaluates plain CSS. Recheck after build.

#### Verification

```bash
npm run build
node --test scripts/test-theme.mjs
```

Expected before implementation: assertions fail because `content: '正在思考'`, `@keyframes dsc-body-thinking`, and the hide selectors exist. Expected after Step 9: pass.

---

### Step 9

#### Target

- File: `src/body.css`
- Blocks: reasoning hide/substitution block at lines 36-41; `@keyframes dsc-body-thinking` at line 97; reduced-motion thinking override at line 175

#### Current Behavior

The plugin hides reasoning leading/summary and replaces the thinking shimmer with a CSS pseudo-element. It also defines an animation used only by that pseudo-element.

#### Change

1. Delete the entire block beginning with:

```css
/* 思考不显示前导图标和摘要，展开时沿用宿主实时或已完成的正文。 */
```

through the `::after { content: '正在思考'; ... }` rule, stopping before:

```css
/* 灰色正文操作行；失败/停止颜色及详情内容沿用宿主。 */
```

2. Delete:

```css
@keyframes dsc-body-thinking { from { background-position: 130% 0; } to { background-position: -30% 0; } }
```

3. Delete the reduced-motion rule that only references the removed pseudo-element:

```css
body[data-dsc-codex-body] [data-process-activity="thinking"]::after {
  animation: none !important;
  color: var(--dsc-body-running) !important;
  background: none !important;
}
```

4. Leave these existing rules intact:
   - `[data-process-activity]` width/alignment
   - `[data-step-process-icon]` size and opacity
   - `[data-step-process-chevron]` hidden-until-hover behavior
   - `[data-chat-flow] :is([data-tool], [data-variant="think"]) [data-disclosure-row][data-expandable]::after` disclosure arrows
   - Tool title shimmer rules with `:not([data-process-activity="thinking"])`
   - Generic `[data-disclosure-header]:not([data-tool] *) + *` reveal animation

5. Do not add new reasoning display rules in this step beyond removing the hiding/substitution behavior.

#### Reason

This is the minimal direct fix for missing reasoning content. It restores host text, icons, and shimmer instead of recreating them with plugin CSS.

#### Risk

- The `@keyframes dsc-body-thinking` string must be removed only once; the keyframe exists solely for the deleted pseudo-element.
- The reduced-motion selector is nested in a media block; remove only that rule, not the whole block.
- Do not accidentally remove the disclosure arrow rule for `[data-variant="think"]`.

#### Verification

```bash
npm run build
node --test scripts/test-theme.mjs
```

Expected: the new generated-CSS test passes; existing body CSS tests remain green.

---

### Step 10

#### Target

- File: `src/body.js`
- Function/constant: `DSC_BODY_EXPAND_CONTROL`; `mountBodyExpansion` opening branch

#### Current Behavior

Reasoning disclosures are not recognized as expand controls. The generic content reveal may apply, but the plugin does not run its measured height/opacity expansion for reasoning rows.

#### Change

1. Extend the expand-control selector:

```js
const DSC_BODY_EXPAND_CONTROL = '.dsc-body-turn__label[aria-expanded], [data-process-activity][aria-controls][aria-expanded], [data-sample="bash"][aria-expanded], [data-tool] [data-disclosure-row][aria-expanded], [data-variant="think"] [data-disclosure-row][aria-expanded]';
```

2. Extend the `prior` snapshot condition so reasoning rows use the same hidden-target handling as the existing turn/process branches:

```js
if (opening && control.matches('.dsc-body-turn__label, [data-process-activity], [data-variant="think"] [data-disclosure-row]')) {
```

3. Keep `dscBodyExpansionTargets` fallback unchanged: for non-bash, non-process controls it uses `dscBodyDetails(control)`, which finds the sibling after `[data-disclosure-header]`. The reasoning body is that sibling, so no special-case branch is required.
4. Do not add reasoning to `DSC_BODY_TOOL_ACTIVITY`, `DSC_BODY_TOOL_LABEL`, tool entrance observers, or body smoothing roots.
5. Do not register a replacement `conversation.chat.reasoning.body` in this step. The host already registers one. Only if the real-host regression still shows an empty body should a new Plan Adjustment propose a pass-through body registration.

#### Reason

The host ReasoningRow already supplies the disclosure state and body; the plugin only needs to include that control in its existing expansion observer to match the rest of the body presentation.

#### Risk

Reasoning controls are divs with `aria-expanded` and a click handler, not buttons. The existing keydown guard (`control.tagName === 'BUTTON'`) is unaffected because the mouse click path is used for reasoning. Ensure `Element.prototype.animate` remains the only prerequisite; reduced motion returns early as before.

#### Verification

```bash
node --test scripts/test-body-work-steps.mjs
node --test scripts/test-body-reasoning.mjs
```

Expected after Step 11: running reasoning can be expanded and collapsed with the plugin animation; body smoothing still excludes reasoning.

---

### Step 11

#### Target

- File: `scripts/test-body-reasoning.mjs`
- Real-host fixture; running-state test assertions

#### Current Behavior

The test verifies that the fixture-injected reasoning body is expandable and updates, but it does not assert that:
- the host summary is visible rather than hidden by plugin CSS;
- no pseudo-element replaces the host thinking shimmer;
- the disclosure row receives the plugin expansion path.

#### Change

1. Immediately after the existing summary assertion:

```js
assert.ok(await first.locator('span[data-streaming]').count(), 'running reasoning summary shares the streaming attribute');
```

add:

```js
const summary = first.locator('[data-disclosure-row] span[data-streaming]');
await summary.waitFor({ state: 'visible' });
assert.ok((await summary.textContent()).trim().length > 0, 'running reasoning shows its real host summary text');
assert.equal(await first.evaluate(node => getComputedStyle(node, '::after').content), 'none',
  'thinking row does not replace content with a CSS pseudo-element');
```

2. After the first expansion assertion:

```js
assert.equal(await firstRow.getAttribute('aria-expanded'), 'true');
```

add:

```js
assert.equal(await first.evaluate(node => node.hasAttribute('data-expanded')), true,
  'host reasoning row exposes its expanded state');
```

3. Keep all existing checks for:
- zero body smoothing admissions on reasoning;
- live text updates while the body is open;
- collapse and reopen;
- local process group collapse/reopen;
- settled-state retention;
- switching sessions.

4. Add a reduced-motion assertion near the existing reduced-motion block:

```js
await page.locator('[data-chat-node-key="first"] [data-disclosure-row]').click();
assert.equal(await page.locator('[data-chat-node-key="first"] [data-fixture-reasoning-body]').isVisible(), true,
  'reduced motion still reveals reasoning content');
```

Only add this if `first` remains mounted at that point; otherwise use the existing `second` row and verify visibility after toggle.

#### Reason

This turns the user-visible requirement into a real-host regression and catches both the CSS hiding defect and a missing expansion path.

#### Risk

The test depends on `DSH_ASAR`, Playwright, and Chromium. If any is unavailable, the suite reports `SKIP`; do not claim real-host verification in that case. The pseudo-element check must handle `content: none` versus `content: normal` depending on browser serialization; use `assert.equal(...content, 'none')` only if the installed Chromium reports that value in a dry run; otherwise accept both `'none'` and `'normal'` while still requiring no visible “正在思考” text.

#### Verification

```bash
set DSH_ASAR=D:/Program Files/DeepSeekHarness/resources/app.asar
node --test scripts/test-body-reasoning.mjs
```

Expected:
- Running reason summary is visible and non-empty.
- Expanding the row reveals the fixture body.
- Streaming updates are visible.
- Completion preserves open state.
- Local process-group folding/reopening still works.
- Reduced motion still reveals content.

---

### Step 12

#### Target

- File: `lib/client.js` (generated)
- Command: `npm run build`
- Optional record: `CHANGELOG.md` only if the user later authorizes release notes (not part of this plan)

#### Current Behavior

`lib/client.js` is generated from `src/*` and `assets/icons.json`.

#### Change

Run the build and confirm the generated bundle contains the new section markers, fill-icon class, and reasoning CSS cleanup.

#### Reason

The shipped plugin loads `lib/client.js`; source-only edits do not affect the installed UI.

#### Risk

The build script concatenates the source files; changes in `src/chrome.js` and `src/client.js` share one closure. A duplicate identifier would fail at build time.

#### Verification

```bash
npm run build
node --check lib/client.js
```

Expected build output reports the new client size and `node --check` exits 0.

---

### Step 13

#### Target

- Verification only; no source changes unless a failure reveals a real defect in the Plan

#### Current Behavior

The repository test script runs all VM and host-dependent suites.

#### Change

Run the full test suite and record exact pass/fail/skip counts.

#### Reason

The changes touch sidebar rendering, navigation, theme CSS, body CSS, and body behavior; targeted tests alone do not cover cross-effects.

#### Risk

Host-dependent suites skip without `DSH_ASAR`/Playwright/Chromium. Record skips separately and do not count them as passes.

#### Verification

```bash
npm test
```

Expected:
- All non-skipped tests pass.
- No new warnings or unhandled rejections.
- Any skip is explicitly identified with its missing precondition.

---

## 4. Changed Files Tracking

Final actual change set for this implementation:

| File | Action | Reason |
| ---- | ------ | ------ |
| `src/client.js` | Modify | Render pinned, projects, and recent as independent sections; keep the single project toolbar available in grouped/search/flat modes and keep the project toggle mounted while rows collapse |
| `src/style.css` | Modify | Add project/recent section separation and a fill-only SVG override scoped to rail fill/plugin glyphs |
| `assets/icons.json` | Modify | Replace home and tasks with the supplied Codex fill glyphs, preserve the supplied long plugin path, and add the ellipsis glyph |
| `src/chrome.js` | Modify | Route the `更多` rail item through `PrototypeIcon` instead of the generic `Icon` |
| `assets/chrome.css` | Modify | Remove the obsolete stroke-width dependency from `.rail__plugin-icon` now that the plugin glyph is fill-based |
| `src/body.css` | Modify | Remove host reasoning summary hiding, the `正在思考` pseudo-element, its keyframes, and its reduced-motion-only override |
| `src/body.js` | Modify | Include host reasoning disclosure rows in the existing measured expansion observer and opening-state branch |
| `scripts/test-sidebar-recents.mjs` | Modify | Add grouped section-order/ownership tests, project toolbar availability while collapsed, and flat/search section-absence assertions; share project/section test helpers |
| `scripts/test-client.mjs` | Modify | Add rail artwork contract coverage and verify all three tested rail items use the shared prototype icon path |
| `scripts/test-theme.mjs` | Modify | Assert generated BODY CSS keeps host reasoning visible and no longer contains the hiding/substitution rules |
| `scripts/test-body-reasoning.mjs` | Modify | Assert real host summary visibility, expanded state, and reduced-motion disclosure behavior in addition to existing streaming/fold checks |
| `lib/client.js` | Modify (generated) | Regenerated bundle after all source/asset edits; contains section markers, fill glyphs, and reasoning fixes |
| `docs/plans/2026-12-08-sidebar-sections-rail-icons-live-reasoning-implementation-plan.md` | Modify | Record the preflight adjustment and final actual changed-file tracking plus verification evidence |

Explicitly not changed:

- `src/sidebar-pins.js`
- `src/host.mjs`
- `cordis.patch.yml`
- `package.json`
- locale files
- DSH host installation files
- `CHANGELOG.md` unless separately approved

---

## 5. Verification Checklist

### Main flow

- [ ] Grouped sidebar with pinned sessions: “置顶” is an independent shortcut section.
- [ ] “项目” is an independent section with its own toolbar and project rows.
- [ ] “最近” remains independent and contains pinned and ordinary sessions.
- [ ] Pinned session still appears in both “置顶” and its owning project.
- [ ] Pinned session leads ordinary rows in automatic project ordering.
- [ ] Project collapse/expand still works and does not affect the pinned section.
- [ ] Project pagination remains inside the project section.
- [ ] Rail home, tasks, plugins, and more show the supplied Codex artwork.
- [ ] Rail labels, active state, hover preview, and pin context menu still work.
- [ ] Running reasoning shows the host summary/title and expands to live content.
- [ ] Completed reasoning retains open state and content.
- [ ] Reopening after collapse restores content.

### Related flows

- [ ] Search shows “搜索结果” only, with no project/pinned section wrapper.
- [ ] Flat grouping shows “全部对话” only, with no project/pinned section wrapper.
- [ ] Multiple project membership still yields multiple project entries.
- [ ] Archived visibility, archive toggle, and pinned archived behavior unchanged.
- [ ] Project drag/drop and manual session order still call the same host APIs once.
- [ ] Tool rows, command rows, edit/write/read-image icons, and tool shimmer unchanged.
- [ ] Reasoning streaming remains excluded from body smoothing.
- [ ] Local `data-chat-group-part="reasoning"` folding still works.
- [ ] Turn-level “已处理” folding still hides/restores reasoning with other process content.
- [ ] Native third-party rail entries remain aligned and operable.

### Edge cases

- [ ] No pinned sessions: no empty “置顶” section and no extra gap.
- [ ] No projects: project section shows the existing empty state without a dead toolbar.
- [ ] Every project collapsed: project section heading/toolbar remains visible and reachable.
- [ ] Project with no visible sessions: existing empty-project row behavior remains.
- [ ] Search with no matches: existing “没有匹配的对话” message remains.
- [ ] Light and dark themes: section boundaries and fill glyphs are visible.
- [ ] Reduced motion: reasoning content is visible without the height animation.
- [ ] Reasoning text becomes empty: host row returns null; plugin adds no empty block.
- [ ] Reasoning is interrupted/failed: content and status remain visible.
- [ ] Window resize: rail glyphs and project section remain aligned.

### Test

```bash
node --test scripts/test-sidebar-recents.mjs
node --test scripts/test-sidebar-pins.mjs
node --test scripts/test-client.mjs
node --test scripts/test-theme.mjs
node --test scripts/test-body-work-steps.mjs
node --test scripts/test-body-reasoning.mjs
```

- [ ] Every non-skipped test passes.
- [ ] Skips are recorded with the missing `DSH_ASAR`, Playwright, or browser precondition.
- [ ] No new warnings or unhandled rejections.

### Build

```bash
npm run build
```

- [ ] Build exits 0.
- [ ] Generated `lib/client.js` contains `data-dsc-sidebar-section="projects"`.
- [ ] Generated `lib/client.js` contains `dsc-rail__fill-icon`.
- [ ] Generated `lib/client.js` does not contain `content: '正在思考'`.
- [ ] Generated `lib/client.js` does not contain `@keyframes dsc-body-thinking`.
- [ ] Generated `lib/client.js` still contains `[data-variant="think"] [data-disclosure-row]`.

### Lint

- [ ] No linter is configured in `package.json`; do not invent or install one.
- [ ] Use `node --check lib/client.js` and `node --check lib/host.js` as syntax checks.
- [ ] Inspect modified source for accidental whitespace-only or line-ending-wide churn.

### Typecheck

- [ ] No TypeScript project or typecheck script exists in this package; do not add one.
- [ ] Treat `node --check` plus the Node test runner as the available static verification.

### Full suite

```bash
npm test
```

- [ ] Record pass/fail/skip totals exactly.
- [ ] Do not claim host behavior is verified when the host-dependent tests skipped.

---

## Execution Log

### Step 1–3 Completed

Changed:

- `scripts/test-sidebar-recents.mjs`
- `src/client.js`
- `src/style.css`

Summary:

- Added section helpers and regressions for pinned/projects/recent ownership, project-toolbar availability while collapsed, and flat/search absence.
- Rendered grouped mode as independent pinned, projects, and recent sections while retaining one project toolbar; search/flat keep the toolbar outside the scroll area.
- Added section-level spacing only.

Verification:

- `node --test scripts/test-sidebar-recents.mjs` → 22/22 pass.

### Step 4–7 Completed

Changed:

- `scripts/test-client.mjs`
- `assets/icons.json`
- `src/chrome.js`
- `src/style.css`
- `assets/chrome.css`

Summary:

- Added rail artwork contract coverage.
- Replaced home/tasks, preserved the supplied long plugin path, and added the ellipsis glyph.
- Routed `更多` through `PrototypeIcon`.
- Applied fill-only styling to both rail fill and plugin classes.

Verification:

- `node --test scripts/test-client.mjs` → 23/23 pass.
- `npm run build` → 636190-byte client at this stage.

### Step 8–9 Completed

Changed:

- `scripts/test-theme.mjs`
- `src/body.css`

Summary:

- Added generated-CSS assertions for visible reasoning content.
- Removed summary hiding, the `正在思考` pseudo-element, its keyframes, and the reduced-motion-only override.

Verification:

- `node --test scripts/test-theme.mjs` → 11/11 pass.

### Step 10–11 Completed

Changed:

- `src/body.js`
- `scripts/test-body-reasoning.mjs`

Summary:

- Added the reasoning disclosure row to the existing expansion-control selector and opening-state branch.
- Extended real-host assertions for real summary text, expanded state, and reduced-motion disclosure.

Verification:

- `DSH_ASAR=... node --test scripts/test-body-reasoning.mjs` → 1/1 pass on DSH 0.2.2-rc.5.
- Source and built-bundle modes both pass.

### Step 12–13 Completed

Changed:

- `lib/client.js` (generated)
- `docs/plans/2026-12-08-sidebar-sections-rail-icons-live-reasoning-implementation-plan.md`

Summary:

- Regenerated the bundle and verified all required generated markers.
- Ran the enabled full suite with host and Chrome.

Verification:

- `npm run build` → exit 0, client 635449 bytes, navigation 260 bytes.
- `node --check lib/client.js && node --check lib/host.js` → pass.
- Full enabled suite: **291 tests, 291 pass, 0 fail, 0 skipped**.
- `git diff --check` → exit 0.

---

## Plan Adjustments

### 2026-12-08 · Preflight adjustment

#### Original plan

Step 2 rendered `projectHeading` only inside the project section and omitted it for search and flat modes.

#### New finding

The existing UI uses `projectHeading` for both the “视图选项 / 添加工作区” controls and the search/flat toolbar. Removing it from those branches would remove those controls in search and flat viewing modes. Collapsing the project list must also keep the project toggle mounted so it can be reopened.

#### Adjustment

- Keep the single `projectHeading` mounted outside `.dsc-tree-scroll` only for `query` and `flatGrouping` modes.
- In grouped mode, render the same single `projectHeading` inside the “projects” section, above the fold.
- Keep one instance only; never render two copies at once.
- Keep the project toggle visible while `projectsOpen` is false; only the project rows fold.
- Keep the user-supplied long plugin path for the plugin icon; do not substitute the sprite’s alternate plugin glyph.
- Apply the fill styling boundary to both `.dsc-rail__fill-icon` and `.dsc-rail__plugin-icon`.

#### Verification impact

`scripts/test-sidebar-recents.mjs` now asserts the project toolbar remains available for reopen when the project rows are collapsed.

If implementation reveals any of the following, stop and record a Plan Adjustment before continuing:

- The project section needs a different wrapper to keep refs/toolbar behavior correct.
- The host reasoning body is empty even after the CSS cleanup, requiring a pass-through body registration.
- The rail fill artwork requires a different class boundary to avoid affecting `settings`/`newChat`.
- Any new file, package, or persistence key becomes necessary.
- A test reveals that pinned sessions must be removed from projects to satisfy the user; that would contradict the confirmed data semantics and requires explicit approval.
