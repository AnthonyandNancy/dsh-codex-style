# Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` or `superpowers:subagent-driven-development` only after explicit approval. Before behavior changes load `superpowers:test-driven-development`; before claiming completion load `superpowers:verification-before-completion`. Keep the checkbox state current.

**Feature:** Codex 搜索窗口卡死加固与视觉对齐

**Status:** Completed on 2026-12-11 in branch `codex-search-window-stability-fidelity`. Product source, tests, generated bundle, and regression verification are complete. No Plan Adjustment was required.

**Baseline:** `main @ 77012ad` (`chore: 发布 0.5.15 版本`), package version `0.5.15`. Planning worktree: `codex-search-window-stability-fidelity`, created from `main`. The prior `search-window-icon-parity` feature is already merged into `main`.

**Goal:** Replace the current "whole sidebar tree moved into a modal portal" implementation with an isolated, bounded, host-managed search palette that matches the supplied Codex reference in geometry and interaction, while retaining only DSH-supported project/session search and actions.

**Architecture:** Keep the persistent `WorkspaceTree` mounted in the sidebar. Add a sibling `SidebarSearchWindow` owned by `makeSidebarChrome`, backed by a pure session/project projection helper and lightweight result rows. The window uses the host `useModalLayer`, keeps focus in the combobox, uses `aria-activedescendant` for selection, and never mounts sidebar row machinery, tooltip portals, context menus, drag handlers, or session-status subscriptions.

**Tech Stack:** Node.js `node:test`, DSH/Cordis host React runtime, existing plugin React `h()` components and hooks, host `useModalLayer`, existing `Icon`/`PrototypeIcon`, local CSS, Playwright/Chromium against the installed DSH ASAR, `scripts/build.mjs`, generated `lib/client.js`.

## Global Constraints

- Plan review must complete before Coding. This document is the only file created in Phase 1.
- Coding is restricted to the files listed in §4. A new file, newly discovered affected module, or interface change requires a `Plan Adjustment` entry and explicit approval before continuing.
- Preserve existing behavior outside search: sidebar grouping, ordering, drag-and-drop, pin/archive actions, context menus, notifications, archive confirmation, floating-sidebar retention, header/body observers, and composer behavior.
- Do not add dependencies, Remote methods, persistent search history, an index, a general modal framework, virtualization, or a second global store.
- Do not search file names, file contents, message bodies, or arbitrary IDs. Search remains limited to stored session title plus the first associated project title; direct project rows may match project title/path.
- Do not display dead `文件`/`文本` tabs or fake recent files. The supported categories are `全部 / 操作 / 聊天 / 项目`.
- The persistent `WorkspaceTree` must remain mounted while the search window is open. Search must not reuse sidebar `row()`, `ThreadTitle`, `ThreadAction`, `RowTooltip`, drag properties, row context menus, or hover cards.
- The search dialog must use host `useModalLayer` when available. Keep a same-signature fallback only for hosts where that primitive is unavailable.
- Keep the input focused during keyboard navigation. Arrow keys move selection; they must not move real DOM focus into result rows.
- Preserve IME safety, Escape/mask close, focus restoration, archived-session restore-without-open behavior, stale async callback protection, and notification/view-menu exclusivity.
- Use DSH public capabilities only: `ctx.sessions.list`, `ctx.workspaces.list`, `ctx.uiWorkspace.startSession`, `pickDirectory`, `openWorkspace`, `openSession`, `unarchiveSession`, `ctx.workspaces.create`, `ctx.shortcuts.catalog`.
- The visual target is the user-supplied reference: approximately `768×504px`, `35px` result rows, `50px` input area, approximately `41px` category footer, `20px` outer radius, near-full-width selected row. The older published Codex command-palette measurement of approximately `520px/31px` is reference material only and is not the acceptance target for this fix.
- Use system fonts and existing CSS variables where possible. Search-local light surface: `#f3f3f3`; dark surface: `#2d2d2d`; light selected row: approximately `#e6e6e6`; dark selected row: approximately `white 8%`.
- No `backdrop-filter`, no infinite animation, no visible scrollbar, and no full-window layout measurement on search input changes.
- `lib/client.js` is generated only through `npm run build`; never edit it manually.
- No commit, merge, push, publish, install to the daily profile, or version bump unless separately requested.
- No standalone lint/typecheck scripts exist in `package.json`; do not add tooling or claim those checks passed.

---

## 1. Goal

### 本次修改目标

1. Eliminate the structural path that can freeze the DSH renderer when the search window opens: stop moving/remounting the complete `WorkspaceTree` and its side-effectful descendants into the search portal.
2. Make search an independent, lightweight projection over the current session/workspace snapshots.
3. Support searchable project rows in addition to session rows, because project/session search is the confirmed functional boundary.
4. Match the supplied Codex search-window geometry and visual hierarchy: wide panel, dense rows, active selection, grouped sections, hidden scrollbar, and bottom category pills.
5. Keep focus in the search field, use the host modal stack, and preserve IME, Escape, focus restoration, archived restore, directory picker, and stale-async safeguards.
6. Keep the sidebar tree mounted and stable while the palette is open.

### 不包含

- Chat history/full-text search.
- File name, file content, recent file, or workspace-file search.
- `文件` or `文本` tabs.
- A new search service, Remote RPC, index, cache, history, command registry, or persisted query.
- Changes to notification logic, archive flow, context menus, drag-and-drop, session ordering, or host package code.
- Global shortcut registration such as `Ctrl+K`; shortcut chips only display the existing catalog binding for the two supported quick actions.
- Speculative abstractions for future command palettes or additional result types.
- Any unrelated CSS cleanup or refactor.

### 成功标准

- [x] Opening search with at least 6,000 catalog sessions keeps the event loop responsive and does not create search-owned sidebar rows or hidden tooltip portals.
- [x] The search dialog contains one lightweight listbox and no `.dsc-workspaces`, `.dsc-thread`, `.dsc-row-tooltip`, `ThreadTitle`, drag handler, or row context-menu machinery.
- [x] Search opens with the input focused and the first visible item selected.
- [x] `ArrowDown`/`ArrowUp` change `aria-activedescendant` while the input remains `document.activeElement`; `Enter` activates the selected item.
- [x] IME composition Enter never executes an action.
- [x] Categories are exactly `全部 / 操作 / 聊天 / 项目`.
- [x] Empty query shows at most 5 recent sessions and 2 recent projects; a non-empty query can search the complete catalog with bounded rendering (20 sessions and 8 projects).
- [x] Session matching preserves the existing title + first-project-title semantics, case-insensitive `trim().toLowerCase()`, `updatedAt` ordering, blank/subagent exclusion, archive filtering, and result de-duplication.
- [x] New chat, open folder, project open, session open, and archived-session unarchive all use real DSH services.
- [x] Opening search no longer calls an unnecessary `selectPanel(null)` when the sidebar is already on Home.
- [x] Escape, mask click, and view/notification handoffs close the palette without stealing an already-transferred main-content focus.
- [x] At desktop size the dialog is `min(768px, calc(100vw - 32px))`, max `504px` tall, with approximately `35px` rows and an internal-only scroller.
- [x] At `390×360` the dialog fits the viewport, the category footer remains reachable, and the list scrolls internally.
- [x] Light and dark themes use the planned surfaces, hide the scrollbar, and apply no `backdrop-filter`.
- [x] Targeted tests, generated-bundle contract tests, `npm test`, `npm run build`, and `git diff --check` pass with no new failures.

### 验收与参考精度

- The user-supplied reference is treated as the visual authority for this round.
- Published Codex CSS/documentation describes an older/narrower command palette. It may inform radius, row material, cursor, and grouping, but must not override the supplied target's width and density.
- The exact reference screenshot tab set includes unsupported `文件/文本`; those are intentionally omitted rather than rendered as dead controls.
- "最近项目" is the DSH-supported equivalent of the reference's "最近的文件夹" block.

---

## 2. Current Understanding

### 当前实现方式

- Trigger and open state live in `src/chrome.js::makeSidebarChrome`.
  - `searchOpen`, `query`, `searchKind`, `searchOccurrence`, `search`, and `searchAnchor` are parent state/refs.
  - `openSearch()` closes notifications/view menu, may call `pick(null)`, and sets `searchOpen`.
  - `searchVisible = searchOpen && shown && category === 'home'`.
  - The header search trigger reads `searchVisible`.
- Search content lives inside `src/client.js::makeWorkspaceTree`.
  - `WorkspaceTree` receives `searchDialog`, `searchKind`, `searchWindowId`, `searchAnchor`, `searchInputRef`, and three callbacks.
  - When `searchDialog` is true, the entire WorkspaceTree `content` is passed into `SidebarSearchWindow` in `src/chrome.js`.
  - Search rows call the same `row()` used by the sidebar.
- Current data flow:

```text
header search button
→ makeSidebarChrome.openSearch
→ WorkspaceTree(searchDialog=true)
→ projection over ctx.sessions.list + ctx.workspaces.list
→ searchBody
→ row() per session
→ ThreadTitle + ThreadAction × 2 + RowTooltip × 2
→ SidebarSearchWindow portal in document.body
```

- The current modal owns its own input focus, Tab/Escape behavior, mask dismissal, and focus restoration. It sets `aria-modal` but does not call host `useModalLayer`.
- Search filtering matches stored session title plus the first owning project title. It excludes `origin === 'subagent'` and `blank`, respects archive visibility, and sorts by `updatedAt`.
- Current CSS uses `520px` width, a generic results scroller with max-height `440px`, visible native scrollbar, and sidebar-derived row classes.
- Current search categories are `全部 / 操作 / 聊天`.

### 涉及模块

- `src/chrome.js`
  - `makeSidebarChrome`
  - `searchWindowKeyDown`
  - `SidebarSearchWindow`
- `src/client.js`
  - `makeWorkspaceTree`
  - `row`
  - `searchChats`, `searchRows`, `searchActions`, `searchBody`
  - `selectSearchSession`
- `src/style.css`
  - `.dsc-modal.dsc-search-overlay`
  - `.dsc-modal__panel.dsc-search-dialog`
  - search input/result/category rules
- `scripts/test-client.mjs`
  - Search browser tests and real-host fixture.
- `scripts/test-sidebar-recents.mjs`
  - Tree/search SSR tests and current search unit fixture.
- `scripts/test-theme.mjs`
  - Generated CSS geometry contract.
- `lib/client.js`
  - Generated bundle consumed by DSH and tests.

### 已确认的影响范围

- Notification panel, view menu, floating sidebar hold, and search are mutually exclusive.
- Archived search results currently unarchive without opening.
- Session opening goes through `ctx.uiWorkspace.openSession`.
- Project/workspace opening goes through `ctx.uiWorkspace.openWorkspace`.
- Directory selection goes through `ctx.uiWorkspace.pickDirectory` and `ctx.workspaces.create` when the browse picker factory path is unavailable.
- Existing sidebar row state includes menus, hover cards, tooltips, drag state, and resize observers; these must remain owned only by the persistent tree.
- Host shortcut and modal routing uses `useModalLayer` and the registered modal stack; the current search window is outside that stack.

### 已确认的问题

1. **Search currently reuses the complete sidebar tree content.** Opening the palette effectively relocates the whole persistent sidebar subtree into a second body portal. This crosses DOM, focus, host-slot, menu, and observer boundaries.
2. **Each rendered session creates two extra tooltip portals.** A 20-row fixture produced 40 `.dsc-row-tooltip` body portals and 44 body children. This is unnecessary for search and exposes the whole document to a large structural mutation.
3. **Search state lives in the sidebar-parent component.** Each keystroke rerenders `SidebarChrome` and `WorkspaceTree` rather than only the search surface.
4. **The dialog is outside the host modal stack.** The plugin and host disagree about current modal ownership, Tab/Escape routing, and focus back-stack.
5. **Performance alone does not explain every freeze.** A 6,000-session fixture opened the current UI in about `288–293ms` with a `111–131ms` long task, so data volume is not a sufficient root cause. The structural remount and cross-boundary side effects are the actionable system-level defect.

### 设计冲突记录

- `codex-design.css` and `design.md` describe an older command palette around `516–520px` with `31px` rows.
- The supplied target screenshot has a wider `768px` panel at comparable text size and `35px` row pitch, with five categories and a recent-file section.
- The implementation follows the supplied target's geometry while omitting unsupported file/text capabilities. It will not combine conflicting measurements.

---

## 3. Implementation Steps

### Step 1

#### Target

- Files: `scripts/test-sidebar-recents.mjs`, `scripts/test-client.mjs`, `scripts/test-theme.mjs`
- Modules: pure search-projection contract, DOM isolation contract, browser geometry/performance contract.

#### Current Behavior

- Search tests are coupled to `WorkspaceTree({ searchDialog: true })`.
- Browser tests expect row clicks through `.dsc-thread-main`.
- Current tests assert the narrow `520px` CSS and three categories.
- No test fails when the search palette mounts 40 hidden tooltip portals or moves the full sidebar tree.

#### Change

- Add failing unit tests for a new exported pure helper named `searchWindowProjection`.
- Add failing browser assertions that the open dialog contains no `.dsc-workspaces`, `.dsc-thread`, or search-owned `.dsc-row-tooltip`, and that input focus remains on the search field while arrows change `aria-activedescendant`.
- Add a watchdog test with 6,000 sessions: open the palette, wait 300ms, and require an event-loop heartbeat to advance.
- Update CSS contract expectations to the target geometry after the red run.
- Replace obsolete `searchDialog`-on-Tree tests once Step 2 and Step 3 land.

The pure helper contract to test in this plan is:

```js
searchWindowProjection(catalog, workspaces, archivedFilter, query, limits)
```

It returns:

```js
{
  sessions: [{
    sessionId,
    title,
    workspaceId,
    workspaceTitle,
    archived,
    updatedAt
  }],
  projects: [{
    workspaceId,
    title,
    path,
    sessionCount,
    updatedAt
  }]
}
```

#### Reason

- A failing test must lock the root-cause fix: search is an isolated projection, not a relocated sidebar tree.
- A pure helper prevents browser-only verification of title/project/archive semantics.
- A heartbeat test catches the class of renderer event-loop starvation that an ordinary "dialog is visible" assertion misses.

#### Risk

- Some new assertions intentionally fail against the current implementation.
- Browser tests require the installed DSH ASAR/Chromium path; preserve the existing skip gate and record skips.
- Do not over-constrain incidental DOM nesting; assert stable public selectors and behavior.

#### Verification

```bash
node --test --test-name-pattern='search window projection' scripts/test-sidebar-recents.mjs
```

Expected before implementation: FAIL because `searchWindowProjection` does not exist.

```bash
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe' \
DSC_PLAYWRIGHT_PATH='C:/Users/guojl/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright' \
node --test --test-name-pattern='search window' scripts/test-client.mjs
```

Expected before implementation: new isolation/layout/selection/heartbeat tests FAIL; existing unrelated tests remain green.

### Step 2

#### Target

- File: `src/client.js`
- Functions/constants: `searchWindowProjection`, search result limits, project/workspace recency helper, optional first-membership index helper.
- Test: `scripts/test-sidebar-recents.mjs`

#### Current Behavior

- Projection is interleaved with the large `WorkspaceTree` component.
- Search uses parent state, `visible`, `searchRows`, and `searchActions`.
- There are no project result rows.
- Search projection has no separately testable contract.

#### Change

- Add constants:
  - `SEARCH_RECENT_SESSION_LIMIT = 5`
  - `SEARCH_RECENT_PROJECT_LIMIT = 2`
  - `SEARCH_QUERY_SESSION_LIMIT = 20`
  - `SEARCH_QUERY_PROJECT_LIMIT = 8`
- Add `searchWindowProjection(catalog, workspaces, archivedFilter, query, limits = {})`.
- Build a `Map<sessionId, firstWorkspace>` from `workspaces.items`; preserve the first membership exactly.
- Exclude missing sessions, `origin === 'subagent'`, and `blank`.
- Apply archive mode:
  - `only`: archived sessions only.
  - `default`: non-archived sessions only.
  - `show`: both.
- Normalize query once with `query.trim().toLowerCase()`.
- Match sessions against `title + ' ' + firstWorkspace.title`; do not match paths, IDs, or message content.
- Sort sessions by `sessionUpdatedAt` descending; apply empty-query or non-empty-query limit after filtering.
- Build project rows from `workspaces.items`, matching title/path for a non-empty query and ordering by parsed `updatedAt` then registry order for ties.
- Apply project limits: 2 when query is blank, 8 otherwise.
- Return only serializable values; no React nodes, callbacks, or status maps.
- Export the helper for tests by adding it to the fixture export list in `scripts/test-sidebar-recents.mjs`.

The core matching shape is:

```js
const searchText = String(query ?? '').trim().toLowerCase();
const sessionLimit = searchText
  ? (limits.sessionLimit ?? SEARCH_QUERY_SESSION_LIMIT)
  : (limits.recentSessionLimit ?? SEARCH_RECENT_SESSION_LIMIT);
const projectLimit = searchText
  ? (limits.projectLimit ?? SEARCH_QUERY_PROJECT_LIMIT)
  : (limits.recentProjectLimit ?? SEARCH_RECENT_PROJECT_LIMIT);
```

#### Reason

- Search must be computable without mounting sidebar UI.
- A pure projection lets the new dialog subscribe only to `sessions.list` and `workspaces.list` while the persistent tree stays independent.
- Project rows are the supported DSH substitute for the reference's recent-file group.

#### Risk

- Project membership may contain duplicate session IDs; use sets or first-write-wins guards.
- `updatedAt` may be numeric or ISO; reuse `sessionUpdatedAt` or an equivalent robust timestamp parser.
- First-project semantics must not change to all projects.
- Do not accidentally include session IDs or paths in chat matching.

#### Verification

```bash
node --test --test-name-pattern='search window projection|search window categories|search window limits' scripts/test-sidebar-recents.mjs
```

Expected: helpers cover title match, first-project match, blank/subagent exclusion, archive modes, ordering, project results, and both limit modes.

### Step 3

#### Target

- Files: `src/chrome.js`, `src/client.js`
- Components/functions: `makeSidebarChrome`, `SidebarSearchWindow`, `WorkspaceTree`
- Tests: `scripts/test-sidebar-recents.mjs`, `scripts/test-client.mjs`

#### Current Behavior

- `WorkspaceTree` returns `SidebarSearchWindow(...content)` when `searchDialog` is true.
- The parent passes all search state and callbacks into `WorkspaceTree`.
- The sidebar tree unmounts from its persistent location and remounts inside the dialog portal.
- Search results use `row()` with sidebar state and portals.

#### Change

- In `src/client.js::WorkspaceTree`:
  - Remove search-only props from the component signature.
  - Remove `selectSearchSession`.
  - Remove search-specific branches in `row()`: search class, `data-dsc-search-session`, search icon/title layout, and search-only click handler.
  - Remove `searchChats`, `searchRows`, `searchActions`, `searchBody`, the search root class/data attribute, search-specific empty-state guards, and the final `SidebarSearchWindow` wrapper.
  - Return normal `content` unconditionally.
  - Leave existing generic `query` support and all non-search behavior unchanged.
- In `src/chrome.js::makeSidebarChrome`:
  - Remove `searchKind`, `query`, `searchOccurrence`, and the parent input ref.
  - Keep `searchOpen`, stable `searchWindowId`, and `searchAnchor`.
  - `clearSearch()` becomes only `setSearchOpen(false)`.
  - `openSearch()` closes menus/notifications and avoids `pick(null)` when already on Home.
  - Keep `searchVisible`.
  - Remove search props from the `WorkspaceTree` call.
  - Render `SidebarSearchWindow` as a sibling of the persistent shell portal, not as a descendant result of the tree.
- In `src/chrome.js::SidebarSearchWindow`:
  - Own `query`, `kind`, `activeIndex`, `error`, and `adding` locally.
  - Subscribe to `ctx.sessions.list`, `ctx.workspaces.list`, `ctx.shortcuts.catalog`, and archive confirmation.
  - Use only `searchWindowProjection` for chat/project data.
  - Render small local groups/rows; do not import or call `WorkspaceTree.row`.
  - Keep search-local query changes out of the sidebar parent render path.

#### Reason

- This is the primary root-cause change: the persistent sidebar tree no longer moves, remounts, or exposes its stateful descendants to the search portal.
- Search keystrokes no longer rerender the full sidebar.
- Search rows no longer create sidebar menus, hover cards, drag state, resize observers, or hidden tooltip portals.

#### Risk

- The sizeable `row()` diff can accidentally alter normal sidebar behavior. Revert only search-specific branches; do not refactor normal rows.
- Parent state removal must not leave stale references in `toggleNotifications`, `toggleView`, or the new-chat button.
- The search window must retain access to real `ctx`, `archive`, and `archivedFilter`.
- The dialog must remain above search-related menus; use the planned z-index and host modal stack.

#### Verification

```bash
node --test --test-name-pattern='search window projection|recent group folds|project pane mounts' scripts/test-sidebar-recents.mjs
```

Expected: existing sidebar tree tests remain green; obsolete `searchDialog`-on-tree tests are removed only after their replacement projection tests pass.

```bash
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe' \
DSC_PLAYWRIGHT_PATH='C:/Users/guojl/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright' \
node --test --test-name-pattern='search window' scripts/test-client.mjs
```

Expected: the dialog contains zero `.dsc-workspaces`/`.dsc-thread`/`.dsc-row-tooltip` nodes; the underlying persistent `.dsc-workspaces` remains present exactly once outside the dialog.

### Step 4

#### Target

- File: `src/chrome.js`
- Components/helpers: `SidebarSearchWindow`, `searchWindowKeyDown` or a replacement input-key handler, fallback modal hook, action handlers.
- Related services: `useModalLayer`, `ctx.uiWorkspace`, `ctx.workspaces`, `ctx.shortcuts.catalog`.

#### Current Behavior

- Keyboard arrows move real focus into result buttons.
- Enter always triggers the first result/action.
- Escape/Tab are managed by plugin code even though the host shortcuts/modal stack does not know the dialog is modal.
- Search row click logic and folder action are entangled with `WorkspaceTree`.
- No project rows exist.

#### Change

- Use `useModalLayer(panel, !blocked, close)` when available:
  - Mark the search input with `data-modal-autofocus`.
  - Let the host stack own Tab, Escape, and focus restoration.
  - Keep a stable fallback hook for environments where `useModalLayer` is absent.
- Search input and list semantics:
  - `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls`, and `aria-activedescendant`.
  - Render result rows as `div[role="option"]` with `tabIndex={-1}` so host Tab traversal does not walk every result.
  - Keep focus on the input for `ArrowDown`/`ArrowUp`.
  - Arrow keys update `activeIndex` and scroll the selected row with `scrollIntoView({ block: 'nearest' })`.
  - Enter activates the selected item only when not composing, not repeated, and not default-prevented.
- IME:
  - If `nativeEvent.isComposing || keyCode === 229`, return before moving selection or activating.
  - Do not close on composition Escape.
- Local action dispatch:
  - New chat: `await ctx.uiWorkspace.startSession()`, then `onNavigate`.
  - Open folder: guard `adding`; call `ctx.uiWorkspace.pickDirectory()`; ignore cancellation; on a path call `ctx.workspaces.create({ path })`, then `ctx.uiWorkspace.openWorkspace(workspaceId)`, then `onNavigate`. Surface failures in the search error line and keep the window open.
  - Project: `await ctx.uiWorkspace.openWorkspace(workspaceId)`, then `onNavigate`.
  - Session: re-read `ctx.sessions.list`; reject if missing; archived session calls `unarchiveSession` and then closes without opening; normal session calls `openSession(id)` and then `onNavigate`.
- Keep an `alive` ref. After an awaited action, do not call `onNavigate` if the original window has unmounted.
- Display actual quick-action shortcut chips from `ctx.shortcuts.catalog` for `session.new` and `workspace.add`; omit a chip if the command is unbound or absent.
- Categories:
  - `全部 / 操作 / 聊天 / 项目`.
  - Clicking a category resets `activeIndex` and returns focus to the input.
- Error/loading states:
  - Show the local error line inside the dialog.
  - Show a loading row only while the catalog phase is not ready and there are no items.

#### Reason

- Host modal ownership removes the plugin/host focus and keyboard split-brain.
- `aria-activedescendant` matches command-palette behavior and prevents the current focus/selection mismatch.
- Direct service-backed actions preserve existing DSH capabilities without reintroducing tree coupling.

#### Risk

- Host `useModalLayer` focus restoration may differ from the prior custom cleanup; verify trigger restoration on Escape/mask and non-stealing on navigation.
- Directory picker cancellation is asynchronous; it must leave the palette and query intact.
- Archived restore must not auto-open.
- Stale asynchronous unarchive/open operations must not affect a reopened window.

#### Verification

```bash
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe' \
DSC_PLAYWRIGHT_PATH='C:/Users/guojl/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright' \
node --test --test-name-pattern='search window' scripts/test-client.mjs
```

Expected: input remains focused through arrow navigation; IME Enter does nothing; selected item invokes the correct action; Escape/mask restores focus; archived restore and stale replacement tests pass.

### Step 5

#### Target

- File: `src/style.css`
- Selectors: search overlay/dialog/input/list/group/row/meta/shortcut/footer classes.
- Test: `scripts/test-theme.mjs`, browser visual geometry tests.

#### Current Behavior

- Dialog is `520px` wide, draws a visible native scrollbar, uses generic list padding and sidebar-like row classes.
- There is no active-row treatment independent of focus.
- The visible close `×` does not match the target.
- Footer uses small `aria-pressed` buttons with a generic hover surface.

#### Change

- Overlay:
  - `z-index: 10001` (above plugin menus, below archive confirmation at `11000`).
  - Keep `position: fixed`, `inset: 0`, `padding: 16px`, `-webkit-app-region: no-drag`, `overscroll-behavior: contain`.
  - Keep the host-style `rgba(0,0,0,.12)` mask.
- Dialog:
  - `box-sizing: border-box`.
  - `width: min(768px, calc(100vw - 32px))`.
  - `max-height: min(504px, calc(100dvh - 32px))`.
  - `padding: 4px`, `overflow: hidden`, `border-radius: 20px`.
  - `corner-shape: superellipse(1.5)` under supports.
  - Dark surface `#2d2d2d`; light selector surface `#f3f3f3`.
  - `backdrop-filter: none`.
  - Shadow: existing `--cx-shadow-2xl` plus a hairline overlay edge; no blur.
  - System typography at `14px/21px`.
- Input header:
  - `min-height: 50px`, padding `0 14px`, bottom hairline.
  - Full-height borderless input, 14px, tertiary placeholder.
  - No visible close button.
- List:
  - `flex: 1; min-height: 0; overflow-y: auto; padding: 4px 0 0`.
  - Hide scrollbar with `scrollbar-width: none`, `-ms-overflow-style: none`, and `::-webkit-scrollbar { display: none; }`.
  - Do not put overflow scrolling on the dialog itself.
- Group:
  - Label `12px/16px`, tertiary, padding `10px 12px 4px`.
  - Group spacing remains compact; no large section cards.
- Row:
  - Full available width, `height: 35px`, `padding: 0 10px`, `gap: 10px`, `border-radius: 10px`.
  - Normal opacity approximately `.78`; hover and `[aria-selected="true"]` opacity `1`.
  - Light selected/hover `#e6e6e6`; dark selected/hover `rgba(255,255,255,.08)`.
  - `content-visibility: auto; contain-intrinsic-size: auto 35px`.
  - Title ellipsis; metadata/project/path ellipsis and do not push the title away.
  - Static icon only; no spinner animation.
- Shortcut chip:
  - 11–12px tertiary text, radius 6px, subtle tint; must not intercept pointer events.
- Footer:
  - Min-height approximately `41px`, padding `4px 5px`, top hairline.
  - Buttons 32px high, radius 8–10px, 14px label.
  - Selected category background matches the selected row.
- Narrow viewport:
  - Dialog stays within viewport, footer stays reachable, metadata truncates, list scrolls internally.
- Remove obsolete search-only `.dsc-search-close`, `.dsc-search-results .dsc-thread`, `.dsc-search-thread-icon`, `.dsc-search-workspace`, and old result-tree rules.

#### Reason

- The current narrow modal and sidebar-derived row styling do not match the supplied Codex reference.
- Hidden scrollbars, bounded rows, and no blur reduce visual noise and renderer cost.
- A stable selected-row visual must not depend on actual focus moving away from the input.

#### Risk

- `corner-shape` support varies; retain a correct round-radius fallback.
- High-DPI measurement can differ from screenshot pixels; verify computed CSS geometry at the fixture's CSS viewport.
- Do not accidentally alter generic `.dsc-modal`, `.dsc-icon-button`, `.dsc-search`, or non-search surfaces.
- Ensure light/dark selectors target only the search dialog.

#### Verification

```bash
node --test scripts/test-theme.mjs
```

Expected: generated CSS contains the planned width, max height, row height, hidden scrollbar, category footer, no blur, and no sidebar-row reuse.

Browser verification records:

- desktop computed width `768px` where the viewport permits;
- dialog height `<=504px`;
- input row approximately `50px`;
- result row approximately `35px`;
- category footer approximately `41px`;
- input `backdrop-filter` and dialog `backdrop-filter` are `none`;
- light/dark surfaces differ;
- no dialog-level overflow and the list is internal-only.

### Step 6

#### Target

- Files: `scripts/test-client.mjs`, `scripts/test-sidebar-recents.mjs`, `scripts/test-theme.mjs`, `lib/client.js`, this plan document.
- Generated bundle and final verification.

#### Current Behavior

- Tests use obsolete selectors and the old three-category tree-integrated contract.
- `lib/client.js` is the checked-in generated 0.5.15 bundle.
- Current test coverage does not include direct project result opening or search-owned portal isolation.

#### Change

- Finish test fixture updates:
  - Add a shortcut catalog snapshot containing `session.new` and `workspace.add`.
  - Add a helper to append search projects/workspaces without changing the persistent fixture contract.
  - Update selectors from searchbox to combobox, from `.dsc-thread-main` to `[data-dsc-search-session]`, and from `.dsc-search-results > .dsc-tree-scroll` to `.dsc-search-list`.
  - Replace the obsolete close-button flow with Escape/mask.
- Add/complete assertions for:
  - supported categories;
  - active descendant and input focus;
  - project rows and project opening;
  - 6,000-session heartbeat/isolation;
  - current search dialog not generating `.dsc-thread`/`.dsc-row-tooltip`;
  - dialog geometry and hidden scrollbar;
  - light/dark surface and no blur;
  - notification/view-menu exclusivity and floating sidebar retention.
- Run `npm run build`; verify `lib/client.js` includes the new CSS/helper/component and matches source.
- Update this document's Changed Files Tracking, Execution Log, Verification Checklist, and any Plan Adjustment entries.
- Do not update CHANGELOG/README/package version unless separately approved.

#### Reason

- The new architecture needs tests at both pure-data and real-DOM levels.
- Generated bundle must match source before any completion claim.
- The plan document is the execution source of truth and must reflect actual files/tests.

#### Risk

- Node SSR tests use a limited React stub; the new component should be tested in the browser rather than forced through unsupported hooks.
- Browser tests may be skipped when the DSH ASAR/browser path is unavailable; record skips explicitly and do not treat them as visual passes.
- Do not use the test-only shortcut catalog as proof that a shortcut is registered in production; it only proves display behavior.

#### Verification

```bash
npm run build
git diff --check
npm test
```

Expected: build succeeds; `lib/client.js` is regenerated; full suite has no new failures. Then run the real-host targeted browser suite with the ASAR and Chromium variables and record its pass/skip/fail counts.

---

## 4. Changed Files Tracking

Final record, derived from the actual working-tree diff:

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-11-codex-search-window-stability-and-fidelity-implementation-plan.md` | Add | Formal implementation plan, approval record, execution log, verification evidence, and final tracking. |
| `src/chrome.js` | Modify | Added an independent lightweight search palette with local query/category/selection state, host `useModalLayer`, fallback modal handling, IME-safe keyboard navigation, project rows, real action dispatch, and stale-async protection; removed parent search query/kind/occurrence state and redundant Home navigation. |
| `src/client.js` | Modify | Added `searchWindowProjection`, search limits, project/session rows, archive filtering, and a search-only timestamp parser; removed all search props, search row branches, search actions, and modal wrapping from `WorkspaceTree`. |
| `src/style.css` | Modify | Replaced the 520px search surface with the target `768×504` geometry, 35px rows, 50px input row, 41px category footer, hidden internal scrollbar, target light/dark surfaces, selected-row material, shortcut chips, and no backdrop blur; removed old sidebar-row search styles. |
| `scripts/test-client.mjs` | Modify | Added shortcut/project/selectPanel fixture support; replaced search browser tests with ten tests covering isolation, geometry, categories, project/session/folder actions, IME/focus/selection, archived restore, stale async, narrow themes, large-catalog heartbeat, and icon parity; updated notification/search exclusivity selectors. |
| `scripts/test-sidebar-recents.mjs` | Modify | Exported the pure projection helper and replaced obsolete tree-integrated search tests with projection tests for matching, first-project semantics, archive modes, limits, blank/subagent exclusion, and project title/path search. |
| `scripts/test-theme.mjs` | Modify | Updated generated-CSS contracts for width, max height, row height, hidden scrollbar, z-index, modal ownership surface, and removal of sidebar-row search styles. |
| `lib/client.js` | Modify | Regenerated only through `npm run build`; final generated client bundle is `1,033,097` bytes after checkout line-ending normalization. |

No other files were modified.

---

## 5. Verification Checklist

### 主流程验证

- [x] Open search from the sidebar home header.
- [x] Input receives focus; first visible option is selected.
- [x] Empty query shows quick actions, recent sessions, and recent projects.
- [x] Typing filters sessions by title and first project title.
- [x] Typing filters project rows by project title/path.
- [x] Category filters `全部 / 操作 / 聊天 / 项目` show only supported groups.
- [x] ArrowDown/ArrowUp changes selection while input retains focus.
- [x] Enter activates the selected action/session/project.
- [x] New chat calls `startSession`.
- [x] Open folder cancellation keeps the window open.
- [x] Open folder success creates and opens the workspace, then closes.
- [x] Ordinary session calls `openSession` and closes.
- [x] Archived session calls `unarchiveSession`, does not call `openSession`, and closes.
- [x] Project row calls `openWorkspace` and closes.
- [x] Escape and mask click close and restore focus where possible.

### 关联流程验证

- [x] Search and notification panel remain mutually exclusive.
- [x] Search and view-options menu remain mutually exclusive.
- [x] Floating sidebar remains open across search mask/blur interactions.
- [ ] Search and a pending archive-confirmation dialog were not exercised together in one scenario; both now use the same host modal stack and the existing archive browser suite passes. This remains a combined-scenario gap.
- [ ] Host native shortcut delivery while search is open was not directly exercised by the browser fixture. `useModalLayer` registers the dialog in the host modal stack, but this remains an environment-level gap.
- [x] Existing sidebar menus, drag/reorder, pin, archive, notifications, and recent pagination remain green in the complete real-host browser suite.
- [x] Search opening does not call `selectPanel(null)` when already on Home.
- [x] Opening search does not unmount or duplicate the persistent `.dsc-workspaces`.

### 边界情况验证

- [x] IME composition Enter does not execute an action.
- [x] Repeated Enter does not double-trigger.
- [x] Whitespace-only query behaves as an empty query.
- [ ] Missing-session error copy was implemented but not forced through a browser scenario.
- [x] Stale async unarchive cannot close a reopened search window.
- [x] Query with no matches shows the intended empty state.
- [x] At least 6,000 catalog sessions open the palette without an event-loop stall.
- [x] Result list scrolls internally at `390×360`.
- [x] Dialog is horizontally and vertically within the viewport.
- [x] Category footer remains visible and reachable in the short viewport.
- [ ] Long-title/path ellipsis is implemented in CSS and visible in the rendered fixture, but no dedicated extreme-length geometry assertion was added.
- [x] Light and dark surfaces follow the planned palette.
- [x] Reduced-motion users receive no required animation; the search surface has no keyframe animation.

### Test

- [x] New search projection tests pass: `3/3`.
- [x] Updated search browser tests pass: `10/10`.
- [x] Notification/search exclusivity browser test passes: `1/1`.
- [x] Full `npm test` has no new failures: `668 tests, 423 pass, 0 fail, 245 skipped` (skips are existing environment gates).
- [x] Complete real-host browser suite passes with the installed DSH ASAR: `292/292`.
- [x] Skipped full-suite browser tests are reported explicitly and are not treated as visual passes.

### Build

- [x] `npm run build` succeeds.
- [x] `lib/client.js` is regenerated through the build: `1,033,097` bytes on the main checkout.
- [x] Generated size/contract is recorded in the Execution Log.
- [x] `git diff --check` passes (only existing CRLF normalization warnings).

### Lint

- [x] No lint script exists in `package.json`; no lint was claimed.
- [x] No new toolchain or lint config was added.

### Typecheck

- [x] No typecheck script exists in `package.json`; no typecheck was claimed.
- [x] Runtime contract tests cover the new public helper/selectors.

---

## 6. Execution Log

### Step 1 Completed

Modified:

- `scripts/test-sidebar-recents.mjs`
- `scripts/test-client.mjs`
- `scripts/test-theme.mjs`

Changes:

- Added failing projection tests for first-project matching, archive modes, limits, exclusions, and project title/path rows.
- Added isolated-window browser assertions for the four supported categories, input-focused active selection, `768×504` geometry, no sidebar-row/tooltip reuse, and a 6,000-session event-loop heartbeat.
- Updated generated-CSS contracts before production changes.

Reason:

- Lock the root-cause regression and visual contract before implementation.

Verification:

- Projection tests failed with `f.searchWindowProjection is not a function`.
- Isolation browser test failed at `520 !== 768`.
- Theme contract failed on the required new `z-index`/geometry.

### Step 2 Completed

Modified:

- `src/client.js`
- `scripts/test-sidebar-recents.mjs`
- `lib/client.js` (interim build)

Changes:

- Added `SEARCH_*_LIMIT` constants and `searchWindowProjection`.
- Preserved first-associated-project semantics, updated-at ordering, blank/subagent exclusion, archive filtering, bounded results, project title/path filtering, and a search-only timestamp parser.
- Added the projection helper to the SSR fixture.

Reason:

- Search must be a pure, bounded projection and not a side effect of `WorkspaceTree`.

Verification:

- `node --test --test-name-pattern='search window projection' scripts/test-sidebar-recents.mjs`: `3/3 PASS`.
- Interim generated bundle: `1,031,304` bytes.

### Step 3 Completed

Modified:

- `src/chrome.js`
- `src/client.js`
- `lib/client.js` (interim build)

Changes:

- Removed all search props and search-only branches from `WorkspaceTree`.
- Kept the persistent tree mounted while the palette is open.
- Added a sibling `SidebarSearchWindow` with local query/category/selection state and lightweight rows.
- Removed old search query/kind/occurrence state from `makeSidebarChrome`.

Reason:

- Eliminate the full-tree move/remount and the resulting hidden tooltip portals and cross-module side effects.

Verification:

- Core open/action/IME browser tests passed.
- Large-catalog isolation assertion reached only the then-unimplemented width check, proving tree isolation and heartbeat behavior.

### Step 4 Completed

Modified:

- `src/chrome.js`
- `src/client.js`

Changes:

- Added host `useModalLayer` with fallback focus/tab handling.
- Added `aria-activedescendant` selection, input-focused arrow navigation, selected-row autoscroll, IME/repeat guards, and Enter activation.
- Added real new-chat, folder-picker, project, ordinary-session, and archived-restore actions.
- Added `alive` guards for stale async actions and actual shortcut-catalog chips.

Reason:

- Restore host-owned modal behavior and Codex-style keyboard interaction without reusing sidebar row machinery.

Verification:

- Open/focus/Escape, real actions, project rows, and IME browser tests passed.
- Notification/search exclusivity test was updated to the combobox role and passed.

### Step 5 Completed

Modified:

- `src/style.css`
- `lib/client.js` (interim build)

Changes:

- Implemented the target `768×504` surface, 35px rows, 50px input area, 41px category footer, 20px radius, hidden internal scrollbar, target light/dark surfaces, selected/hover states, and no backdrop blur.
- Removed obsolete close-button and sidebar-row search rules.

Reason:

- Match the supplied Codex reference without resurrecting the heavy row hierarchy.

Verification:

- `node --test scripts/test-theme.mjs`: `23/23 PASS`.
- Real-host search browser suite: `9/9 PASS` at this step.
- Rendered fixture geometry: panel `768×504`, input `50`, footer `41`, rows `35`.

### Step 6 Completed

Modified:

- `scripts/test-client.mjs`
- `scripts/test-sidebar-recents.mjs`
- `scripts/test-theme.mjs`
- `lib/client.js`
- this plan document

Changes:

- Added category filtering, shortcut-chip, no-redundant-`selectPanel`, key-repeat, project-path, and archived-no-open assertions.
- Finalized the test fixture and removed the remaining obsolete searchbox selector.
- Rebuilt the bundle and recorded final verification.

Reason:

- Complete the plan’s verification matrix and ensure all actual changes are tracked.

Verification:

- `npm run build`: PASS; client `1,033,097` bytes on the main checkout.
- `node --test scripts/test-sidebar-recents.mjs`: `69/69 PASS`.
- `node --test scripts/test-theme.mjs`: `23/23 PASS`.
- Targeted search + notification browser suite: `11/11 PASS`.
- Complete real-host `scripts/test-client.mjs`: `292/292 PASS`.
- Full `npm test`: `668 tests, 423 pass, 0 fail, 245 skipped`.
- `git diff --check`: PASS.

## 7. Plan Adjustment

No Plan Adjustment was required. No file outside the approved list was modified. The only implementation detail clarified during coding was using a dedicated search-only timestamp parser rather than changing the existing sidebar `sessionUpdatedAt` helper, preserving normal sidebar behavior.
