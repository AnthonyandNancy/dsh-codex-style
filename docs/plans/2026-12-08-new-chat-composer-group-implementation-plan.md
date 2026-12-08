# New Chat Composer Group Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore the Codex-style new-chat input group by adding a hero-only project context strip above the host composer card, matching the reference geometry while preserving the host editor, draft, attachments, model selection, permission selection, and submit behavior.

**Architecture:** The host owns the composer editor and all input actions. The plugin adds one pure workspace-entry helper in `src/chrome.js`, renders a context strip inside the public `conversation.hero.workspace` slot, and applies hero-only CSS in `src/style.css`. The host AgentPreset and hero options are hidden only in the hero state by CSS to match the reference; their registrations and active-session behavior are untouched.

**Tech Stack:** JavaScript client bundle (`src/client.js`, `src/chrome.js`), CSS (`src/style.css`), generated `lib/client.js`, Node test runner (`node --test`), Playwright/Chromium for browser layout checks.

## Global Constraints

- Only files listed in section 4 may be modified. Any additional file requires a Plan Adjustment and approval before editing.
- Do not modify DSH host source, `src/body.js`, `src/header.js`, `src/navigation.js`, `src/skills*`, `src/image-annotations*`, `src/sidebar-pins.js`, `package.json`, lockfiles, `cordis.patch.yml`, or release archives.
- Do not add dependencies, design tokens, persistence keys, host RPCs, or a second state owner.
- `lib/client.js` is generated: edit `src/*`, then run `npm run build`; never hand-edit `lib/client.js`.
- Do not commit, publish, install into a profile, or regenerate release archives unless the user separately authorizes it.
- Preserve host-owned editor, draft, attachment, upload, submit, stop, model, permission, workspace-selection, and agent-preset state.
- The context strip is hero-only. Active conversations must retain their existing composer layout.
- The “此计算机” entry is rendered only when `ctx.workspaces.list.items` contains `workspaceId: "default-workspace"`. Do not fabricate a root workspace.
- Do not hard-code model names or reasoning labels. Model text continues to come from `modelDirectories`.
- This plan intentionally hides `conversation.hero.agentPreset` and any non-empty `conversation.hero.options` content in the hero state to match the reference image. Their host registrations remain mounted and active-session rendering is unchanged. If the user requires these controls to remain visible in new chat, stop before coding and update the plan.
- Requirement scope is exactly the new-chat input group: the context strip, input card geometry, placeholder presentation, and the permission trigger label. Do not redesign the hero headline, sidebar, session header, or active conversation.

---

# Implementation Plan

## 1. Goal

### Modification goal

1. In the new-chat hero state, render a Codex-style context strip above the composer card:
   - “此计算机” when the host exposes `default-workspace`.
   - The current project name from `selectedId`.
   - A “more projects” menu that reuses the host workspace list and host `onPick(workspaceId)` selection path.
2. Make the hero composer card match the reference geometry:
   - context strip width = card width minus 32px;
   - strip height 40px, top corners 16px;
   - card minimum height 100px, radius 22px;
   - no visible gap between strip and card.
3. Show “随心输入” only for the editable empty hero composer, without replacing host placeholder text in disabled, blocked, or workspace-picker states.
4. Change the `danger-full-access` permission trigger label from “完全权限” to “完全访问”.
5. Keep all host input behavior and all active-conversation styles unchanged.

### Not included

- No change to the hero headline “我们要构建什么？” or `conversation.hero.brand.mark`.
- No change to the host editor, draft persistence, attachment pipeline, uploads, image annotations, submit modes, stop button, or keyboard shortcuts.
- No hard-coded model name or reasoning effort.
- No new project persistence, workspace root state, or host RPC.
- No redesign of active conversation composer.
- No new test framework, dependency, or npm script.
- No commit, publish, profile install, or release archive regeneration.

### Success criteria

- New-chat hero shows a context strip with “此计算机” only when `default-workspace` exists, the current project, and a working more-projects menu.
- Selecting a project from the strip calls the host-provided `onPick(workspaceId)` and updates the current project without losing the draft or attachments.
- Context strip width is card width minus 32px within 1 CSS px, and the strip and card share the same horizontal center.
- Context strip height is 40px, card minimum height is 100px, and there is no visible vertical gap between them.
- Active conversation composer geometry is unchanged.
- Host AgentPreset and non-empty hero options are not visible in hero; their registrations remain mounted and active-session controls are unchanged.
- Permission trigger for `danger-full-access` reads “完全访问” while custom host permission names remain untouched.
- `npm run build` succeeds and the generated bundle contains the new CSS and helper.
- Targeted tests and the existing full test suite pass.

---

## 2. Current Understanding

### 2.1 Current implementation

The plugin is a DSH client extension built from `src/*` into `lib/client.js`. It does not own the composer editor. The host renders the hero and composer slots; the plugin contributes presentation components and CSS.

```text
ctx.uiWorkspace.startSession()
  -> host conversation hero
  -> [data-conversation-content][data-content-phase="hero"]
     -> [data-composer-seat][data-conversation-region="composer"]
        -> composerStack.composerHero
           -> HeroShell
              -> conversation.hero.brand.mark
                 -> plugin EmptyHero ("我们要构建什么？")
           -> heroWorkspaceRow
              -> host WorkspaceChip
              -> conversation.hero.workspace
                 -> plugin makeHeroWorkspace
              -> conversation.hero.agentPreset
                 -> host AgentPresetSeat
              -> heroOptions
                 -> conversation.hero.options
           -> conversation.input.dock
              -> Todo / Goal / Queue
           -> conversation.composer.bar
              -> host InputBar
                 -> [data-composer-card]
                    -> conversation.input.attachments
                    -> [data-composer-input] + [data-composer-placeholder]
                    -> tools row
                       -> "+"
                       -> conversation.input.permission
                       -> conversation.input.plan
                       -> conversation.input.left
                    -> trailing row
                       -> conversation.input.right
                       -> conversation.input.model
                       -> conversation.input.activity
                       -> send/stop button
                 -> [data-composer-dock]
```

### 2.2 Involved modules

| File | Responsibility |
| --- | --- |
| `src/chrome.js` | `EmptyHero`, `makeHeroWorkspace`, hero workspace DOM marking |
| `src/client.js` | Slot registration, `Popover`, `Option`, `Icon`, `useSource`, permission copy, model picker, composer width sync |
| `src/style.css` | Hero workspace rules, composer card rules, permission/model pill rules, light/dark theme overrides |
| `scripts/test-client.mjs` | Bundle VM fixtures, model picker tests, lifecycle tests |
| `scripts/test-theme.mjs` | Generated CSS assertions and theme tests |
| `scripts/build.mjs` | Concatenates sources into `lib/client.js` |
| `lib/client.js` | Generated artifact; never hand-edited |

### 2.3 Data flow and ownership

- Workspace list: `ctx.workspaces.list`; items contain `workspaceId`, `title`, `path`, and `sessionIds`.
- Current project: host passes `selectedId` to `conversation.hero.workspace`.
- Project selection: host passes `onPick(workspaceId)`; the host handles draft and attachment migration.
- Host WorkspaceChip: the real button used by the host picker; currently marked by `makeHeroWorkspace` with `data-dsc-hero-workspace-trigger`.
- Host AgentPreset: rendered by the host into `conversation.hero.agentPreset`; no plugin state.
- Host hero options: rendered into `conversation.hero.options`; empty in the current reference state.
- Composer editor and all input state: host `InputBar` / `InputHub`.
- Model selection: host `modelDirectories` store plus `directory.select()`.
- Permission selection: host permission projection plus `/permission` command.
- Composer card width: measured by `src/client.js:1530-1562` into `--dsc-composer-visual-width`.

### 2.4 Confirmed impact scope

Directly impacted:

- `src/chrome.js`
- `src/style.css`
- `src/client.js`
- `scripts/test-client.mjs`
- `scripts/test-theme.mjs`
- generated `lib/client.js`

Checked and not requiring changes:

- `src/body.js`, `src/header.js`, `src/navigation.js`, `src/skills*`, `src/image-annotations*`, `src/sidebar-pins.js`
- host source, `package.json`, lockfiles, `cordis.patch.yml`, release archives
- `makeModelPicker` data and menu logic
- `makePermissionPicker` selection and confirmation logic
- host composer editor and attachment pipeline

### 2.5 Requirement/code discrepancies

1. The reference top strip has a “此计算机” root plus a project tab. DSH exposes only a single host WorkspaceChip and `conversation.hero.workspace`; there is no public root-tab collection. This plan uses `workspaceId: "default-workspace"` when present and does not fabricate the root.
2. The reference has no AgentPreset, but DSH renders one. This plan hides it only in hero to match the reference; the host registration remains mounted and active sessions are unchanged.
3. The reference placeholder is “随心输入”, but the host owns the placeholder text. This plan changes only the visual empty editable hero state via CSS; disabled, blocked, and workspace-picker states keep the host text.
4. The reference model label is a Codex model; the plugin must keep the real host model data. No model name or effort is hard-coded.
5. The reference permission label is “完全访问”; this is plugin-owned copy and can be changed safely.

---

## 3. Implementation Steps

### Step 1: Add the `composerContextEntries` helper and its unit test

#### Target

- File: `src/chrome.js`
- Function: new `composerContextEntries(workspaces, selectedId)` immediately above `makeHeroWorkspace`
- Test: `scripts/test-client.mjs`
- Test helper: new `loadClientExports(source)` near the top of `scripts/test-client.mjs`

#### Current Behavior

`makeHeroWorkspace` reads `ctx.workspaces.list` directly and only marks the host WorkspaceChip. There is no pure function that derives the “此计算机” and current-project entries, so the mapping cannot be tested independently of React and the DOM.

#### Change

Add this function above `makeHeroWorkspace`:

```js
function composerContextEntries(workspaces, selectedId) {
  const items = Array.isArray(workspaces?.items) ? workspaces.items : [];
  const root = items.find(row => row.workspaceId === 'default-workspace');
  const current = selectedId === undefined ? undefined : items.find(row => row.workspaceId === selectedId);
  const entries = [];
  if (root) entries.push({ kind: 'root', workspaceId: root.workspaceId, label: '此计算机' });
  if (current && current.workspaceId !== root?.workspaceId) {
    entries.push({
      kind: 'project',
      workspaceId: current.workspaceId,
      label: current.title || current.path || '未命名项目'
    });
  }
  return entries;
}
```

Add this test helper after `modelPickerBrowserSkip` in `scripts/test-client.mjs`:

```js
async function loadClientExports(source) {
  let plugin;
  const window = {
    __ModuleLoader__: {
      load: definition => {
        plugin = definition.factory(name => {
          if (name === 'react') return { Component: class {} };
          if (name === '@deepseek-ai/dsh-client-store') {
            return { createSnapshotStore: value => ({ getSnapshot: () => value, set: next => { value = next; } }) };
          }
          return {};
        });
      }
    },
    localStorage: { getItem: () => null }
  };
  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', `module.exports.fixture = { ${source} }; return module.exports;`);
  new Script(bundle).runInNewContext({ window, console: { warn() {}, error() {} } });
  return plugin.fixture;
}
```

Add this test at the end of `scripts/test-client.mjs`:

```js
test('composer context entries derive the computer and current project', async () => {
  const { composerContextEntries } = await loadClientExports('composerContextEntries');
  const root = { workspaceId: 'default-workspace', title: '默认工作区', path: 'C:\\' };
  const project = { workspaceId: 'p1', title: '图标包项目移动端', path: 'D:\\code\\icon-pack' };

  assert.deepEqual(composerContextEntries({ items: [root, project] }, 'p1'), [
    { kind: 'root', workspaceId: 'default-workspace', label: '此计算机' },
    { kind: 'project', workspaceId: 'p1', label: '图标包项目移动端' }
  ]);
  assert.deepEqual(composerContextEntries({ items: [root, project] }, 'default-workspace'), [
    { kind: 'root', workspaceId: 'default-workspace', label: '此计算机' }
  ]);
  assert.deepEqual(composerContextEntries({ items: [project] }, 'p1'), [
    { kind: 'project', workspaceId: 'p1', label: '图标包项目移动端' }
  ]);
  assert.deepEqual(composerContextEntries({ items: [root] }, 'missing'), [
    { kind: 'root', workspaceId: 'default-workspace', label: '此计算机' }
  ]);
  assert.deepEqual(composerContextEntries({ items: [{ workspaceId: 'p2', path: 'D:\\code\\no-title' }] }, 'p2'), [
    { kind: 'project', workspaceId: 'p2', label: 'D:\\code\\no-title' }
  ]);
  assert.deepEqual(composerContextEntries({ items: [] }, 'missing'), []);
});
```

Execution order within this step:

1. Add the test helper and test.
2. Run `node --test scripts/test-client.mjs`; expected failure because `composerContextEntries` is not defined in the current generated bundle.
3. Add `composerContextEntries` to `src/chrome.js`.
4. Run `npm run build` and then `node --test scripts/test-client.mjs`; expected pass.

#### Reason

The mapping from host workspace data to the context strip is pure and should be tested without React. Keeping it separate prevents duplicated root/current logic in the component and makes the “no default workspace” behavior explicit.

#### Risk

- `workspaces.items` may be missing during host startup; the helper must return `[]` rather than throw.
- `selectedId` may be `undefined`; do not match an arbitrary item with an undefined `workspaceId`.
- A project with no `title` must fall back to `path`, then “未命名项目”.
- The root label is fixed to “此计算机”; do not use the host root title because the reference uses that exact label.

#### Verification

Run:

```bash
node --test scripts/test-client.mjs
```

Expected before implementation: failure mentioning `composerContextEntries` is not defined.

After implementation:

```bash
npm run build
node --test scripts/test-client.mjs
```

Expected: the new test passes and existing test-client tests are unchanged.

---

### Step 2: Render the context strip in `makeHeroWorkspace`

#### Target

- File: `src/chrome.js`
- Function: `makeHeroWorkspace(ctx)`
- Component: returned `HeroWorkspace({ open, anchorRef, selectedId, onPick, onClose })`
- Host anchors: `anchorRef.current.parentElement`, `[data-slot="conversation.hero.agentPreset"]`

#### Current Behavior

`makeHeroWorkspace` marks the host WorkspaceChip and its parent row, renders a hidden `span` for the marker, and renders a project Popover only when the host `open` prop is true. The host WorkspaceChip remains the visible project trigger. There is no “此计算机” entry and no plugin-owned context strip.

#### Change

Replace the body of `makeHeroWorkspace` with the following implementation. Keep the existing `useSource(ctx.workspaces.list)` source and the existing `Popover`/`Option` primitives.

```js
function makeHeroWorkspace(ctx) {
  return function HeroWorkspace({ open, anchorRef, selectedId, onPick, onClose }) {
    const workspaces = useSource(ctx.workspaces.list);
    const items = Array.isArray(workspaces?.items) ? workspaces.items : [];
    const entries = composerContextEntries(workspaces, selectedId);
    const contextRef = useRef(null);
    const menuAnchor = useRef(null);
    const [menuOpen, setMenuOpen] = useState(false);

    // Host card clicks can open the host picker even though the host chip is visually hidden.
    useEffect(() => { setMenuOpen(!!open); }, [open]);

    useLayoutEffect(() => {
      const button = anchorRef?.current;
      const row = button?.parentElement;
      if (!row || !row.contains(contextRef.current)) return;
      const marks = [[row, 'data-dsc-hero-workspace-row'], [button, 'data-dsc-hero-workspace-trigger']];
      const previous = marks.map(([node, name]) => node.getAttribute(name));
      marks.forEach(([node, name]) => node.setAttribute(name, ''));
      return () => marks.forEach(([node, name], i) => {
        if (previous[i] === null) node.removeAttribute(name);
        else node.setAttribute(name, previous[i]);
      });
    }, [anchorRef]);

    const closeMenu = () => { setMenuOpen(false); onClose?.(); };
    const choose = workspaceId => { setMenuOpen(false); onPick?.(workspaceId); };
    const menu = menuOpen && h(Popover, {
      anchor: menuAnchor,
      label: '选择项目',
      onClose: closeMenu,
      width: 280,
      placement: 'top-start'
    },
      h('div', { className: 'dsc-menu-heading' }, '选择项目'),
      items.map(row => h(Option, {
        key: row.workspaceId,
        title: row.title || row.path || '未命名项目',
        detail: row.path,
        icon: 'folder',
        selected: row.workspaceId === selectedId,
        onClick: () => choose(row.workspaceId)
      })),
      !items.length && h('div', { className: 'dsc-empty' }, '先在左侧添加项目'));

    return h(React.Fragment, null,
      h('div', {
        ref: contextRef,
        className: 'dsc-composer-context',
        'data-dsc-composer-context': '',
        'aria-label': '项目'
      },
        entries.map(entry => h('button', {
          key: entry.workspaceId,
          type: 'button',
          'aria-current': entry.workspaceId === selectedId ? 'page' : undefined,
          onClick: () => { if (entry.workspaceId !== selectedId) choose(entry.workspaceId); }
        },
          h(Icon, { name: entry.kind === 'root' ? 'monitor' : 'folder', size: 15 }),
          h('span', null, entry.label))),
        !entries.length && h('button', {
          type: 'button',
          onClick: () => setMenuOpen(true)
        },
          h(Icon, { name: 'folder', size: 15 }),
          h('span', null, '选择项目')),
        h('button', {
          ref: menuAnchor,
          type: 'button',
          className: 'dsc-composer-context-more',
          'aria-label': '更多项目',
          'aria-haspopup': 'menu',
          'aria-expanded': menuOpen,
          onClick: () => setMenuOpen(value => !value)
        }, h(Icon, { name: 'more', size: 15 }))),
      menu);
  };
}
```

Do not change the host `conversation.hero.agentPreset` registration. The CSS in Step 3 hides it only in the hero state.

#### Reason

`conversation.hero.workspace` is the only public single slot in the hero row. Rendering the context strip there gives the plugin control over the root/project/more presentation while still using the host workspace list and host `onPick` action. Hiding the host WorkspaceChip avoids two competing project triggers.

#### Risk

- The host `open` prop can be true from a card click even when the host chip is hidden; the `useEffect` above mirrors that state into the plugin menu.
- `anchorRef.current` may be null on the first render; the layout effect must return without throwing.
- `menuAnchor` must always be attached to a rendered button before the Popover opens.
- The host `onPick` may reject an invalid workspace; do not swallow that error or mutate local state to pretend it succeeded.
- If `items` is empty, the strip still shows “选择项目” and the more button; the menu shows the existing empty-state text.
- The host AgentPreset is intentionally hidden by CSS in Step 3. This is a visual-only hero change; its registration remains mounted.

#### Verification

Run the helper test and build:

```bash
npm run build
node --test scripts/test-client.mjs
```

Browser checks in the DSH app:

1. Open a new chat with a `default-workspace` and a current project.
2. Confirm the strip shows “此计算机”, the current project, and the more button.
3. Click “此计算机”; confirm the host selects that workspace.
4. Click the current project; confirm no redundant action occurs.
5. Open the more menu; select another project; confirm the current project changes and the draft remains.
6. Open a new chat with no `default-workspace`; confirm “此计算机” is absent and no fake root appears.
7. Open a new chat with no selected project; confirm “选择项目” opens the same menu.

Expected: the host selection path is used, the draft is preserved, and the menu closes on selection or Escape.

---

### Step 3: Add hero-only context strip and card CSS

#### Target

- File: `src/style.css`
- Placement: immediately after the existing hero workspace rules at lines 56-59
- Scope: only `[data-conversation-content][data-content-phase="hero"]`
- New classes: `.dsc-composer-context`, `.dsc-composer-context-more`
- Host anchors: `[data-dsc-hero-workspace-row]`, `[data-dsc-hero-workspace-trigger]`, `[data-slot="conversation.hero.agentPreset"]`, `[data-composer-card]`, `[data-composer-input]`, `[data-composer-placeholder]`

#### Current Behavior

The hero workspace row is a centered flex row with 4px gaps, 8px horizontal padding, and an 8px bottom margin. The host WorkspaceChip and AgentPreset are 28px pill controls. The composer card has a 98px minimum height and is separated from the row by the host composerStack gap. There is no gray context strip and no card-to-strip connection.

#### Change

Insert the following CSS after the existing `[data-dsc-hero-workspace-trigger]` hover rule:

```css
/* 新建聊天：Codex 顶部项目条与输入卡的组合几何。
   仅作用于 hero；active conversation 继续使用原有 composer 样式。 */
body[data-dsh-codex-style]
[data-conversation-content][data-content-phase="hero"]
[data-dsc-hero-workspace-row]:has([data-dsc-composer-context]) {
  display: flex;
  flex-wrap: nowrap;
  align-items: flex-end;
  justify-content: center;
  width: 100%;
  margin: 0 auto -8px;
  padding: 0;
  gap: 0;
}

body[data-dsh-codex-style]
[data-conversation-content][data-content-phase="hero"]
[data-dsc-hero-workspace-row]:has([data-dsc-composer-context])
[data-dsc-hero-workspace-trigger] {
  display: none;
}

body[data-dsh-codex-style]
[data-conversation-content][data-content-phase="hero"]
[data-dsc-hero-workspace-row]:has([data-dsc-composer-context])
> [data-slot="conversation.hero.agentPreset"] {
  display: none;
}

.dsc-composer-context {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 4px;
  width: calc(100% - 32px);
  min-height: 40px;
  margin: 0 auto;
  padding: 0 16px;
  overflow: hidden;
  border-radius: 16px 16px 0 0;
  background: var(--cx-summary);
  color: var(--cx-text-2);
}

.dsc-composer-context > button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 1 auto;
  min-width: 0;
  height: 28px;
  padding: 0 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
}

.dsc-composer-context > button:hover,
.dsc-composer-context > button[aria-current="page"] {
  background: var(--cx-hover);
  color: var(--cx-text);
}

.dsc-composer-context > button:focus-visible {
  outline: 2px solid var(--cx-focus);
  outline-offset: 1px;
}

.dsc-composer-context > button > span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dsc-composer-context > .dsc-composer-context-more {
  flex: none;
  justify-content: center;
  width: 28px;
  margin-left: auto;
  padding: 0;
}

body[data-dsh-codex-style]
[data-conversation-content][data-content-phase="hero"]
[data-slot="conversation.composer.bar"] [data-composer-card] {
  box-sizing: border-box;
  min-height: 100px;
  padding: 8px 16px 6px;
  border-radius: 22px;
  background: var(--cx-composer-fill);
  box-shadow: var(--cx-composer-shadow);
}

body[data-dsh-codex-style]
[data-conversation-content][data-content-phase="hero"]
[data-slot="conversation.composer.bar"] [data-composer-card]
> div:has([data-composer-input]) + div {
  padding-left: 10px;
  padding-right: 10px;
}

body[data-dsh-codex-style]
[data-conversation-content][data-content-phase="hero"]
[data-slot="conversation.composer.bar"] [data-composer-input] {
  min-height: 42px;
  padding-left: 12px;
}

body[data-dsh-codex-style]
[data-conversation-content][data-content-phase="hero"]
[data-slot="conversation.composer.bar"] [data-composer-placeholder] {
  left: 12px;
}

/* 只在空的可编辑 hero 输入态显示参考文案；禁用、阻塞和工作区选择态保留宿主文案。 */
body[data-dsh-codex-style]
[data-conversation-content][data-content-phase="hero"]
[data-slot="conversation.composer.bar"] [data-composer-card]:not(:has([data-composer-input][aria-disabled="true"])):not(:has([data-composer-input][contenteditable="false"])):not(:has([data-composer-input][aria-haspopup="menu"]))
[data-composer-placeholder] {
  font-size: 0;
}

body[data-dsh-codex-style]
[data-conversation-content][data-content-phase="hero"]
[data-slot="conversation.composer.bar"] [data-composer-card]:not(:has([data-composer-input][aria-disabled="true"])):not(:has([data-composer-input][contenteditable="false"])):not(:has([data-composer-input][aria-haspopup="menu"]))
[data-composer-placeholder]::after {
  content: "随心输入";
  color: var(--cx-text-3);
  font-size: 14px;
  line-height: 22px;
}
```

Do not remove the existing `.dsc-pill`, model, permission, or active-composer rules. Do not add a light-theme duplicate unless browser verification shows a contrast failure; the existing `--cx-summary`, `--cx-composer-fill`, `--cx-composer-shadow`, `--cx-text-2`, `--cx-text-3`, and `--cx-hover` tokens already switch with the host theme.

#### Reason

The reference input group is a gray strip sitting directly on a white card. The host row is the only available container around the context strip and card, so the row must lose its gap and the strip must use a negative bottom margin to meet the card. The host WorkspaceChip and AgentPreset would otherwise appear as extra controls that do not exist in the reference.

#### Risk

- `margin: 0 auto -8px` depends on the host `composerStack` gap of 8px. If the host changes that gap, the strip and card may overlap or separate; verify computed geometry in the browser.
- `overflow: hidden` on the context strip clips focus outlines at the rounded top corners; the button focus outline is inset with `outline-offset: 1px`, but verify keyboard focus visually.
- The `:has()` selectors require Chromium support; the existing plugin already uses `:has()`, so this is consistent with the current runtime.
- The `div:has([data-composer-input]) + div` selector assumes the host row immediately follows the editor container. Verify the current host DOM before finalizing; if the host structure changes, update this selector rather than adding a private hashed class.
- The placeholder pseudo-element is visual only. Screen readers continue to receive the host placeholder text. Do not use this technique to change disabled or blocked messages.
- Hiding AgentPreset is a functional visual change in hero. It is intentional for reference parity and must be called out in the final report.

#### Verification

Run:

```bash
npm run build
node --test scripts/test-theme.mjs
```

Browser checks in the DSH app at 1280×900 and 1600×1000:

1. Measure the context strip and card:
   - `strip.width` equals `card.width - 32` within 1px.
   - `strip.left + strip.width / 2` equals `card.left + card.width / 2` within 1px.
   - `strip.height` is 40px.
   - `card.height` is at least 100px for a single-line empty draft.
   - `card.top - strip.bottom` is 0 within 1px.
2. Confirm the context strip is gray and the card is white in light theme, and both use the dark tokens in dark theme.
3. Confirm the host WorkspaceChip and AgentPreset are not visible in hero.
4. Type one line, eight lines, and a long unbroken string; confirm the card grows and the strip stays attached.
5. Attach an image and a file; confirm the attachment rail is not clipped by the card radius or padding.
6. Open the model menu and permission menu; confirm their Popovers are not clipped by the card.
7. Switch to an active conversation; confirm the card geometry and all controls are unchanged.

Expected: no overlap, no clipping, and active conversation is visually unchanged.

---

### Step 4: Change the permission trigger label and add its test

#### Target

- File: `src/client.js`
- Constant: `PERMISSION_COPY`
- Entry: `'danger-full-access'`
- Test: `scripts/test-client.mjs`

#### Current Behavior

`PERMISSION_COPY['danger-full-access'].title` is “完全权限”. `permissionCopy()` uses that localized title when the host name is `Full Access`, `Full access`, or equal to the raw value. The permission menu and risk dialog are otherwise unchanged.

#### Change

Change only the title:

```js
'danger-full-access': {
  title: '完全访问',
  hostNames: ['Full Access', 'Full access'],
  description: '可访问完整文件系统，且不再逐项请求批准。'
},
```

Add this test at the end of `scripts/test-client.mjs`:

```js
test('danger-full-access permission trigger uses the reference label', async () => {
  const { permissionCopy } = await loadClientExports('permissionCopy');
  assert.equal(permissionCopy({ value: 'danger-full-access', name: 'Full Access' }).title, '完全访问');
  assert.equal(permissionCopy({ value: 'danger-full-access', name: 'Full access' }).title, '完全访问');
  assert.equal(permissionCopy({ value: 'danger-full-access', name: 'Custom Host Name' }).title, 'Custom Host Name');
});
```

Do not change `PERMISSION_RISK_COPY`, the permission menu heading, the risk dialog copy, the `/permission` command, or the permission selection logic.

#### Reason

The trigger label is plugin-owned copy and the reference uses “完全访问”. The test protects the localized label while ensuring custom host names are not overwritten.

#### Risk

- `permissionCopy()` deliberately preserves custom host names; the test must keep that behavior.
- The risk dialog title already says “要开启完全访问权限吗？”; do not rename it.
- The permission trigger is shared by all sessions; the label change affects active sessions too, which is intended.

#### Verification

Run:

```bash
npm run build
node --test scripts/test-client.mjs
```

Browser checks:

1. Open the permission menu in a new chat and in an active session.
2. Confirm the trigger reads “完全访问” when the current value is `danger-full-access`.
3. Confirm selecting `danger-full-access` still opens the existing risk confirmation.
4. Confirm cancel and confirm still work and the host permission state updates.

Expected: label changed, behavior unchanged.

---

### Step 5: Add generated-CSS assertions, rebuild, and run verification

#### Target

- File: `scripts/test-theme.mjs`
- Generated file: `lib/client.js`
- Commands: `npm run build`, targeted tests, full `npm test`

#### Current Behavior

`scripts/test-theme.mjs` already reads `CSS_TEXT` from the generated bundle and asserts composer width axis, active-row styles, and menu geometry. There are no assertions for the new hero context strip or hero card geometry.

#### Change

Add a new test near the existing composer CSS test in `scripts/test-theme.mjs`:

```js
test('hero composer context strip and card styles ship in the generated bundle', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const cssMatch = bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(cssMatch, 'CSS_TEXT literal must exist');
  const css = JSON.parse(cssMatch[1]);

  assert.match(css, /\.dsc-composer-context\s*\{[^}]*min-height:\s*40px/);
  assert.match(css, /\.dsc-composer-context\s*\{[^}]*border-radius:\s*16px 16px 0 0/);
  assert.match(css, /\.dsc-composer-context\s*\{[^}]*width:\s*calc\(100% - 32px\)/);
  assert.match(css, /\[data-dsc-hero-workspace-row\]:has\(\[data-dsc-composer-context\]\)[^{]*\{[^}]*margin:\s*0 auto -8px/);
  assert.match(css, /\[data-dsc-hero-workspace-row\]:has\(\[data-dsc-composer-context\]\)[^{]*\[data-dsc-hero-workspace-trigger\][^{]*\{[^}]*display:\s*none/);
  assert.match(css, /\[data-dsc-hero-workspace-row\]:has\(\[data-dsc-composer-context\]\)[\s\S]*?\[data-slot="conversation\.hero\.agentPreset"\][^{]*\{[^}]*display:\s*none/);
  assert.match(css, /\[data-content-phase="hero"\][\s\S]*?\[data-composer-card\][^{]*\{[^}]*min-height:\s*100px/);
  assert.match(css, /\[data-content-phase="hero"\][\s\S]*?\[data-composer-placeholder\]::after\s*\{[^}]*content:\s*"随心输入"/);
});
```

Then run the build and all verification commands:

```bash
npm run build
node --check lib/client.js
node --test scripts/test-client.mjs scripts/test-theme.mjs
npm test
```

#### Reason

`lib/client.js` is generated from `src/*`; the CSS assertions ensure the hero-only rules survive the build and do not accidentally become global. The full suite catches lifecycle, theme, and existing composer regressions.

#### Risk

- CSS regex assertions can be brittle if the formatter changes whitespace; keep them anchored to the actual generated selectors and property order.
- The full suite may include browser tests that require `DSH_ASAR` and a Chromium executable; record environment skips separately from product failures.
- `npm test` includes image-annotation and body tests that may be slow; do not interpret a timeout as a product regression without reading the failure.

#### Verification

Expected:

- `npm run build` prints the built plugin name and a nonzero client byte count.
- `node --check lib/client.js` exits 0.
- Targeted tests pass.
- `npm test` passes, or any environment-only skip is explicitly recorded with its reason.
- `package.json` has no lint or typecheck script; record both as N/A rather than inventing commands.

---

## 4. Changed Files Tracking

| File | Action | Change |
| ---- | ------ | ------ |
| `src/chrome.js` | Modify | Added `composerContextEntries(workspaces, selectedId)` and replaced the host-chip-only `makeHeroWorkspace` body with the hero context strip, project/more buttons, and host `onPick` menu. |
| `src/style.css` | Modify | Added hero-only context strip and card geometry, host chip/AgentPreset/hero-options hiding, and editable-hero placeholder presentation. Final strip-to-card spacing uses `margin: 0 auto -24px` with the host 8px stack gap. |
| `src/client.js` | Modify | Changed `PERMISSION_COPY['danger-full-access'].title` from `完全权限` to `完全访问`. |
| `scripts/test-client.mjs` | Modify | Added `loadClientExports`, context-entry helper test, and permission-label test. |
| `scripts/test-theme.mjs` | Modify | Added generated CSS assertions for the hero context strip, card geometry, scoped hiding, and placeholder. |
| `lib/client.js` | Modify | Regenerated with `npm run build` on top of the current 0.5.0 source; contains the helper, context strip CSS, and permission label. |
| `docs/plans/2026-12-08-new-chat-composer-group-implementation-plan.md` | Modify | Integrated the execution record, plan adjustment, and verified changed-file table into the 0.5.0 plan document. |

## 5. Verification Checklist

### Main flow

- [ ] New chat shows the hero context strip with “此计算机” only when `default-workspace` exists.
- [ ] Current project is shown from `selectedId`.
- [ ] More-projects menu lists host workspaces and uses `onPick(workspaceId)`.
- [ ] Selecting a project updates the current project without losing the draft or attachments.
- [ ] Empty editable hero shows “随心输入”.
- [ ] Typing hides the placeholder and grows the card naturally.
- [ ] Send uses the host submit path and transitions to the active conversation.

### Associated flows

- [ ] Model selector opens, switches model/effort, and is not clipped by the card.
- [ ] Permission selector opens; “完全访问” triggers the existing risk confirmation; cancel/confirm work.
- [ ] Attachments rail, upload state, and remove buttons are not clipped.
- [ ] Todo/Goal/Queue docks keep the same width, center, and spacing.
- [ ] Host AgentPreset is hidden in hero but its registration remains mounted.
- [ ] Active conversation composer is visually unchanged.
- [ ] Light and dark themes both use the intended tokens.

### Boundary cases

- [ ] No `default-workspace`: no fake “此计算机”.
- [ ] No current project: “选择项目” opens the menu.
- [ ] Empty workspace list: menu shows the existing empty state.
- [ ] Project with no title: falls back to `path`, then “未命名项目”.
- [ ] Long project names ellipsize and do not push the more button out.
- [ ] Narrow viewport: no horizontal overflow or overlap.
- [ ] Disabled/blocked/workspace-picker composer: host placeholder text remains.
- [ ] Keyboard: Tab reaches strip buttons; Enter/Space activate; Escape closes the menu.
- [ ] Reduced motion: no new required animation.

### Test

- [ ] `node --test scripts/test-client.mjs` passes.
- [ ] `node --test scripts/test-theme.mjs` passes.
- [ ] `npm test` passes, with any environment-only skips documented.

### Build

- [ ] `npm run build` succeeds.
- [ ] `node --check lib/client.js` exits 0.
- [ ] Generated `lib/client.js` contains the helper and new CSS.

### Lint

- [ ] No lint script exists in `package.json`; record N/A. Do not add a new linter for this change.

### Typecheck

- [ ] No typecheck script exists in `package.json`; record N/A. Do not add a typechecker for this change.

---

## Plan Adjustment

### Adjustment 1: Hero strip-to-card spacing

Original plan:

- The hero row used `margin: 0 auto -8px` to cancel the host composerStack gap.

New finding:

- The built CSS fixture showed the strip bottom and card top are both inside the hero row-level flex flow; a plain `-8px` margin leaves the strip visually separated from the card. The row-level flex introduces its own effective gap equal to the overlap.
- Browser verification showed the card needs a 16px overlap on top of the host 8px stack gap to cover the strip's lower edge cleanly.

Why adjustment is required:

- The acceptance criterion is no visible strip/card gap, not merely a numeric margin match.
- Keeping `-8px` would leave a visible 8px band in the rendered input group.

Additional scope:

- None. Only the hero-only `margin` value in `src/style.css` and its generated-CSS assertion in `scripts/test-theme.mjs` changed.
- Final value: `margin: 0 auto -24px`, with the generated assertion updated to `-24px`.

Verification:

- Playwright fixture confirmed the card overlays the strip's bottom edge, strip width delta is 32px, strip height is 40px, card height is 105px, and active card height remains 98px.
- `npm test`: 306 tests, 277 passed, 29 environment skips, 0 failed.

---

## Execution Log

### Step 1 Completed

Modified:

- `scripts/test-client.mjs`
- `src/chrome.js`
- `lib/client.js`

Changes:

- Added `composerContextEntries` with root/current-project derivation and fallbacks.
- Added the bundle-loaded test helper plus six helper assertions.
- Rebuilt the generated bundle.

Verification:

- RED: `composerContextEntries is not defined`.
- After implementation: `node --test scripts/test-client.mjs` passed (24 passed, 2 environment skips).

### Step 2 Completed

Modified:

- `src/chrome.js`
- `lib/client.js`

Changes:

- Rendered the context strip inside `conversation.hero.workspace`.
- Reused the host workspace list, `onPick`, `onClose`, and the plugin `Popover`/`Option` primitives.
- Marked the host row/chip for scoped styling and hid the duplicate host chip through CSS.
- Mapped the host `open` prop into the plugin menu state.

Verification:

- `npm run build` succeeded.
- `node --test scripts/test-client.mjs` passed (24 passed, 2 environment skips).

### Step 3 Completed

Modified:

- `src/style.css`
- `lib/client.js`

Changes:

- Added hero-only strip/card geometry and placeholder presentation.
- Scoped AgentPreset, host chip, and hero options hiding to hero.
- Final spacing adjustment: `margin: 0 auto -24px`; host stack gap is 8px and the negative margin includes the 16px intended overlap.

Verification:

- `node --test scripts/test-theme.mjs` passed.
- Static CSS audit confirmed a single `min-height: 100px` occurrence in the hero rule and preservation of the active card rule.
- Playwright geometry fixture on built CSS: strip width delta 32px, centers equal, strip height 40px, card height 105px, row-level flex confirms the card overlays the strip edge, AgentPreset/options/host chip hidden, placeholder pseudo content is `随心输入`.
- Active card height remained 98px in the fixture.

### Step 4 Completed

Modified:

- `src/client.js`
- `scripts/test-client.mjs`
- `lib/client.js`

Changes:

- Changed `danger-full-access` title to `完全访问`.
- Added assertions for both recognized host names and custom host-name preservation.

Verification:

- RED: expected `完全访问`, actual `完全权限`.
- After implementation: `node --test scripts/test-client.mjs` passed (25 passed, 2 environment skips).

### Step 5 Completed

Modified:

- `scripts/test-theme.mjs`
- `lib/client.js`
- `docs/plans/2026-12-08-new-chat-composer-group-implementation-plan.md`

Changes:

- Added generated CSS assertions for the hero strip, card, hiding rules, and placeholder.
- Rebased onto the 0.5.0 mainline, regenerated the bundle, and ran targeted plus full verification.
- Updated the actual changed-file record and execution log.

Verification:

- `npm run build`: passed on the 0.5.0 source.
- `node --check lib/client.js`: passed.
- `node --test scripts/test-client.mjs scripts/test-theme.mjs`: 38 passed, 2 environment skips, 0 failed.
- `npm test`: 306 tests, 277 passed, 29 environment skips, 0 failed.
- Lint: N/A, no lint script in `package.json`.
- Typecheck: N/A, no typecheck script in `package.json`.
