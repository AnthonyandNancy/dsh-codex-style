# Codex Style Six Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the six confirmed Codex-style plugin defects by reconnecting the plugin's custom UI to DSH's existing composer width axis, composer dock layout, workspace ordering API, and pin semantics.

**Architecture:** The plugin is a client-side Cordis/React injection layer built into `lib/client.js` from `src/*`. The implementation stays inside the existing plugin surface: CSS scope changes in `src/style.css`, workspace-tree derivation and drag wiring in `src/client.js`, and hero geometry removal in `src/chrome.js`. It does not add host RPCs, duplicate todo/goal state, or introduce project-level pin persistence.

**Tech Stack:** JavaScript (ES modules/CommonJS-style bundle), React 18 `createElement`, Cordis client slots, DSH workspace controller, CSS, Node test runner (`node --test`), Playwright/Chromium for browser layout checks.

## Global Constraints

- Do not modify code outside the files named in this plan without a Plan Adjustment and approval.
- Do not add new dependencies.
- Do not add a second todo, goal, project-order, or pin store.
- Use the host's existing public APIs: `ctx.workspaces.insertBefore()`, `ctx.workspaces.list`, `ctx.uiWorkspace.pinSession()`, `ctx.uiWorkspace.unpinSession()`, `conversation.input.dock`, and the shared composer CSS variables.
- Preserve host-owned editor, attachment, model, permission, send/stop, archive, and pin behavior.
- Keep the existing plugin style: Chinese comments for behavior boundaries, `h()` React factory calls, data-* anchors for host nodes, and minimal defensive checks.
- `lib/client.js` is generated; edit `src/*`, then run `npm run build`.
- Do not commit unless the user separately authorizes it.
- No project-level pin persistence: requirement 6 is implemented as “pinned sessions remain visible and lead within their project,” reusing the host's registry-global `pinnedSessionIds`.
- Requirement 2 is interpreted as restoring the already-shipped host Todo/Goal composer docks; it is not a new task-system implementation. If the user intended a different native Codex feature, stop and ask before changing scope.

---

## 1. Goal

### Modification goal

Deliver all six confirmed fixes:

1. Bottom composer dock cards (Todo, Goal, Queue) match the input card width.
2. Existing native composer task/goal docks remain available and are not covered by the hero headline.
3. Projects can be reordered by drag and drop.
4. The active session inside a project is visually emphasized with the correct active fill, radius, shadow, and title weight.
5. A tall composer no longer overlaps the hero headline (“我们要构建什么？”).
6. Pinning a session keeps it visible inside its project instead of removing it from the project tree.

### Not included

- No new task, todo, plan, goal, queue, or scheduling feature.
- No project-level pin state or new persistence schema.
- No change to host keyboard shortcuts, session drag-copy behavior, archive semantics, or workspace deletion.
- No refactor of `src/chrome.js`, `src/client.js`, or `src/style.css` beyond the named seams.
- No changes to `src/navigation.js`, `src/body.js`, `src/header.js`, `src/image-annotations*`, `src/sidebar-pins.js`, `src/host.mjs`, or `cordis.patch.yml`.
- No visual redesign of the sidebar beyond the active-row and project-row states required by defects 3 and 4.
- No changes to `package.json`, lockfiles, version, or release metadata.

### Success criteria

- In the hero state, `[data-slot="conversation.input.dock"]` and `[data-slot="conversation.composer.bar"]` have equal visual width within 1 CSS px at 1280×900 and 1600×1000.
- Todo and Goal cards remain visible above the input card, and the hero headline never intersects either card or the input card when the composer is one line, multi-line, and expanded to the host's 14-line cap.
- Dragging project A above project B calls `ctx.workspaces.insertBefore(A, B)` exactly once on release; reloading preserves the new order.
- The active project session has a visibly heavier title and a rounded active surface matching the reference; hover, keyboard focus, archived, running, and completion states remain distinct.
- A pinned session appears in both the “置顶” section and its owning project; in the project it precedes ordinary sessions.
- `npm run build` succeeds, `npm test` succeeds, and the browser checks in section 5 pass.

---

## 2. Current Understanding

### Current implementation

The plugin is installed as `@xinxing1708/dsh-codex-style` and contributes a client bundle through `dsh.client.inject`. The client source is assembled by `scripts/build.mjs` into `lib/client.js`.

The relevant client flow is:

```text
src/client.js apply()
  -> mountCodexTheme()
  -> register('sidebar.workspaces', makeSidebarChrome(...))
     -> makeWorkspaceTree()
        -> reads ctx.sessions.list
        -> reads ctx.workspaces.list
        -> reads ctx.uiSession.sessionStatus
        -> reads ctx.layout.panelInfo
        -> derives projects, pins, recents
        -> renders custom project/session rows
  -> register('conversation.hero.brand.mark', EmptyHero)
  -> register('conversation.hero.workspace', makeHeroWorkspace)
  -> composer width sync effect
```

The host composer flow is:

```text
[data-conversation-content]
  -> conversation.hero.frame (hoc)
     -> [data-conversation-scroll]
        -> [data-composer-seat]
           -> conversation.composer
              -> composerStack
                 -> conversation.input.dock  (todo, goal, queue)
                 -> conversation.composer.bar (input card)
```

The host defines the shared width axis on the conversation body:

- `--dsh-chat-content-width`
- `--dsh-composer-card-max-width`
- `--dsh-composer-side-clearance`
- `--dsh-composer-dock-inset`

Todo, Goal, and Queue dock components read those variables.

The plugin currently overrides only `conversation.composer.bar`, so the dock siblings do not receive the plugin's width overrides.

### Involved modules

| File | Responsibility |
| --- | --- |
| `src/client.js` | Client registration, workspace tree, rows, pin/archive actions, hero components, composer width sync |
| `src/chrome.js` | Sidebar shell, rail, hero geometry, empty hero headline |
| `src/style.css` | Plugin styles and host-anchor overrides |
| `scripts/test-sidebar-recents.mjs` | VM-level sidebar/project/pin regression tests |
| `scripts/test-client.mjs` | Bundle lifecycle and registration tests |
| `scripts/test-theme.mjs` | Theme/CSS token tests |
| `scripts/build.mjs` | Concatenates source into `lib/client.js` |
| `package.json` | `build` and `test` commands |

### Data flow and call chain

#### Projects and sessions

- `ctx.workspaces.list` is the host-authoritative snapshot:
  - `items[]` with `workspaceId`, `title`, `path`, `sessionIds[]`
  - `pinnedSessionIds[]`
  - `archivedSessionIds[]`
- `ctx.sessions.list` supplies session summaries:
  - `id`, `title`, `displayTitle`, `updatedAt`, `origin`, `blank`, `retainedBy`
- `ctx.uiSession.sessionStatus` supplies:
  - `running`
  - `pendingInteraction`
  - `completionUnread`
- `ctx.layout.panelInfo.activePanelId` distinguishes the conversation view (`null`) from global panels.
- The plugin derives `memberships`, `ordered`, `visible`, and `groups`.
- `groups.pins` is the separate “置顶” section.
- `groups.projects` currently excludes pinned sessions.
- `groups.ranked` currently sorts projects by latest visible session timestamp.

#### Project reordering

The host public service is:

```js
ctx.workspaces.insertBefore(workspaceId, beforeWorkspaceId?)
```

It persists the new workspace order and updates `ctx.workspaces.list`. The host native tree uses this API for drag-and-drop.

The plugin never calls it.

#### Session pinning

The host public actions are:

```js
ctx.uiWorkspace.pinSession(sessionId)
ctx.uiWorkspace.unpinSession(sessionId)
```

The host keeps a registry-global `pinnedSessionIds` array, most recently pinned first.

The plugin calls these actions but removes pinned sessions from project groups in its own derivation.

#### Hero and composer

The plugin currently:

- hides `[data-conversation-content][data-content-phase="hero"]`;
- makes the composer region absolute;
- exposes only composer bar, dock, and overlay;
- portals the hero headline to `document.body`;
- positions the headline at `area.top + area.height * 0.45`.

That removes the composer stack from normal flow and makes the headline independent of dock/input height.

### Confirmed impact scope

Directly impacted:

- `src/client.js`
- `src/chrome.js`
- `src/style.css`
- `scripts/test-sidebar-recents.mjs`
- a browser regression script or an existing browser test harness

Checked and not requiring changes:

- `src/sidebar-pins.js` (navigation pin adapter, not session pinning)
- `src/navigation.js`
- `src/body.js`
- `src/header.js`
- `src/image-annotations*`
- `src/host.mjs`
- `src/skills-host.mjs`
- `cordis.patch.yml`

---

## 3. Implementation Steps

### Step 1: Establish failing regression tests for sidebar pin and project behavior

#### Target

- File: `scripts/test-sidebar-recents.mjs`
- Function: `fixture()`, `paginationData()`, project assertions
- Module: custom `WorkspaceTree` test harness

#### Current Behavior

- The test fixture has no `ctx.workspaces.insertBefore`.
- The test explicitly asserts that a pinned session is absent from its project:
  ```js
  assert.deepEqual(ids(project(tree, 'p8')), [], 'pinned sessions retain their separate group');
  ```
- There is no assertion that a pinned session leads its project.
- There is no drag/drop test.

#### Change

Add host-action spies to the fixture. The host service is `ctx.workspaces.insertBefore`, not a method on the `list` store:

```js
const inserted = [];
ctx.workspaces.insertBefore = input?.insertBefore ?? (async (workspaceId, beforeWorkspaceId) => {
  inserted.push([workspaceId, beforeWorkspaceId]);
});
```

Return `inserted` from `fixture()`:

```js
return { catalog, workspaces, opened, status, completions, inserted, render: ... };
```

Replace the pinned-project assertion with:

```js
assert.deepEqual(ids(project(tree, 'p8')), ['project-8-only']);
assert.deepEqual(ids(recent(tree)).slice(0, 2), ['project-8-only', 'main-1']);
```

Because the project list will use host registry order instead of recency, also replace the preceding expectation:

```js
// old
assert.deepEqual(projectIds(tree), ['p8', 'p1', 'p2', 'p3', 'p4'], 'pinned recent activity still ranks the project');
// new
assert.deepEqual(projectIds(tree), ['p1', 'p2', 'p3', 'p4', 'p5'], 'project order follows the host registry');
```

and change the test title from “by latest conversation” to “in host order.”

The original test moves `project-8-only` to the newest timestamp. Keep that mutation, but assert it no longer reorders the project:

```js
assert.deepEqual(projectIds(tree), ['p1', 'p2', 'p3', 'p4', 'p5'], 'session recency does not reorder projects');
```

Then set the host order explicitly and assert it is honored:

```js
f.workspaces.set({
  ...data.workspaces,
  items: [...data.workspaces.items].reverse(),
});
tree = f.render();
assert.equal(projectIds(tree)[0], 'p8', 'project order follows the host registry');
```

Add a test for project pin visibility:

```js
test('a pinned session remains in its project and leads ordinary project rows', async () => {
  const f = await fixture();
  const tree = f.render();
  openProject(tree, 'one');
  assert.deepEqual(ids(project(tree, 'one')), ['p', 'a']);
});
```

Add a drag test after the implementation seam exists:

```js
test('dropping the second project before the first calls the host insertBefore once', async () => {
  const f = await fixture();
  const tree = f.render();
  const rows = all(treeProjects(tree), n => n.type === 'section');
  const target = all(rows[0], byClass('dsc-project'))[0];
  const source = all(rows[1], byClass('dsc-project'))[0];
  source.props.onDragStart({
    dataTransfer: { effectAllowed: 'move', setData() {} },
    preventDefault() {},
  });
  target.props.onDragOver({
    preventDefault() {},
    stopPropagation() {},
    clientY: 1,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' },
  });
  target.props.onDrop({
    preventDefault() {},
    stopPropagation() {},
    clientY: 1,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' },
  });
  assert.deepEqual(f.inserted, [['two', 'one']]);
});
```

#### Reason

The existing tests encode the opposite of requirement 6. New tests must fail before implementation so the change is verified against the intended behavior.

#### Risk

- The VM fixture does not implement real browser drag events; the fake event must contain only the fields the component reads.
- Existing tests may rely on project order by recency. Those assertions must be reviewed, not blindly deleted.

#### Verification

Run:

```bash
npm run build
node --test scripts/test-sidebar-recents.mjs
```

Expected before implementation:

- the pinned-project test fails because the row is absent;
- the drag test fails because no drag handler or `insertBefore` call exists.

---

### Step 2: Make the composer width axis apply to dock siblings

#### Target

- File: `src/style.css`
- Selectors:
  - `body[data-dsh-codex-style] [data-slot="conversation.composer.bar"]`
  - `body[data-dsh-codex-chrome] [data-slot="conversation.composer.bar"]`
  - new selector for the composer stack / composer region

#### Current Behavior

The plugin sets:

```css
body[data-dsh-codex-style] [data-slot="conversation.composer.bar"] {
  --dsh-composer-card-max-width: calc(var(--cx-composer-stack-w) - 32px);
}
```

The dock is a sibling of the composer bar, so it uses the host default width.

#### Change

Add a width-scope rule on the composer region that contains both dock and bar. Use the public `[data-conversation-region="composer"]` anchor already present in the host DOM:

```css
body[data-dsh-codex-style] [data-conversation-region="composer"] {
  --dsh-composer-card-max-width: calc(var(--cx-composer-stack-w) - 32px);
  --dsh-composer-side-clearance: 0px;
  --dsh-composer-dock-inset: 8px;
}
```

Keep appearance-only values on the composer bar:

```css
body[data-dsh-codex-style] [data-slot="conversation.composer.bar"] {
  --dsw-specific-input-major: var(--cx-composer-fill);
  --dsw-radius-panel: var(--cx-radius-composer);
  --dsw-alias-border-l2: var(--cx-border-strong);
  --dsw-elevation-soft: var(--cx-composer-shadow);
}
```

Remove the duplicate width override from the composer-bar rule so there is one width source.

Do not set the dock width directly. The host dock components already compute their own width from the shared variables.

#### Reason

This fixes defect 1 at the shared geometry seam and keeps all composer cards on the host's width axis.

#### Risk

- `[data-conversation-region="composer"]` also contains overlays; verify no unintended width change to takeover panels.
- The host may define the composer region on both hero and active phases; verify both.
- `--dsh-composer-side-clearance: 0px` must not collapse dock padding unexpectedly.

#### Verification

Browser check at 1280×900 and 1600×1000:

- input card width equals Todo dock width within 1 CSS px;
- Goal dock width equals input card width;
- Queue dock width equals input card width;
- dock and input card share the same horizontal center;
- active conversation composer retains the same alignment.

Add a CSS-source assertion in `scripts/test-theme.mjs` if the project already tests CSS variables there:

```js
assert.match(css, /\[data-conversation-region="composer"\][\s\S]*--dsh-composer-card-max-width/);
```

---

### Step 3: Restore normal hero flow and remove fixed-coordinate headline placement

#### Target

- File: `src/style.css`
- File: `src/chrome.js`
- Component: `EmptyHero`
- Function: `useHeroGeometry`

#### Current Behavior

`src/style.css`:

```css
body[data-dsh-codex-chrome] [data-conversation-content][data-content-phase="hero"] {
  visibility: hidden;
}
body[data-dsh-codex-chrome] [data-conversation-content][data-content-phase="hero"] [data-conversation-region="composer"] {
  position: absolute;
  inset: auto var(--dsh-scrollbar-width, 15px) 0;
  z-index: 7;
}
```

`src/chrome.js`:

```js
const next = visible
  ? {
      left: card.left,
      top: card.top,
      width: card.width,
      centerX: area.left + area.width / 2,
      centerY: area.top + area.height * .45,
    }
  : null;
```

The headline is portaled to `document.body` and positioned independently of the composer stack.

#### Change

1. Remove the blanket hero visibility rule:

```css
/* delete */
body[data-dsh-codex-chrome] [data-conversation-content][data-content-phase="hero"] {
  visibility: hidden;
}
```

2. Remove absolute positioning of the composer region in hero:

```css
/* delete */
body[data-dsh-codex-chrome] [data-conversation-content][data-content-phase="hero"] [data-conversation-region="composer"] {
  position: absolute;
  inset: auto var(--dsh-scrollbar-width, 15px) 0;
  z-index: 7;
}
```

3. Keep the host composer stack in normal flow and preserve the plugin's “我们要构建什么？” wording. The host's own headline is “探索未至之境”; therefore the plugin must not simply fall back to `HeroShell`'s default headline.

4. Replace the body-portal `EmptyHero` with an inline headline rendered inside the public `conversation.hero.brand.mark` slot. That slot is a child of the host hero headline row, which is inside the normal-flow composer stack:

```js
function EmptyHero() {
  return h('span', { className: 'dsc-ui dsc-empty-hero-copy' }, h('h1', null, '我们要构建什么？'));
}
```

The host's fallback fish mark is replaced by this inline copy. Do not use `position: fixed`, `createPortal`, or measured `centerX`/`centerY`.

5. Hide only the host fallback headline text that would duplicate the custom copy, using the public hero region and the host headline's DOM relationship. Prefer a narrow rule based on the plugin's inline copy being present:

```css
body[data-dsh-codex-chrome]
  [data-conversation-content][data-content-phase="hero"]
  [data-slot="conversation.hero.brand.mark"] ~ * {
  /* scope this only after browser inspection proves the sibling relationship */
}
```

If no stable public selector exists for the host headline text, keep the host headline and remove the custom copy instead. Do not add private hashed-class selectors. The acceptable outcomes are:

- custom copy only, with the host headline suppressed through a public anchor; or
- host headline only, with the custom copy removed.

Do not render both.

6. Remove `CloudMark`, `useHeroGeometry`, and the old `.dsc-empty-hero` fixed-position CSS:

```css
/* delete */
.dsc-empty-hero { position: fixed; ... }
.dsc-empty-hero svg { ... }
.dsc-empty-hero h1 { ... }
```

Keep a small inline style for the new copy:

```css
.dsc-empty-hero-copy {
  display: inline-flex;
  align-items: center;
  color: var(--cx-text-2);
  font-size: 26px;
  line-height: 34px;
  font-weight: 400;
  white-space: nowrap;
}
.dsc-empty-hero-copy h1 {
  margin: 0;
  font: inherit;
  color: inherit;
}
```

7. Review the hero workspace row overrides. Keep the radius rule for `[data-dsc-hero-workspace-trigger]`; remove any rule that depends on the old absolute composer region. If the host row already lays out correctly, remove the duplicate width/background overrides for `[data-dsc-hero-workspace-row]`.

#### Reason

This fixes defect 5 at the root: the headline and composer are no longer independent coordinate systems. It also removes the structural condition that lets dock cards overlap the headline (defect 2).

#### Risk

- The plugin intentionally hid parts of the host hero to achieve the Codex look. Removing the blanket hide may expose host elements that the plugin previously suppressed.
- The host's default headline is “探索未至之境”; the plugin's custom copy is “我们要构建什么？”. Rendering both is a regression. Pick exactly one and verify it.
- The host `HeroShell` already centers the stack; verify the hero remains vertically centered with a tall composer.
- `conversation.hero.brand.mark` is a single slot. Returning an inline element is supported by its owner props (`size`), but the host headline row is a flex row; verify the copy does not wrap awkwardly on narrow windows.
- If suppressing the host headline requires a private hashed class, stop and record a Plan Adjustment rather than depending on an unstable selector.

#### Verification

Browser checks:

- Hero at 1280×900: headline, workspace row, Todo/Goal dock, input card are separated by their normal gaps.
- Enter 1 line, 8 lines, and 14 lines; headline moves up and never overlaps dock or card.
- Expand Todo list; headline moves up and remains clear.
- Open Goal dock; headline remains clear.
- Resize to 1024×768 and 1600×1000; no overlap.
- Active conversation: no visual regression from removing hero-only rules.
- The host editor remains mounted across hero → active transition.

Add or update a browser test that measures:

```js
const headline = page.getByRole('heading', { name: '我们要构建什么？' });
const dock = page.locator('[data-slot="conversation.input.dock"]');
const card = page.locator('[data-slot="conversation.composer.bar"]');
const headlineBox = await headline.boundingBox();
const dockBox = await dock.boundingBox();
const cardBox = await card.boundingBox();
assert.ok(headlineBox.y + headlineBox.height <= Math.min(dockBox.y, cardBox.y));
```

Locate the heading by the `h1` role, not by exact Chinese text, because either the plugin copy or the host headline may own it after the implementation decision. Assert exactly one hero heading exists.

---

### Step 4: Keep pinned sessions inside project groups

#### Target

- File: `src/client.js`
- Function: `makeWorkspaceTree()`
- Derivation: `groups` `useMemo`

#### Current Behavior

```js
const groups = useMemo(() => {
  const projects = new Map(), latest = new Map(), pins = [];
  for (const session of visible) {
    const isPinned = pinned.has(session.sessionId);
    if (isPinned) pins.push(session);
    for (const workspace of memberships.get(session.sessionId) || []) {
      if (!latest.has(workspace)) latest.set(workspace, sessionUpdatedAt(session));
      if (isPinned) continue;
      if (!projects.has(workspace.workspaceId)) projects.set(workspace.workspaceId, []);
      projects.get(workspace.workspaceId).push(session);
    }
  }
  ...
});
```

Pinned sessions are excluded from project arrays.

#### Change

Remove the `if (isPinned) continue;` line.

Build each project list with pinned sessions first:

```js
const groups = useMemo(() => {
  const projects = new Map(), latest = new Map(), pins = [];
  const pinnedOrder = new Map(workspaces.pinnedSessionIds.map((id, index) => [id, index]));
  for (const session of visible) {
    const isPinned = pinned.has(session.sessionId);
    if (isPinned) pins.push(session);
    for (const workspace of memberships.get(session.sessionId) || []) {
      if (!latest.has(workspace)) latest.set(workspace, sessionUpdatedAt(session));
      if (!projects.has(workspace.workspaceId)) projects.set(workspace.workspaceId, []);
      projects.get(workspace.workspaceId).push(session);
    }
  }
  for (const sessions of projects.values()) {
    sessions.sort((a, b) => {
      const aPinned = pinned.has(a.sessionId);
      const bPinned = pinned.has(b.sessionId);
      if (aPinned !== bPinned) return aPinned ? -1 : 1;
      if (aPinned && bPinned) return pinnedOrder.get(a.sessionId) - pinnedOrder.get(b.sessionId);
      return sessionUpdatedAt(b) - sessionUpdatedAt(a);
    });
  }
  const ranked = workspaces.items.slice().sort((a, b) =>
    (latest.get(b) ?? -Infinity) - (latest.get(a) ?? -Infinity));
  return { projects, pins, ranked };
}, [visible, pinned, memberships, workspaces.items, workspaces.pinnedSessionIds]);
```

Keep `groups.pins` as the separate shortcut section.

#### Reason

This fixes defect 6 without introducing a new pin store. It matches the host's native semantics: pinned rows lead their project, while the global pin section remains a shortcut.

#### Risk

- A session may appear in both the “置顶” section and one or more projects. This is intentional and matches the host.
- Project `latest` ranking still includes pinned sessions; this is intended so a pinned active project can lead.
- Duplicate keys are avoided because each rendered list has its own React tree; the same session id can appear in multiple sections.
- The existing test expectation that pinned sessions are absent from projects must be updated.

#### Verification

- Pin a session in project A: it appears in “置顶” and in project A at the top.
- Unpin it: it disappears from “置顶” and remains in project A in normal order.
- Pin a session in two projects: it appears in both projects.
- Archive a pinned session: it disappears from both the pin section and project rows.
- Unarchive: it returns to both.
- Search results still show one result per session.

Run:

```bash
npm run build
node --test scripts/test-sidebar-recents.mjs
```

---

### Step 5: Add project drag-and-drop reordering

#### Target

- File: `src/client.js`
- Function: `makeWorkspaceTree()`
- Component: `projectRow()`
- New helper: project drag state and drop-anchor calculation

#### Current Behavior

- `groups.ranked` is a locally sorted array.
- `projectRow(w)` renders a `<section>` with a project header and children.
- No drag handlers exist.
- `ctx.workspaces.insertBefore` is available but unused.

#### Change

Add local drag state:

```js
const [projectDrag, setProjectDrag] = useState(null);
const projectDropCommitted = useRef(false);
```

Add one pure helper above `makeWorkspaceTree`. Use a result object so “append” (`anchor: undefined`) is not confused with “invalid” (`move: false`):

```js
function projectDropTarget(items, sourceId, targetId, half) {
  const ids = items.map(item => item.workspaceId);
  const sourceIndex = ids.indexOf(sourceId);
  const targetIndex = ids.indexOf(targetId);
  if (sourceIndex === -1 || targetIndex === -1) return { move: false };
  const anchor = half === 'before' ? ids[targetIndex] : ids[targetIndex + 1];
  if (anchor === sourceId) return { move: false };
  if (anchor === ids[sourceIndex + 1]) return { move: false };
  if (anchor === undefined && sourceIndex === ids.length - 1) return { move: false };
  return { move: true, anchor };
}
```

Add drag handlers to the project row:

```js
const dragProps = {
  draggable: true,
  onDragStart: event => {
    projectDropCommitted.current = false;
    setProjectDrag({ workspaceId: w.workspaceId, over: null });
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', w.workspaceId);
  },
  onDragOver: event => {
    if (!projectDrag || projectDrag.workspaceId === w.workspaceId) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';
    const box = event.currentTarget.getBoundingClientRect();
    const half = event.clientY < box.top + box.height / 2 ? 'before' : 'after';
    setProjectDrag(current => current === null ? current : { ...current, over: { id: w.workspaceId, half } });
  },
  onDragLeave: event => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setProjectDrag(current => current?.over?.id === w.workspaceId ? { ...current, over: null } : current);
  },
  onDrop: event => {
    event.preventDefault();
    event.stopPropagation();
    if (!projectDrag || projectDropCommitted.current) return;
    const half = projectDrag.over?.id === w.workspaceId ? projectDrag.over.half : 'after';
    const target = projectDropTarget(workspaces.items, projectDrag.workspaceId, w.workspaceId, half);
    projectDropCommitted.current = true;
    const sourceId = projectDrag.workspaceId;
    setProjectDrag(null);
    if (!target.move) return;
    run(() => ctx.workspaces.insertBefore(sourceId, target.anchor));
  },
  onDragEnd: () => {
    setProjectDrag(null);
    projectDropCommitted.current = false;
  },
};
```

Add visual state:

```js
const dragOver = projectDrag?.over?.id === w.workspaceId ? projectDrag.over.half : null;
```

Apply to the section:

```js
h('section', {
  key: w.workspaceId,
  'data-drop-before': dragOver === 'before' ? '' : undefined,
  'data-drop-after': dragOver === 'after' ? '' : undefined,
  ...dragProps,
}, ...)
```

Add CSS:

```css
.dsc-project-list > section { position: relative; }
.dsc-project-list > section[data-drop-before]::before,
.dsc-project-list > section[data-drop-after]::after {
  content: '';
  position: absolute;
  z-index: 1;
  left: 4px;
  right: 4px;
  height: 2px;
  border-radius: 1px;
  background: var(--cx-accent);
  pointer-events: none;
}
.dsc-project-list > section[data-drop-before]::before { top: -1px; }
.dsc-project-list > section[data-drop-after]::after { bottom: -1px; }
```

Add a keyboard alternative in the project menu:

```js
h(Option, {
  title: '上移',
  icon: 'chevron',
  onClick: () => {
    const target = projectMenu;
    setProjectMenu(null);
    const index = workspaces.items.findIndex(item => item.workspaceId === target.workspaceId);
    if (index <= 0) return;
    run(() => ctx.workspaces.insertBefore(target.workspaceId, workspaces.items[index - 1].workspaceId));
  },
}),
h(Option, {
  title: '下移',
  icon: 'chevron',
  onClick: () => {
    const target = projectMenu;
    setProjectMenu(null);
    const index = workspaces.items.findIndex(item => item.workspaceId === target.workspaceId);
    const next = workspaces.items[index + 2];
    run(() => ctx.workspaces.insertBefore(target.workspaceId, next?.workspaceId));
  },
}),
```

#### Reason

This fixes defect 3 by reusing the host's durable workspace ordering API. No local order store is introduced.

#### Risk

- The plugin currently ranks projects by latest activity. After adding drag reorder, the rendered order must use `workspaces.items` order, not `groups.ranked` recency. Otherwise a drag result is immediately overwritten on the next render.
- Change the render source from:
  ```js
  (allProjects ? groups.ranked : groups.ranked.slice(0, PROJECT_LIMIT))
  ```
  to the host order:
  ```js
  const orderedProjects = workspaces.items;
  (allProjects ? orderedProjects : orderedProjects.slice(0, PROJECT_LIMIT))
  ```
  and derive `projectRow` by looking up `groups.projects.get(w.workspaceId)`.
- This intentionally changes the project list from “latest activity” to host registry order. The host order is the only order that can persist a drag. Remove the now-unused `latest` map and the `ranked` sort in the same change; do not leave a dead sort behind.
- The existing pagination test is named “by latest conversation.” Its expected project ids happen to match insertion order, so keep the assertions but rename the test to “in host order.”
- The test that moves `project-8-only` to the newest timestamp and expects `p8` to jump to first must be removed or changed. A drag/host-order list must not re-rank by activity. Replace it with an assertion that a host `workspaces.items` order change is what moves the project.
- If the plugin wants to preserve recency ranking, it cannot also promise manual drag order. The plan chooses manual host order for consistency.
- Nested/child workspace trees are out of scope; the plugin currently renders a flat project list.
- Drag over a collapsed project must still target its header.
- Touch devices do not initiate HTML5 drag; the keyboard menu alternative covers reordering without drag.

#### Verification

VM test:

- `insertBefore('two', 'one')` called once when dropping the second project before the first.
- No call when dropping a project onto itself.
- No call when dropping the last project after itself.
- `projectDropTarget` returns `{ move: false }` for invalid anchors and `{ move: true, anchor: undefined }` only for a valid append.
- Moving a project to the end calls `insertBefore(source, undefined)`.
- The project list does not re-rank after a session's `updatedAt` changes; only `workspaces.items` order moves it.

Browser test:

- Drag project A above B; order changes.
- Reload; order persists.
- Drag A to the end; order persists.
- Open project menu → 上移/下移; order changes and persists.
- Reduced-motion mode: no drag marker animation required; marker remains visible.

Run:

```bash
npm run build
node --test scripts/test-sidebar-recents.mjs
```

---

### Step 6: Match the active session visual state

#### Target

- File: `src/style.css`
- Selectors:
  - `.dsc-thread.is-active`
  - `.dsc-thread.is-active .dsc-thread-title`
  - `.dsc-project[data-contains-current]`

#### Current Behavior

```css
.dsc-thread, .dsc-project {
  height: 30px;
  border-radius: 7px;
}
.dsc-thread:hover,
.dsc-project:hover,
.dsc-thread.is-active {
  background: #ffffff0d;
}
.dsc-thread.is-active {
  background: var(--cx-sidebar-selected);
}
```

No title weight change, no shadow, no project “contains current” state.

#### Change

Use the reference's active surface:

```css
.dsc-thread.is-active {
  background: var(--cx-sidebar-selected);
  border-radius: 12px;
  box-shadow: inset 0 0 0 0.5px var(--cx-border-l1), 0 1px 2px rgb(0 0 0 / 0.08);
}
.dsc-thread.is-active .dsc-thread-title,
.dsc-thread.is-active .dsc-thread-title-text {
  font-weight: 600;
  color: var(--cx-text);
}
```

Keep hover and focus distinct:

```css
.dsc-thread:hover:not(.is-active),
.dsc-project:hover {
  background: #ffffff0d;
}
```

Add the project “contains current” marker in `projectRow()`:

```js
const containsCurrent = w.sessionIds.includes(currentId);
```

Apply:

```js
h('div', {
  className: 'dsc-project',
  'data-contains-current': containsCurrent ? '' : undefined,
  ...
})
```

Add CSS:

```css
.dsc-project[data-contains-current] .dsc-project-main {
  color: var(--cx-text);
  font-weight: 500;
}
.dsc-project[data-contains-current] .dsc-project-main svg {
  color: var(--cx-accent-soft);
}
```

#### Reason

This fixes defect 4 as a visual-state issue while preserving the existing active-session predicate.

#### Risk

- The host's active-row radius may be 8px, not 12px. Use the reference screenshot and the host's `--dsw-radius-md` as the first choice; adjust only after visual comparison.
- A 12px radius on a 30px row is close to a pill. If the reference is not a pill, use `var(--cx-radius-lg)` (10px) or `var(--dsw-radius-md)` (8px).
- Bold titles can cause layout shift. The title container already ellipsizes; verify no row height change.
- The project marker must not make every project containing any open session look “selected” when a global panel is active. Use `panel.activePanelId === null` in the `containsCurrent` calculation.

#### Verification

- Active project session: title weight 600, active surface with rounded corners and subtle shadow.
- Hover on an inactive row: hover fill only, no bold.
- Keyboard focus: visible focus ring, no false active state.
- Global panel open: no session row marked active.
- Project containing current session: folder icon and title highlighted only while conversation view is active.
- Light and dark schemes both pass contrast.
- Reduced motion: no new animation.

Add CSS-source assertions in `scripts/test-theme.mjs`:

```js
assert.match(css, /\.dsc-thread\.is-active\s*\{[^}]*font-weight/);
assert.match(css, /\.dsc-thread\.is-active\s*\{[^}]*border-radius/);
```

---

### Step 7: Build, run tests, and perform browser regression

#### Target

- Build: `npm run build`
- Unit/VM tests: `npm test`
- Browser regression: existing Playwright/Chromium harness

#### Current Behavior

The project has `build` and `test` scripts only. Browser layout checks are not part of `npm test`.

#### Change

No production code in this step. Update `scripts/test-sidebar-recents.mjs` expectations from Step 1 and add the tests described in Steps 4 and 5.

If a browser regression script does not exist, add a minimal script under `scripts/` only if the existing test harness cannot be extended. Prefer extending the existing Playwright setup.

#### Reason

The composer and hero defects are CSS/layout defects that VM tests cannot detect.

#### Risk

- Browser checks require a running DSH instance with the plugin installed.
- The test may need the host's exact localized headline.
- Screenshot comparison is sensitive to OS scaling; use geometry assertions rather than pixel diffs.

#### Verification

Run:

```bash
npm run build
npm test
```

Expected:

- `build` prints `Built @xinxing1708/dsh-codex-style@0.3.0: ...`
- all Node tests pass.

Browser:

- 1280×900 and 1600×1000.
- Hero: one-line, multi-line, 14-line input; Todo collapsed/expanded; Goal present/absent.
- Active conversation: composer and dock alignment.
- Sidebar: active row, hover, focus, archived, running, completed.
- Project: pin/unpin, drag before/after, keyboard move, reload persistence.
- Light and dark themes.
- Reduced motion.

---

## 4. Changed Files Tracking

Actual modifications made during execution:

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-08-codex-style-six-fixes-implementation-plan.md` | Add | Formal implementation plan for the six confirmed fixes; later updated with actual changed-file tracking |
| `scripts/test-sidebar-recents.mjs` | Modify | Added host `insertBefore` spy; pinned sessions now asserted inside projects; project order assertions switched to host registry order; added pinned-project-lead and drag/drop regression tests |
| `src/client.js` | Modify | Added `projectDropTarget`; kept pinned sessions in project groups and ordered them first; switched project list to host `workspaces.items` order; added drag/drop handlers, drop targets, keyboard 上移/下移, and project `data-contains-current` marker |
| `src/style.css` | Modify | Moved composer width variables to `[data-conversation-region="composer"]`; removed absolute hero composer and fixed hero headline; added inline hero copy + host headline suppression; added active row radius/weight/shadow, project current marker, and drop-marker styles |
| `src/chrome.js` | Modify | Replaced portaled/fixed-coordinate `EmptyHero` and `useHeroGeometry`/`CloudMark` with an inline `conversation.hero.brand.mark` headline |
| `scripts/test-theme.mjs` | Modify | Added generated-CSS assertions for composer width scope, active row styles, and project current marker |
| `lib/client.js` | Modify (generated) | Rebuilt from source via `npm run build` |

Files checked and intentionally not modified:

| File | Reason |
| ---- | ------ |
| `src/sidebar-pins.js` | Navigation pin adapter, unrelated to session pinning |
| `src/navigation.js` | Back/forward history, unrelated |
| `src/body.js` | Body rendering, unrelated |
| `src/header.js` | Header tabs, unrelated |
| `src/image-annotations*.js/css/mjs` | Image annotation, unrelated |
| `src/host.mjs` | Host services, no new RPC needed |
| `src/skills-host.mjs` | Skills host, unrelated |
| `cordis.patch.yml` | No new plugin entry needed |
| `package.json` | No dependency or script change needed |
| `README.md` / `CHANGELOG.md` | Release notes are out of scope unless requested |

---

## 5. Verification Checklist

### Main flow

- [ ] Hero shows workspace row, Todo/Goal dock, and input card in normal vertical flow.
- [ ] Todo dock, Goal dock, Queue dock, and input card share the same width and center.
- [ ] Exactly one hero headline is present; it is above the composer stack at all tested heights.
- [ ] Project rows can be dragged before/after other projects.
- [ ] Project order persists after reload.
- [ ] Pinned session remains in its project and leads ordinary rows.
- [ ] Active project session has the reference weight, radius, fill, and shadow.

### Related flow

- [ ] Pin/unpin updates both “置顶” and project rows.
- [ ] Archive/unarchive removes/restores pinned session from both sections.
- [ ] Search shows one row per session.
- [ ] Multi-project membership shows the session in each project.
- [ ] Collapsing a project containing the current session shows the project marker.
- [ ] Global panel open does not mark a session row active.
- [ ] Running, pending interaction, completion unread, and archived states remain distinct.
- [ ] Light and dark themes both render correctly.
- [ ] Reduced-motion mode has no new animation.

### Edge cases

- [ ] Todo and Goal docks present simultaneously.
- [ ] Todo expanded with many items.
- [ ] Composer at the host's 14-line cap.
- [ ] Narrow viewport: workspace row wraps.
- [ ] Fewer than two projects: drag is a no-op.
- [ ] Drag project onto itself: no call.
- [ ] Drag a non-last project to the end: `insertBefore(source, undefined)` called once.
- [ ] Drag the last project after itself: no host call.
- [ ] Drag during a project list update: no duplicate commit.
- [ ] Pinned session in multiple projects.
- [ ] Pinned session archived.
- [ ] Pinned session with running subagent.

### Test

- [ ] `npm run build`
- [ ] `npm test`
- [ ] `node --test scripts/test-sidebar-recents.mjs`
- [ ] Browser regression for composer width and hero overlap.

### Build

- [ ] `npm run build` exits 0.
- [ ] `lib/client.js` contains the new CSS and JS.
- [ ] No stale source-only change remains unbuilt.

### Lint

- [ ] No lint script exists in `package.json`; if one is added later, run it.
- [ ] No new lint violations introduced in modified files.

### Typecheck

- [ ] No typecheck script exists in `package.json`; if one is added later, run it.
- [ ] No new TypeScript/JS syntax errors; `npm run build` validates the bundle syntax.

---

## Execution Notes

- Work step by step in the order above.
- After each step, update section 4 if the file list changes.
- If a step reveals that the host DOM anchor differs from the plan, stop and record a Plan Adjustment before editing.
- Do not start Step 3 until Step 1 tests are written and observed failing.
- Do not start Step 5 until Step 4 is verified, because project ordering and pin visibility share the same derivation.
- Do not claim completion until `npm run build` and `npm test` both pass and the browser geometry checks have been recorded.
