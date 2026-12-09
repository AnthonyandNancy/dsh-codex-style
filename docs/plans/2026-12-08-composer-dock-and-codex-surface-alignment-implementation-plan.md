# Composer Dock and Codex Surface Alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the plugin's session hover actions, new-chat composer, plugin-owned icons, and the host-owned Todo / Goal / Queue dock family into the measured Codex desktop visual language without taking over host state or actions.

**Architecture:** This is a presentation-only change in the existing DSH client plugin, plus one narrow test-only asset validator. Host-owned ownership boundaries stay exactly as they are: `ctx.workspaces` owns session pin/archive membership, `conversation.hero.*` owns workspace and agent-preset selection, `conversation.input.dock` owns Todo/Goal/Queue data and mutations, and `[data-composer-card]` owns the editor, attachments, model, permission, and send/stop actions. The plugin changes scoped CSS, adds verified ChatGPT-sprite SVGs only for icons the plugin renders, and regenerates `lib/client.js`.

**Tech Stack:** CommonJS client source loaded by a Cordis bundle factory (`src/client.js`, `src/chrome.js`), plain CSS (`assets/tokens.css`, `assets/chrome.css`, `src/style.css`), JSON SVG assets (`assets/icons.json`), Node test runner (`node --test`), `node:vm` bundle fixtures, and `scripts/build.mjs`.

## Global Constraints

- Execute in the current repository working tree on branch `codex/codex-design-five-fixes`; do **not** create a Git worktree.
- Baseline is commit `5b55a83 fix: apply five Codex design fixes` on `codex/codex-design-five-fixes`; the working tree is clean apart from this plan and the older untracked five-fixes plan. Treat `5b55a83` as the starting point and do not revert it.
- Do not modify DSH host source, `src/host.mjs`, `cordis.patch.yml`, lockfiles, locale files, `src/header.*`, `src/body.*`, `src/navigation.*`, `src/skills.*`, `src/image-annotations*`, or `src/sidebar-pins.js`.
- `package.json` may change in exactly one place: the `test` script list gains `scripts/test-icon-assets.mjs`. Do not change version, dependencies, `publishConfig`, `files`, or `dsh` metadata.
- Do not add dependencies, RPCs, persistence keys, host services, a second state store, or a runtime network/SVG loader.
- Do not change host Todo expansion, Goal editing/pause/resume/clear, Queue edit/remove/steer, workspace selection, draft migration, attachments, model selection, permission selection, or send/stop behavior.
- Do not add a Todo hover-tooltip preview; the host has no such state and duplicating it would create a second source of truth.
- Source icons are copied verbatim from the ChatGPT sprite. Do not redraw, reinterpret, or convert their `viewBox`.
- `lib/client.js` is generated. Edit `src/*` and `assets/*`, then run `npm run build`; never hand-edit `lib/client.js`.
- Preserve existing code style: `h()` React factories, Chinese behavior comments for non-obvious CSS/JS boundaries, plugin-owned `dsc-*` class names, and public host `data-slot` / `data-testid` / `data-*` anchors.
- Preserve LF line endings in `src/client.js`, `src/chrome.js`, `src/style.css`, `scripts/test-client.mjs`, `scripts/test-theme.mjs`, and `scripts/test-sidebar-recents.mjs`.
- Do not commit, tag, publish, or push during implementation. The final state is a verified working tree.
- No lint or typecheck script exists in this repository. Do not invent one; record the absence in the final report.

### Baseline evidence

Host: installed DSH `0.2.2-rc.5`, read from `D:\Program Files\DeepSeekHarness\resources\app.asar`.

Codex evidence:

- `codex-design.beacon.host/design.md`
- `codex-design.beacon.host/codex-design.css`
- `ChatGPT.app 26.707` extracted bundle: `webview/assets/composer-Cum0_9a0.js`, `webview/assets/generated-image-preview-BqIUqGfw.js`, `webview/assets/local-conversation-turn-D1QS8RN4.js`, `webview/assets/app-9A52pEPw.css`

Measured Codex facts this plan depends on:

| Fact | Value |
|---|---|
| Sidebar row | 30–36px, 16px row icon, 8px gap |
| Trailing row actions | 24px buttons, 16px glyph, 16px right inset, hover-revealed |
| Sidebar row hover | Does not tint the row; only reveals pin/archive |
| Selected sidebar row | Full pill radius |
| Composer at rest | 96px, 44px input minimum, 12px input padding, footer 8px from bottom |
| Composer placeholder | 14px / 20px, 50% opacity |
| Attached project strip | 40px, 12px top radius |
| Dark composer elevation | `inset 0 0 1px #fff3`, no outer shadow |
| Light composer elevation | `0 0 0 1px #0000000a, 0 2px 8px #0000000a, 0 4px 80px 8px #00000006` |
| Todo collapsed | Fit-content summary pill; 12–16px status glyphs; expanded rows show status + index + task; completed rows struck through |
| Goal strip | Compact composer attachment bar; 12–14px action glyphs; 28px hit areas; objective truncates; edit state grows |
| Dock action glyph | 12–14px inside 28px hit area |
| Menu item | 24px, 16px container radius, 6px gutter |
| Tooltip | 12.5px radius, `#343434` dark, 6px × 10px padding, 4px offset, 500ms |

---

# Implementation Plan

## 1. Goal

### Modification goal

1. **Session hover actions:** Keep the ChatGPT-sprite 16px pin/archive glyphs in 24×24 buttons with a 16px trailing inset, remove the whole-row hover tint, increase the action gap to 4px, reserve enough title width, use full pill radius for the selected row, and align the row tooltip geometry.
2. **Hero composer:** Make the gray project strip touch the input card (`-8px`, because the installed host uses an 8px hero stack gap), align its width axis to the card, and bring the card internals to the Codex 96px recipe: 44px input, 12px input/placeholder inset, 14/20 placeholder, 8px footer bottom, 28px controls, and Codex light/dark elevation.
3. **Plugin icon surface:** Replace only the plugin-rendered imitation glyphs that the affected surfaces actually consume with verified ChatGPT-sprite SVGs, and give the new-chat, gear, and composer-context icons one explicit size per surface.
4. **Global icon resource audit (scope-qualified):** Inventory every icon provider in the plugin and record source, size, paint mode, theme behavior, consumers, and scope status. Change only the plugin-owned chrome icons above; record annotation, permission illustration, skill cube, brand raster, body masks, navigation, and desktop-update glyphs as intentional separate systems.
5. **Todo dock:** Turn the host card into the Codex summary-pill / compact-task-list family without changing the host's collapse state, list DOM, status data, or keyboard behavior.
6. **Goal dock:** Turn the host bar into a compact composer attachment strip with small action glyphs, stable truncation, correct non-edit height, and an edit state that grows naturally.
7. **Queue dock:** Align only the outer surface, radius, stroke, title typography, and action glyph density so Todo, Goal, and Queue read as one composer family. Do not restructure queue rows.

### Not included

- No new feature, page, panel, RPC, scheduler, goal system, task store, queue behavior, or persistence.
- No changes to pin/archive, Todo, Goal, Queue, workspace, model, permission, attachment, submit, or stop semantics.
- No Todo hover-tooltip reproduction.
- No redesign of the rail, sidebar structure, header, transcript, skills page, image annotation, permission illustration, or settings.
- No unification of unrelated icon systems (annotation 24-unit strokes, permission illustrations, skill cube, brand PNG, body masks, navigation glyphs, desktop-update glyphs). They are inventoried and recorded, not modified.
- No new CSS framework, icon kit, sprite loader, or external asset fetch.
- No version bump, release packaging, commit, tag, push, or publish. The only docs edits are the focused changelog bullet and the one inaccurate README sentence in Step 12.

### Success criteria

- Hovered/focused session rows show two 24×24 actions with 16×16 source glyphs, 4px gap, 16px right inset, no whole-row tint, and no title overlap.
- Pin/archive still toggle the same host state, preserve `aria-pressed`, labels, tooltips, keyboard focus, and archive notice behavior.
- Hero project strip is 40px, top radius 12px, and its bottom edge meets the composer card with no seam; strip and card share one center line and the agreed width relationship.
- An empty single-line hero composer measures 96px (±1px) with 44px input, 12px placeholder inset, 14/20 placeholder, and 8px footer bottom.
- Hero dark card uses an inset highlight with no outer glow; hero light card uses the recorded Codex elevation recipe. Active composer visuals remain unchanged except where the plan explicitly scopes them.
- Todo collapsed state reads as a compact summary pill; expanded state reads as a compact status/index/task list; host collapse button, list, status dots, and scroll behavior still work.
- Goal non-edit state is 32–36px with 12–14px action glyphs inside 28px hit areas, objective truncation, correct light/dark surface, and an edit state that grows beyond the normal height.
- Queue keeps its host rows and actions while sharing the dock stroke/surface/typography family.
- All three docks can coexist without overlap at 1280px and 768px; at 390px no horizontal page overflow appears.
- `npm run build`, `node --check lib/client.js`, focused tests, and full `npm test` pass.
- `git diff --check` passes. No lint/typecheck command is claimed.

---

## 2. Current Understanding

### 2.1 Session hover actions

```text
makeWorkspaceTree(ctx, completionStore, archiveNotice)        src/client.js
  -> ctx.sessions.list / ctx.workspaces.list / ctx.uiSession.sessionStatus
  -> row(s)
     -> .dsc-thread
        -> button.dsc-thread-main
        -> .dsc-thread-actions
           -> ThreadAction -> button.dsc-thread-action
              -> PinMark -> PrototypeIcon(sitePin | sitePinFill)
              -> PrototypeIcon(siteArchive)
              -> RowTooltip (portal)
  -> togglePin(s) / toggleArchive(s)                           host actions unchanged
```

Current observable facts:

| Item | Current |
|---|---|
| Action group | `right: 16px; gap: 2px` |
| Action button | 24×24, radius 8px |
| Action SVG | 16×16 |
| Title reserve | 62px |
| Row hover | 5% white (dark) / 5% black (light) whole-row tint |
| Selected row | radius 12px |
| Hidden actions | `opacity:0; pointer-events:none`; still tabbable |
| Tooltip | 13px radius, `#2d2d2d`, 5px 11px, 350ms |
| Archived row | whole row, actions included, at 0.55 opacity |

The 62px reserve is smaller than the 16 + 24 + 2 + 24 = 66px occupied by the actions, so a long title can paint under the buttons.

### 2.2 Hero composer

```text
[data-conversation-content][data-content-phase="hero"]
  > [data-conversation-scroll]
    > [data-composer-seat][data-conversation-region="composer"]
      > [data-slot="conversation.composer"]
        > .composerStack.composerHero                 host gap 8px
          > HeroShell
          > [data-dsc-hero-workspace-row]             plugin-marked
             > host WorkspaceChip                     CSS-hidden
             > [data-slot="conversation.hero.workspace"]
                > .dsc-composer-context               plugin-owned
             > [data-slot="conversation.hero.agentPreset"]
             > host heroOptions
          > [data-slot="conversation.input.dock"]
          > [data-slot="conversation.composer.bar"]
             > [data-composer-card]
                > [data-input-scroll] + row
                > [data-composer-dock]
```

Current plugin values and measured mismatches:

| Item | Current | Required |
|---|---:|---:|
| Hero stack gap | host 8px | 8px |
| Strip bottom margin | −6px | −8px |
| Strip width | `card − 32px` | `card − 24px` |
| Card min height | 100px | 96px |
| Card natural empty height | ≈104px | 96px |
| Card horizontal padding | 16px | 0 |
| Input min height | 42px | 44px |
| Input/placeholder left inset | 28px effective | 12px |
| Placeholder line height | 22px | 20px |
| Footer bottom | 12px | 8px |
| Empty `[data-composer-dock]` | plugin forces 20px | hidden |
| Dark card elevation | outer soft shadow | inset 1px highlight |
| Light card elevation | old composer shadow | Codex recipe |

### 2.3 Icon resources

Three relevant providers remain:

- Local `Icon` in `src/client.js`: 16-unit stroke paths, `currentColor`.
- `PrototypeIcon` in `src/chrome.js`: reads `PROTOTYPE_ICONS` from `assets/icons.json`, renders full SVG strings through `dangerouslySetInnerHTML`, `aria-hidden`.
- Host primitives: symbol/use stroke-first SVGs, not owned by the plugin.

Verified ChatGPT-sprite keys already present in the working tree:

```text
siteHome, siteHomeFill, siteTasks, siteTasksFill, sitePlugins, siteMore,
siteFolder, sitePin, sitePinFill, siteArchive, siteSort, siteChevronRight
```

Each was path-compared against the sprite; `viewBox`, `fill-rule`, and `clip-rule` match. The remaining imitation glyphs in scope are:

- sidebar new chat: `newChat` (16px, currently raised to 20px only in collapsed mode)
- composer context: local `monitor`, `folder`, `more` at 15px
- gear: `settings` with intrinsic 18px, no explicit CSS size
- composer context can use `siteFolder`, `siteMore`, and a verified desktop glyph

### 2.4 Todo / Goal / Queue dock

Host order and anchors:

| Order | Component | Stable anchors |
|---:|---|---|
| 0 | TodoPanel | `section[data-testid="todo-panel"]`, `aria-expanded` header, `ul > li[data-status]`, status `role="img"` |
| 10 | GoalBar | `[data-goal-bar]`, inner bar with `title`, action buttons with `aria-label` |
| 20 | QueueDock | `[data-queue-dock]`, `.panel`, `aria-expanded` header, row actions |

The plugin currently sets only:

```css
[data-slot="conversation.input.dock"] [data-testid="todo-panel"] {
  border: 1px solid var(--cx-border-l1);
  border-radius: var(--cx-radius-xl);
  background: var(--cx-summary);
  box-shadow: none;
}
[data-goal-bar] > div {
  border: 1px solid var(--cx-border-l1);
  border-radius: 22px;
  background: var(--cx-elevated);
  box-shadow: var(--cx-shadow-md);
}
```

Host defaults that remain in force:

- Todo: 704px-wide full card, `body { gap:8px; padding:6px 12px }`, 36px header, 13/24 title, 13/20 progress, 16px status glyph, 180px list cap.
- Goal: 704px-wide bar, 36px high, `gap:10px`, `padding:4px 5px 4px 12px`, 13/24 label, 13/20 objective, 28px buttons with 14px icons, 8px action gap.
- Queue: host panel with 36px header, 13px title, 28px action buttons, internal ul.

None of the host data, mutations, or state hooks are plugin-owned.

### 2.5 Confirmed impact scope

Directly affected:

- `assets/tokens.css`
- `assets/icons.json`
- `src/chrome.js` (only composer-context/new-chat icon names if switched)
- `src/client.js` (only local icon paths if switched)
- `src/style.css`
- `scripts/test-theme.mjs`
- `scripts/test-client.mjs` (asset/presenter assertions only)
- `scripts/test-icon-assets.mjs` (new validator)
- `package.json` test script entry
- `lib/client.js` (generated only)

Reviewed and confirmed out of scope:

- `src/sidebar-pins.js` (rail navigation pins, not session pins)
- `src/navigation.js` / `src/navigation.css`
- `src/header.js` / `src/header.css`
- `src/body.js` / `src/body.css`
- `src/skills.js` / `src/skills.css`
- `src/image-annotations*`
- `src/update.js`
- host `app.asar`
- locale files
- dependency manifests and lockfiles

---

## 3. Implementation Steps

### Step 1

#### Target

- File: `docs/plans/2026-12-08-composer-dock-and-codex-surface-alignment-implementation-plan.md`
- Module: execution document

#### Current Behavior

The work exists as an investigation summary and a separate untracked five-fixes plan whose numbers are partly superseded: it uses a 6px hero gap, targets Todo/Goal cards that no longer match the latest Codex bundle, and does not cover the Queue family. Its source changes are now committed as `5b55a83`; this plan supersedes its design targets, not its code.

#### Change

Save this document as the single execution plan for this turn. Keep the older plan untouched.

#### Reason

Execution needs one authoritative, code-grounded plan with exact files, scoped behavior, verification commands, and an adjustment protocol.

#### Risk

Two plans could be followed by mistake. Mitigation: this file names itself as the execution plan and lists the superseded assumptions explicitly.

#### Verification

- File exists.
- Contains all five user-required sections plus Global Constraints.
- `git status --short` shows the plan as the only new file from this phase.

---

### Step 2

#### Target

- File: `assets/tokens.css`
- Module: shared theme tokens

#### Current Behavior

Todo, Goal, and Queue resolve surfaces from different sources:

- Todo: `--cx-summary`
- Goal: `--cx-elevated`
- Queue: host `--dsw-specific-menu`

Dock radius and icon sizes are hard-coded at call sites or inherited from host values.

#### Change

Add exactly these tokens under the existing dark token block, and mirror them under the light block:

```css
/* ---- composer dock 组件族 ---- */
--cx-dock-surface: #262626;
--cx-dock-surface-raised: #2f2f2f;
--cx-dock-stroke: rgba(255, 255, 255, 0.09);
--cx-dock-radius: 12px;
--cx-dock-pill-radius: 9999px;
--cx-dock-row-h: 32px;
--cx-dock-action-size: 28px;
--cx-dock-glyph-size: 14px;
--cx-dock-elevation: inset 0 0 1px #ffffff1a;
```

Light block:

```css
--cx-dock-surface: #fafafa;
--cx-dock-surface-raised: #ffffff;
--cx-dock-stroke: rgba(0, 0, 0, 0.09);
--cx-dock-radius: 12px;
--cx-dock-pill-radius: 9999px;
--cx-dock-row-h: 32px;
--cx-dock-action-size: 28px;
--cx-dock-glyph-size: 14px;
--cx-dock-elevation: 0 0 0 1px rgba(0, 0, 0, 0.04), 0 2px 8px rgba(0, 0, 0, 0.04);
```

Do not redefine any host `--dsw-*` token here.

#### Reason

The dock family needs one surface and density vocabulary; local hard-coding would drift between Todo, Goal, and Queue.

#### Risk

Adding tokens is low risk; using them in the wrong scope is the real risk. All consumers must be scoped under `[data-slot="conversation.input.dock"]` or the specific dock anchors.

#### Verification

```bash
grep -n -- '--cx-dock-' assets/tokens.css
node --test scripts/test-theme.mjs
```

Expected: every new token appears twice (dark + light), and the existing theme tests still pass.

---

### Step 3

#### Target

- Files: `src/style.css`, `src/client.js`
- Modules: session row hover actions; `RowTooltip`
- Selectors/functions: `.dsc-thread`, `.dsc-thread-main`, `.dsc-thread-actions`, `.dsc-thread-action`, `.dsc-thread.is-active`, `.dsc-row-tooltip`, `.dsc-thread.is-archived`, light-theme equivalents; `RowTooltip` in `src/client.js`

#### Current Behavior

- Actions sit at `right:16px`, gap 2px, 24×24 with 16px glyphs.
- `.dsc-thread-main` reserves only 62px.
- Whole row gets a 5% hover tint in both themes.
- Selected row radius is 12px.
- Hidden actions are still focusable.
- Tooltip is 13px / `#2d2d2d` / 5×11 / 350ms.
- Archived opacity dims actions too.

#### Change

Replace the relevant declarations with:

```css
.dsc-thread, .dsc-project {
  display: flex; align-items: center; height: 30px;
  border-radius: var(--cx-radius-full); position: relative;
}
.dsc-project:hover { background: #ffffff0d; }
.dsc-thread.is-active {
  background: var(--cx-sidebar-selected);
  border-radius: var(--cx-radius-full);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.08);
}
.dsc-ui .dsc-thread-main { padding-right: 68px; }
.dsc-thread-actions {
  position: absolute; top: 0; right: 16px; height: 100%;
  display: flex; align-items: center; gap: 4px;
  opacity: 0; visibility: hidden; pointer-events: none;
  transition: opacity 150ms ease, visibility 0s 150ms;
}
.dsc-thread:hover .dsc-thread-actions,
.dsc-thread:has(:focus-visible) .dsc-thread-actions {
  opacity: 1; visibility: visible; pointer-events: auto;
  transition: opacity 150ms ease, visibility 0s;
}
.dsc-ui .dsc-thread-action {
  display: grid; place-items: center; flex: none;
  width: 24px; height: 24px; padding: 0;
  border-radius: var(--cx-radius-md);
  color: var(--cx-sidebar-muted); line-height: 1;
  transition: color 120ms ease, background-color 120ms ease;
}
.dsc-thread-action svg { width: 16px; height: 16px; }
.dsc-row-tooltip {
  position: fixed; z-index: 10001; pointer-events: none;
  padding: 6px 10px; border: 1px solid #ffffff0a;
  border-radius: 12.5px; color: #f2f2f2; background: #343434;
  font-size: 13px; font-weight: 500; line-height: 18px;
  white-space: nowrap; box-shadow: 0 1px 2px #0000001f;
  opacity: 0; visibility: hidden; transform: translateY(4px);
  transition: opacity 80ms ease, transform 80ms ease, visibility 0s 80ms;
}
.dsc-row-tooltip[data-open=true] {
  opacity: 1; visibility: visible; transform: translateY(0);
  transition: opacity 120ms ease 500ms, transform 120ms ease 500ms, visibility 0s 500ms;
}
.dsc-thread.is-archived .dsc-thread-main { opacity: .55; }
```

Remove the dark rule `.dsc-thread:hover:not(.is-active) { background: #ffffff0d; }` and remove `.dsc-thread:hover` from the light-theme `:is(...)` background rule at the existing light block. Keep `.dsc-project:hover`, `.dsc-new-chat:hover`, and `.dsc-project-more` in that light rule.

In `RowTooltip` (`src/client.js:456-468`), replace both `7` offsets with a named `4`:

```js
const offset = 4;
setPosition({
  left: Math.max(8, Math.min(box.left + (box.width - tip.width) / 2, window.innerWidth - tip.width - 8)),
  top: box.top - tip.height - offset >= 8 ? box.top - tip.height - offset : box.bottom + offset,
});
```

#### Reason

Matches the measured Codex sidebar: no hover fill, trailing actions only, 24px buttons / 16px glyphs / 16px inset, selected pill, and a 12.5px 500ms tooltip. The 68px reserve covers `16 + 24 + 4 + 24 = 68` exactly.

#### Risk

- Removing the hover tint changes the affordance. The revealed buttons and existing click target remain; the project row keeps its fill.
- `visibility:hidden` removes hidden buttons from tab order; when the row receives focus the group becomes visible before the inner buttons are reached.
- Archived rows are dimmed, but their actions stay readable.

#### Verification

```bash
node --test scripts/test-theme.mjs
node --test scripts/test-sidebar-recents.mjs
```

Manual/browser checks:

- Long title does not enter the action area.
- Keyboard Tab reveals the group and then reaches each action.
- Pin/archive labels and `aria-pressed` unchanged.
- Light and dark both show no row tint.

---

### Step 4

#### Target

- File: `src/chrome.js`
- Module: `PrototypeIcon` consumers and composer context
- Functions: `makeHeroWorkspace` (context icons), sidebar new-chat rendering, gear rendering

#### Current Behavior

- Composer context uses `h(Icon, { name: 'monitor' | 'folder' | 'more' })` at 15px.
- Normal sidebar new chat uses `newChat` (intrinsic 16px); collapsed new chat is forced to 20px by `.dsc-icon-button > svg`.
- Gear uses `settings` with intrinsic 18px and no CSS size.

#### Change

- In `makeHeroWorkspace`, switch the three context icons to `h(PrototypeIcon, { name, className: 'dsc-site-icon' })`:
  - computer/root entry → `siteDesktop`
  - project entry → `siteFolder`
  - overflow menu → `siteMore`
- Keep the same `prop` structure, labels, `onPick`, and menu behavior.
- In the sidebar new-chat buttons, use `h(PrototypeIcon, { name: 'siteNewChat', className: 'dsc-site-icon' })` for both expanded and collapsed new chat.
- Keep the gear's `settings` glyph; sizing is fixed in CSS in Step 8.
- Do not touch any other `PrototypeIcon` or `Icon` call site.

#### Reason

Removes the imitation monitor/folder/more glyphs from the composer context and makes the same new-chat action use the same artwork in both sidebar modes, without widening icon scope to unrelated surfaces.

#### Risk

- `PrototypeIcon` renders full SVG through `dangerouslySetInnerHTML`; any malformed asset is a security boundary. The asset validator in Step 5 rejects scripts, event handlers, external references, and `url()`.
- Context button width changes slightly at 16px. `.dsc-composer-context > button > span` already truncates.

#### Verification

```bash
grep -n "siteDesktop\|siteNewChat\|siteFolder\|siteMore" src/chrome.js
node --test scripts/test-client.mjs
node --test scripts/test-theme.mjs
```

Expected: the three context slots and both new-chat modes reference only sprite-backed keys; no `monitor` remains in `makeHeroWorkspace`.

---

### Step 5

#### Target

- Files: `assets/icons.json`, `scripts/test-icon-assets.mjs` (new), `package.json` (`test` script list)
- Module: icon asset manifest and resource validation

#### Current Behavior

- The manifest has 18 keys: 6 legacy + 12 `site*`.
- `sitePin`, `sitePinFill`, `siteArchive`, `siteSort`, `siteChevronRight`, `siteFolder`, `siteMore` are verified source copies.
- `siteDesktop`, `siteNewChat` do not exist.
- No test validates duplicate JSON keys, allowed elements/attributes, root fill, viewBox, or consumer names.
- `Icon` silently falls back to `paths.chat` for unknown names.

#### Change

Add exactly two entries, copied verbatim from the ChatGPT sprite:

```text
siteDesktop  -> codex-icon-desktop-light-16
siteNewChat  -> codex-icon-square-and-pencil-light-16
```

Both entries must:

- use the source `viewBox` (`0 0 16 16` for both)
- use `fill="currentColor"`
- set `width="16" height="16"`
- include `aria-hidden="true"`
- contain no `class` attribute
- preserve source `fill-rule` / `clip-rule`

Record the repository-wide inventory in this plan and in the final report:

| Provider | Source | Size | Paint | Theme | In scope |
|---|---|---|---|---|---|
| local `Icon` | `src/client.js` paths | caller (16 default) | stroke 1.4 `currentColor` | token | consumers only |
| `PrototypeIcon` | `assets/icons.json` | asset attrs + CSS | source fill / legacy classes | `currentColor` | yes |
| host primitives | host symbol/use | host-defined | stroke `currentColor` | host | no |
| annotation icons | `src/image-annotations.js` | 20px, 24 viewBox | stroke 1.7 | `currentColor` | no |
| permission illustration | `src/client.js` | 16/18/24 | fixed semantic colors | fixed | no |
| skill cube | `src/skills.js` | 40px | fixed amber/violet | fixed | no |
| brand mark | `assets/dsh-mark.png` | 19/25px | raster | filter | no |
| body masks | `src/body.css` | 16px mask | black mask | mask | no |
| navigation | `src/navigation.js` | 16px | stroke 1.4 | `currentColor` | no |
| desktop update | `src/update.js` | 16px | stroke/fill | `currentColor` | no |

Add `scripts/test-icon-assets.mjs` with these tests:

1. `assets/icons.json` parses and contains no duplicate raw property names (regex the raw text).
2. Every key starts with `<svg`, carries a viewBox, and carries either a root standard paint mode or the legacy rail class.
3. Every `site*` key except `siteChevronRight` uses a 16 or 20 viewBox; `siteChevronRight` uses 12; assert exact expected viewBox per key.
4. Every `site*` has `fill="currentColor"` and no `stroke` attribute at root.
5. No asset contains `<script`, `<foreignObject`, `on[a-z]+=`, `href=`, `<image`, or `url(`.
6. Every literal `PrototypeIcon` name in `src/chrome.js` and `src/client.js` resolves to a manifest key.
7. Every literal local `Icon` name resolves to a key in the `paths` object.
8. `PinMark` references only `sitePin` / `sitePinFill`; the archive action references `siteArchive`.
9. `sitePlugins` / `siteMore` have no invented filled variants.

Add `scripts/test-icon-assets.mjs` to the `test` script list in `package.json` after `scripts/test-client.mjs`.

#### Reason

The resource audit must be executable, not visual only. The fallback in `Icon` and `dangerouslySetInnerHTML` in `PrototypeIcon` both need a fail-closed check.

#### Risk

- Adding `package.json` test-script wiring is the only manifest change in this plan and must not touch version, dependencies, or `publishConfig`.
- The legacy `home/tasks/plugins/more` assets lack a root fill; validator rules must not pretend they are source-canonical. Keep them valid only through their existing classes until a later, separate cleanup.

#### Verification

```bash
node -e "const i=require('./assets/icons.json'); console.log(Object.keys(i).length)"
node --test scripts/test-icon-assets.mjs
node --test scripts/test-client.mjs
```

Expected: 20 keys, validator green, existing rail/icon tests green.

---

### Step 6

#### Target

- File: `src/style.css`
- Module: hero composer strip and card
- Selectors: `[data-dsc-hero-workspace-row]:has([data-dsc-composer-context])`, hero `[data-composer-card]`, `[data-composer-input]`, `[data-composer-placeholder]`, card footer row, `[data-composer-dock]:empty`

#### Current Behavior

- Strip: 40px, 12px top radius, `width: min(calc(100% - 32px), var(--dsh-composer-card-max-width))`, `margin: 0 auto -6px`, `background: var(--cx-summary)`.
- Card: 100px minimum, `padding: 8px 16px 6px`, radius 22px, old composer shadow.
- Input: 42px minimum, left inset effectively 28px.
- Placeholder: 14/22, left 12px relative to a padded card.
- `[data-composer-dock]` globally forced to 20px even when empty.

#### Change

Strip:

```css
width: min(calc(100% - 24px), var(--dsh-composer-card-max-width));
height: 40px; min-height: 40px;
margin: 0 auto -8px;
padding: 0 12px;
background: var(--cx-dock-surface);
border-radius: 12px 12px 0 0;
box-shadow: inset 0 0 0 0.5px var(--cx-dock-stroke);
```

Hero card and internals:

```css
[data-content-phase="hero"] [data-slot="conversation.composer.bar"] [data-composer-card] {
  box-sizing: border-box;
  min-height: 96px;
  padding: 8px 0 0;
  gap: 6px;
  border-radius: 22px;
  background: var(--cx-composer-fill);
  box-shadow: var(--cx-dock-elevation);
}
[data-content-phase="hero"] [data-slot="conversation.composer.bar"] [data-composer-input] {
  min-height: 44px;
  padding-left: 12px;
}
[data-content-phase="hero"] [data-slot="conversation.composer.bar"] [data-composer-placeholder] {
  left: 12px;
  font-size: 14px;
  line-height: 20px;
  opacity: .5;
}
[data-content-phase="hero"] [data-slot="conversation.composer.bar"] [data-composer-card] > [data-input-scroll] ~ div:not([data-composer-overlay]) {
  padding: 2px 8px 8px;
}
[data-content-phase="hero"] [data-slot="conversation.composer.bar"] [data-composer-dock]:empty {
  display: none;
  min-height: 0;
  padding: 0;
}
```

Dark hero elevation:

```css
body[data-dsh-codex-style]:not([data-dsc-color-scheme="light"])
  [data-content-phase="hero"] [data-slot="conversation.composer.bar"] [data-composer-card] {
  background: #2a2a2a;
  box-shadow: inset 0 0 1px #fff3;
}
```

Light hero elevation:

```css
body[data-dsh-codex-style][data-dsc-color-scheme="light"]
  [data-content-phase="hero"] [data-slot="conversation.composer.bar"] [data-composer-card] {
  background: #fff;
  box-shadow: 0 0 0 1px #0000000a, 0 2px 8px #0000000a, 0 4px 80px 8px #00000006;
}
```

Hero send/stop:

```css
[data-content-phase="hero"] [data-slot="conversation.composer.bar"] [data-composer-card]
  button:is([aria-label="发送消息"], [aria-label="Send message"], [data-sending]) {
  transform: none;
}
```

Keep the existing placeholder localization guard and the existing explicit `content: "随心输入"` rule; only update its font-size/line-height/opacity in the same selector.

Do not remove the base rules that affect the active composer unless they are explicitly overridden inside the hero scope.

#### Reason

The installed host's hero stack gap is 8px, so `-8px` is the only seam-free value. The card's real height with the host's 12px inter-row gap is ~104px under the current padding; the 8px top pad + 44px input + 6px gap + 38px footer row gives 96px. Horizontal card padding was double-insetting the host's own 12/8px inner insets.

#### Risk

- The footer selector uses `~ div:not([data-composer-overlay])` rather than `+ div`, because the host card renders the overlay anchor, `display:contents` slot wrappers, and the draft scrollport before the toolbar row. Assert the computed footer padding in a browser, not only the regex.
- The read-only DOM check confirms `DraftEditor` renders `div[data-input-scroll]` as a direct card child, with the toolbar row as its next sibling in rc.5. If a future host inserts another direct div between them, the `~` selector would hit the wrong node; the browser assertion is the guard.
- Multi-line drafts, attachments, Todo/Goal/Queue, and model/permission rows can grow the card; only the empty resting height is required to be 96px.
- Hero-only scoping must not alter the active conversation composer.

#### Verification

```bash
node --test scripts/test-theme.mjs
```

Browser assertions at 1280×900:

```js
row.height === 40
card.height === 96 (±1)
Math.abs(card.y - (row.y + row.height)) <= 1
Math.abs(card.centerX - row.centerX) <= 1
card.paddingLeft === '0px'
input.minHeight === '44px'
input.paddingLeft === '12px'
placeholder font === '14px'
placeholder lineHeight === '20px'
placeholder opacity === '0.5'
emptyDock.height === 0
```

---

### Step 7

#### Target

- File: `src/style.css`
- Module: Todo dock
- Anchors: `[data-testid="todo-panel"]`, its direct body, header, lead/title/progress/chevron spans, `ul`, `li[data-status]`, status glyph span, content span

#### Current Behavior

- Root is a full-width card with a 1px border, 12px radius, `--cx-summary`, no shadow.
- Body is 6px 12px with 8px gap.
- Header is a full-width flex row, 13/24 title, 13/20 progress.
- List rows are 13/20 with 8px gap, 16px glyph, 180px cap.
- Collapsed state still renders a full-width 36px card.

#### Change

Add a dock-scoped block:

```css
[data-slot="conversation.input.dock"] [data-testid="todo-panel"] {
  box-sizing: border-box;
  width: fit-content;
  max-width: calc(var(--dsh-composer-card-max-width) - 4 * var(--dsh-composer-dock-inset));
  min-height: 32px;
  margin: 0 auto;
  padding: 0;
  border: 0;
  border-radius: var(--cx-dock-pill-radius);
  background: var(--cx-dock-surface);
  box-shadow: inset 0 0 0 0.5px var(--cx-dock-stroke);
  backdrop-filter: none;
  overflow: hidden;
}

[data-slot="conversation.input.dock"] [data-testid="todo-panel"] > div {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 4px 6px;
}

[data-slot="conversation.input.dock"] [data-testid="todo-panel"] > div > button {
  height: 24px;
  padding: 0 6px;
  gap: 8px;
}

[data-slot="conversation.input.dock"] [data-testid="todo-panel"] > div > button > span:nth-child(2) {
  font-size: 13px;
  line-height: 20px;
  font-weight: 500;
  color: var(--cx-text);
}

[data-slot="conversation.input.dock"] [data-testid="todo-panel"] > div > button > span:nth-child(3) {
  font-size: 13px;
  line-height: 20px;
  color: var(--cx-text-3);
}

[data-slot="conversation.input.dock"] [data-testid="todo-panel"] > div > button > span:nth-child(4) {
  width: 14px;
  height: 14px;
  opacity: .55;
  transition: opacity 120ms ease;
}

[data-slot="conversation.input.dock"] [data-testid="todo-panel"]:hover > div > button > span:nth-child(4),
[data-slot="conversation.input.dock"] [data-testid="todo-panel"] > div > button:focus-visible > span:nth-child(4) {
  opacity: 1;
}

[data-slot="conversation.input.dock"] [data-testid="todo-panel"]:has(ul) {
  width: calc(var(--dsh-composer-card-max-width) - 4 * var(--dsh-composer-dock-inset));
  border-radius: var(--cx-dock-radius);
}

[data-slot="conversation.input.dock"] [data-testid="todo-panel"] ul {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 160px;
  margin: 0;
  padding: 0 6px 6px;
}

[data-slot="conversation.input.dock"] [data-testid="todo-panel"] li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--cx-text-2);
}

[data-slot="conversation.input.dock"] [data-testid="todo-panel"] li > span:first-child {
  width: 16px;
  height: 16px;
  margin-top: 2px;
}

[data-slot="conversation.input.dock"] [data-testid="todo-panel"] li > span:last-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

[data-slot="conversation.input.dock"] [data-testid="todo-panel"] li[data-status="completed"] > span:last-child {
  color: var(--cx-text-3);
  text-decoration: line-through;
  text-decoration-color: currentColor;
}

[data-slot="conversation.input.dock"] [data-testid="todo-panel"] li[data-status="in_progress"] > span:first-child {
  color: var(--cx-accent);
}
```

Notes:

- Use `:has(ul)` only to widen the expanded card; the host only renders `ul` when expanded.
- Keep the host button, list, and status components unchanged.
- Do not add a tooltip preview.
- Do not change the glyph component itself; the 16px box and status colors are presentation only.

#### Reason

The latest Codex Todo is a compact summary pill that widens into a task list; the host's DOM supports that presentation without state changes.

#### Risk

- `li span:first-child` assumes the host's current two-span item structure; assert it in the browser fixture.
- `fit-content` plus long progress text must not overflow the composer width; `max-width` is capped by the host card axis.
- The host's list is unmounted when collapsed, so `:has(ul)` is a safe expanded marker.

#### Verification

```bash
node --test scripts/test-theme.mjs
```

Browser:

- collapsed `root.width < card.width`
- collapsed `root.height === 32`
- `getComputedStyle(root).borderRadius === '9999px'`
- click header → `aria-expanded` flips and `ul` mounts
- expanded `root.width === card.width - 32`
- completed row has `line-through`
- long task does not widen the page

---

### Step 8

#### Target

- File: `src/style.css`
- Module: Goal dock, Queue dock, and shared plugin icon sizing
- Anchors: `[data-goal-bar]`, its inner bar, its direct action container and buttons; `[data-queue-dock]`, its panel, header, action buttons; `.dsc-composer-context svg`, `.dsc-gear-button svg`, `.dsc-new-chat svg`, collapsed new-chat svg

#### Current Behavior

- Goal bar is 36px, 22px radius, elevated surface + outer shadow, 10px gaps, 14px action SVGs.
- Queue uses the host menu surface and hashed host internals.
- New-chat normal/collapsed sizes differ.
- Gear has no explicit size rule.
- Composer context has no explicit SVG size rule.

#### Change

Goal:

```css
[data-slot="conversation.input.dock"] [data-goal-bar],
[data-slot="conversation.input.dock"] [data-queue-dock] {
  --dsw-specific-menu: var(--cx-dock-surface);
  --dsw-menu-backdrop-filter: none;
}

[data-slot="conversation.input.dock"] [data-goal-bar] > div {
  box-sizing: border-box;
  min-height: 32px;
  height: 32px;
  padding: 2px 6px 2px 10px;
  gap: 8px;
  border: 0;
  border-radius: var(--cx-dock-radius);
  background: var(--cx-dock-surface);
  box-shadow: inset 0 0 0 0.5px var(--cx-dock-stroke);
  backdrop-filter: none;
}

[data-slot="conversation.input.dock"] [data-goal-bar] > div > span:nth-of-type(2) {
  font-size: 13px;
  line-height: 20px;
  font-weight: 500;
}

[data-slot="conversation.input.dock"] [data-goal-bar] > div > span:nth-of-type(3) {
  font-size: 13px;
  line-height: 20px;
  color: var(--cx-text-2);
}

[data-slot="conversation.input.dock"] [data-goal-bar] > div > div:last-child {
  gap: 4px;
}

[data-slot="conversation.input.dock"] [data-goal-bar] button {
  width: var(--cx-dock-action-size);
  height: var(--cx-dock-action-size);
  border-radius: var(--cx-dock-pill-radius);
}

[data-slot="conversation.input.dock"] [data-goal-bar] button svg {
  width: var(--cx-dock-glyph-size);
  height: var(--cx-dock-glyph-size);
}

[data-slot="conversation.input.dock"] [data-goal-bar] > div:has(> textarea) {
  height: auto;
  min-height: 36px;
  align-items: flex-end;
}
```

Queue:

```css
[data-slot="conversation.input.dock"] [data-queue-dock] > div {
  border-radius: var(--cx-dock-radius) var(--cx-dock-radius) 0 0;
  background: var(--cx-dock-surface);
  box-shadow: inset 0 0 0 0.5px var(--cx-dock-stroke);
  backdrop-filter: none;
}

[data-slot="conversation.input.dock"] [data-queue-dock] button[aria-expanded] {
  height: 32px;
  padding: 4px 10px;
  font-size: 13px;
  line-height: 20px;
}

[data-slot="conversation.input.dock"] [data-queue-dock] li button {
  width: var(--cx-dock-action-size);
  height: var(--cx-dock-action-size);
}

[data-slot="conversation.input.dock"] [data-queue-dock] li button svg {
  width: var(--cx-dock-glyph-size);
  height: var(--cx-dock-glyph-size);
}
```

Shared plugin icons:

```css
.dsc-composer-context svg {
  width: 16px;
  height: 16px;
}

.dsc-icon-button > svg {
  width: 16px;
  height: 16px;
}

.dsc-gear-button svg {
  width: 16px;
  height: 16px;
}

.dsc-sidebar .dsc-new-chat .dsc-proto-icon svg {
  width: 16px;
  height: 16px;
}

.dsc-collapsed-new-chat .dsc-icon-button > svg {
  width: 16px;
  height: 16px;
}
```

Note: the global `.dsc-icon-button > svg` rule is 16px and the collapsed new-chat rule repeats that value for explicitness. Do not edit `assets/chrome.css`. The 28px `.dsc-icon-button` hit area is unchanged.

Light and dark dock colors come from the tokens in Step 2. Keep the existing light-theme send/stop rules intact.

#### Reason

Goal must become a compact composer attachment; Queue must join the same family; the plugin icon surfaces need one explicit size per context. 28px hit areas with 14px glyphs preserve accessibility while matching Codex's density.

#### Risk

- `height: 32px` would clip the host's inline editor if applied blindly. The read-only check confirms the host `InlineEditor` renders a plain `<textarea>` directly inside the Goal `.bar` when editing, so `[data-goal-bar] > div:has(> textarea)` is the correct, stable edit-state marker. If a future host version replaces the textarea, the browser check must catch it and a Plan Adjustment is required.
- Queue internals are host-hashed; only structural selectors are used. Row action rules are scoped to `li button` so the 28×28 rule cannot override the 32px expand header. If a host upgrade changes the panel nesting, the CSS must be revisited.
- Queue edit mode renders `InlineEditor` as a `textarea` inside a row; the row is allowed to grow and only its action buttons are sized. Do not set a fixed height on `li`.
- `.dsc-gear-button svg` at 20px is larger than the original 18px; verify it does not overflow the 36px button.
- This plan does not add hover-reveal to Goal actions; the host keeps them persistent.

#### Verification

```bash
node --test scripts/test-theme.mjs
node --test scripts/test-client.mjs
```

Browser:

- Goal normal `height === 32`, actions `28×28`, svg `14×14`
- Goal edit state `height > 32`
- Queue header height 32 and actions 28×28
- Todo + Goal + Queue present: no pairwise overlap; card remains below the docks
- composer context svg 16×16
- normal and collapsed new-chat svg both 16×16
- 390px width: `document.documentElement.scrollWidth <= innerWidth`

---

### Step 9

#### Target

- File: `scripts/test-theme.mjs`
- Module: generated CSS contracts

#### Current Behavior

The file currently asserts:

- Todo `border-radius: var(--cx-radius-xl)` + `background: var(--cx-summary)` + no shadow
- Goal `border-radius: 22px` + `background: var(--cx-elevated)` + `box-shadow: var(--cx-shadow-md)`
- Hero strip `card − 32px`, `-6px`, 40px, 12px top radius
- Hero card min height 100px and only one 100px rule
- Session actions `right:16px`, 24×24, 16px svg (already correct)

#### Change

Replace the stale Todo/Goal assertions with:

```js
assert.match(css, /\[data-testid="todo-panel"\]\s*\{[^}]*width:\s*fit-content[^}]*min-height:\s*32px[^}]*border-radius:\s*var\(--cx-dock-pill-radius\)[^}]*background:\s*var\(--cx-dock-surface\)[^}]*box-shadow:\s*inset 0 0 0 0\.5px var\(--cx-dock-stroke\)/);
assert.match(css, /\[data-testid="todo-panel"\]\s*ul\s*\{[^}]*gap:\s*8px[^}]*max-height:\s*160px/);
assert.match(css, /\[data-testid="todo-panel"\]\s*li\[data-status="completed"\][^{]*\{[^}]*text-decoration:\s*line-through/);
assert.match(css, /\[data-goal-bar\]\s*>\s*div\s*\{[^}]*height:\s*32px[^}]*border-radius:\s*var\(--cx-dock-radius\)[^}]*background:\s*var\(--cx-dock-surface\)[^}]*box-shadow:\s*inset 0 0 0 0\.5px var\(--cx-dock-stroke\)/);
assert.match(css, /\[data-goal-bar\]\s*button svg\s*\{[^}]*width:\s*var\(--cx-dock-glyph-size\)[^}]*height:\s*var\(--cx-dock-glyph-size\)/);
assert.match(css, /\[data-queue-dock\]\s*>\s*div\s*\{[^}]*border-radius:\s*var\(--cx-dock-radius\)[^}]*background:\s*var\(--cx-dock-surface\)/);
assert.match(css, /:is\(\[data-goal-bar\],\s*\[data-queue-dock\]\)[^{]*\{[^}]*--dsw-specific-menu:\s*var\(--cx-dock-surface\)/);
assert.match(css, /\[data-queue-dock\] li button\s*\{[^}]*width:\s*var\(--cx-dock-action-size\)[^}]*height:\s*var\(--cx-dock-action-size\)/);
assert.match(css, /\.dsc-composer-context svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
assert.match(css, /\.dsc-icon-button > svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
assert.match(css, /\.dsc-gear-button svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
assert.match(css, /\.dsc-sidebar \.dsc-new-chat \.dsc-proto-icon svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
assert.match(css, /\.dsc-collapsed-new-chat \.dsc-icon-button > svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
```

Update hero assertions:

```js
assert.match(css, /\[data-dsc-hero-workspace-row\][^{]*\{[^}]*width:\s*min\(calc\(100% - 24px\),\s*var\(--dsh-composer-card-max-width\)\)/);
assert.match(css, /\[data-dsc-hero-workspace-row\][^{]*\{[^}]*height:\s*40px[^}]*margin:\s*0 auto -8px[^}]*padding:\s*0 12px[^}]*border-radius:\s*12px 12px 0 0/);
assert.match(css, /\[data-content-phase="hero"\]\s*\[data-slot="conversation\.composer\.bar"\]\s*\[data-composer-card\]\s*\{[^}]*min-height:\s*96px[^}]*padding:\s*8px 0 0[^}]*gap:\s*6px/);
assert.match(css, /\[data-composer-card\][^{]*\{[^}]*background:\s*#2a2a2a[^}]*inset 0 0 1px #fff3/);
assert.match(css, /\[data-content-phase="hero"\]\s*\[data-slot="conversation\.composer\.bar"\]\s*\[data-composer-input\]\s*\{[^}]*min-height:\s*44px[^}]*padding-left:\s*12px/);
assert.match(css, /\[data-content-phase="hero"\]\s*\[data-slot="conversation\.composer\.bar"\]\s*\[data-composer-placeholder\]::after\s*\{[^}]*font-size:\s*14px[^}]*line-height:\s*20px/);
assert.match(css, /\[data-composer-dock\]:empty\s*\{[^}]*display:\s*none/);
assert.match(css, /inset 0 0 1px #fff3/);
assert.match(css, /0 2px 8px #0000000a[^}]*0 4px 80px 8px #00000006/);
```

Update session assertions:

```js
assert.match(css, /\.dsc-thread-main\s*\{[^}]*padding-right:\s*68px/);
assert.match(css, /\.dsc-thread-actions\s*\{[^}]*right:\s*16px[^}]*gap:\s*4px/);
assert.doesNotMatch(css, /\.dsc-thread:hover:not\(\.is-active\)\s*\{[^}]*background/);
assert.match(css, /\.dsc-row-tooltip\s*\{[^}]*border-radius:\s*12\.5px[^}]*background:\s*#343434/);
assert.match(css, /\.dsc-row-tooltip\[data-open=true\][^{]*\{[^}]*500ms/);
assert.match(css, /\.dsc-thread\.is-archived \.dsc-thread-main\s*\{[^}]*opacity:\s*\.55/);
assert.doesNotMatch(css, /\.dsc-thread\.is-archived\s*\{[^}]*opacity/);
```

#### Reason

The existing tests protect the superseded card look. Tests must assert the new contracts and the newly fixed geometry, not only source presence.

#### Risk

Regex contracts are brittle. Keep them tight enough to prevent regression but aligned with the actual emitted CSS formatting.

#### Verification

```bash
node --test scripts/test-theme.mjs
```

Expected: all assertions pass against the rebuilt bundle.

---

### Step 10

#### Target

- File: `scripts/test-client.mjs`
- Module: composer context and icon consumer tests

#### Current Behavior

`composer context entries derive the computer and current project` tests the helper data only. Rail/source tests cover the 12 `site*` keys but not the new context consumers.

#### Change

Extend the existing composer test or add one adjacent test that renders `makeHeroWorkspace`'s context tree and asserts:

```js
assert.equal(contextRows[0].props.children[1].props.name, 'siteDesktop');
assert.equal(contextRows[1].props.children[1].props.name, 'siteFolder');
assert.equal(overflow.props.name, 'siteMore');
```

Use the existing fixture's `h()` tree shape; do not introduce a new renderer. If the exact child index is brittle, assert by searching the subtree for `type === PrototypeIcon` and matching `props.name`.

Also assert that both new-chat call sites use `siteNewChat` by parsing the generated bundle:

```js
assert.match(bundle, /box\.top - tip\.height - offset/);
assert.match(bundle, /const offset = 4/);
assert.match(bundle, /data-dsc-collapsed-new-chat[\s\S]{0,400}siteNewChat/);
assert.match(bundle, /className: 'dsc-new-chat'[\s\S]{0,400}siteNewChat/);
```

#### Reason

The asset validator proves the files exist; this test proves the composer and sidebar consumers actually use them, so a future revert to `monitor`/`folder`/`more` or a size-regressing `newChat` is caught.

#### Risk

`makeHeroWorkspace` requires host props; reuse the existing VM fixture rather than a browser mount. Do not add a dependency.

#### Verification

```bash
node --test scripts/test-client.mjs
```

Expected: existing 26 pass / 2 skip plus the new assertions.

---

### Step 11

#### Target

- File: `lib/client.js`
- Module: generated bundle

#### Current Behavior

Generated from source; currently modified but not yet reflecting Steps 2–10.

#### Change

Run:

```bash
npm run build
node --check lib/client.js
```

Do not hand-edit.

#### Reason

Tests read `CSS_TEXT` and `PROTOTYPE_ICONS` from the generated bundle; source-only changes would leave tests and the installed artifact inconsistent.

#### Risk

The build rewrites other generated files (`lib/host.js`, `lib/body.js`, `lib/header.js`, `lib/navigation.js`, `lib/image-annotations.js`, `lib/image-annotations-host.js`, `lib/skills-host.js`). Verify they are byte-identical to the pre-build state; if they differ, stop and inspect before continuing.

#### Verification

```bash
git status --short lib
sha256sum lib/host.js lib/body.js lib/header.js lib/navigation.js lib/image-annotations.js lib/skills-host.js
```

Expected: only `lib/client.js` changes.

---

### Step 12

#### Target

- Files: `CHANGELOG.md`, `README.md`
- Module: release-facing copy

#### Current Behavior

Both files already contain the in-progress 0.5.3 changes from earlier turns. The new dock work and the corrected hero geometry are not described.

#### Change

- Add one bullet under the current unreleased/0.5.3 section describing: session hover action geometry, hero composer geometry, Todo/Goal/Queue dock alignment, and the icon-resource validator.
- Update only the composer/sidebar feature sentence that is now inaccurate.
- Do not bump the version, do not add a release date, do not edit package metadata.

#### Reason

The repository records user-visible behavior changes in these two files; omitting them would make the release notes inaccurate.

#### Risk

The existing uncommitted copy may describe superseded values. Re-read both before editing and change only the affected sentence/bullet. If the current section is a released version rather than unreleased, stop and request a Plan Adjustment instead of rewriting history.

#### Verification

```bash
git diff -- CHANGELOG.md README.md
```

Expected: one focused bullet plus one corrected sentence; no unrelated copy changes.

---

## 4. Changed Files Tracking

Final record, updated after execution from the actual working tree.

| File | Action | Change |
|------|--------|--------|
| `assets/tokens.css` | Modify | Added `--cx-dock-*` surface/stroke/radius/row/action/glyph/elevation tokens for dark and light |
| `assets/icons.json` | Modify | Added verified `siteDesktop` and `siteNewChat` ChatGPT-sprite SVGs (20 keys total) |
| `src/chrome.js` | Modify | Composer context icons switched to `siteDesktop`/`siteFolder`/`siteMore`; both sidebar new-chat modes use `siteNewChat` |
| `src/client.js` | Modify | `RowTooltip` offset changed from 7px to a named `4px` |
| `src/style.css` | Modify | Session hover actions (no row tint, 4px gap, 68px title reserve, pill selection, 12.5px/500ms tooltip, archived dimming scoped to main), hero strip `-8px`/`card−24`/dock surface, 96px composer with 44px input and 12/8px insets, dark/light hero elevation, Todo summary pill + compact list, Goal 32px strip with 14px glyphs, Queue outer surface, 16px shared plugin icon sizes |
| `scripts/test-icon-assets.mjs` | Add | Icon manifest validator: duplicate keys, viewBox, fill mode, fill-rule, dangerous markup, consumer resolution, pin/archive and single-glyph contracts |
| `scripts/test-theme.mjs` | Modify | Replaced superseded dock/hero assertions; added hover-action, tooltip, dock surface, icon size and hero elevation contracts |
| `scripts/test-client.mjs` | Modify | Added sprite consumer assertions and `RowTooltip` 4px offset assertion |
| `package.json` | Modify | Registered `scripts/test-icon-assets.mjs` in the `test` script only |
| `lib/client.js` | Modify | Regenerated by `npm run build` |
| `CHANGELOG.md` | Modify | Replaced the superseded 0.5.3 bullets with the measured hover, hero, dock and icon-resource changes |
| `README.md` | Modify | One sentence noting the composer dock family alignment |
| `docs/plans/2026-12-08-composer-dock-and-codex-surface-alignment-implementation-plan.md` | Add | This execution plan |

Not modified (confirmed out of scope):

- `src/sidebar-pins.js`, `src/navigation.*`, `src/header.*`, `src/body.*`, `src/skills.*`, `src/image-annotations*`, `src/update.js`
- `src/host.mjs`, `cordis.patch.yml`, `package-lock.json`, `locale/*`, host `app.asar`, `dist/*`

## 5. Verification Checklist

### Main flows

- [ ] Session row hover reveals exactly two 24×24 actions, 4px apart, 16px from the trailing edge.
- [ ] Each action renders a 16×16 sprite glyph and keeps its `aria-label`, `aria-pressed`, tooltip, and click behavior.
- [ ] Tooltip offset is 4px and visible delay is 500ms.
- [ ] The icon inventory in Step 5 is complete and every non-changed icon system is recorded with a reason.
- [ ] Pin toggles `pinSession` / `unpinSession`; archive toggles `archiveSession` / `unarchiveSession` and still shows the archive notice.
- [ ] Hero project strip is 40px, top-radius 12px, width is `card − 24px`, and touches the composer card with no seam.
- [ ] Empty hero composer measures 96px ±1px, with 44px input, 12px placeholder inset, 14/20 placeholder, 8px footer bottom.
- [ ] Hero keep the model, permission, attachment, submit, stop, and workspace-selection behavior.
- [ ] Todo collapsed renders a fit-content summary pill; click expands to the compact task list and back.
- [ ] Goal renders a compact strip; edit, pause/resume, clear still work; edit state grows.
- [ ] Queue keeps its host rows and actions while sharing the dock surface.

### Related flows

- [ ] Todo + Goal + Queue coexist without overlap in hero and active conversation.
- [ ] Empty `[data-composer-dock]` contributes zero height.
- [ ] Attachments and multi-line drafts grow the hero card naturally.
- [ ] Model/permission menus and the project picker keep their anchors and z-order.
- [ ] Light/dark switching updates dock surfaces, strokes, hover, and tooltip without stale values.
- [ ] Keyboard Tab order reaches the visible row actions and every dock action; focus rings are visible.
- [ ] Reduced motion disables the new transitions without hiding content.

### Edge cases

- [ ] 0, 1, and >10 Todo items.
- [ ] Todo list longer than 160px scrolls inside the list.
- [ ] Goal objective very long, containing slashes/paths; no action-button compression.
- [ ] Goal in active, disarmed, paused, blocked states.
- [ ] Queue with 0/1/multiple rows; image-only and file-only attachments.
- [ ] Archived session row; running/completed session indicators under hover.
- [ ] Narrow sidebar; long session and project titles.
- [ ] 1280 / 1600 / 768 / 390px widths.
- [ ] Firefox 161 smoke: sprite fill, `display:contents`, hairline stroke, focus rings, no text overlap.

### Test

```bash
node --test scripts/test-icon-assets.mjs
node --test scripts/test-theme.mjs
node --test scripts/test-client.mjs
node --test scripts/test-sidebar-recents.mjs
node --test scripts/test-sidebar-pins.mjs
npm test
```

Expected baseline after the change:

- focused three: ≥67 pass, 2 environment skips
- full: all non-skipped pass, 0 fail
- environment skips remain explicitly reported

### Build

```bash
npm run build
node --check lib/client.js
git diff --check
git status --short lib
```

Expected:

- build prints the package version and client byte size
- `node --check` exits 0
- no whitespace errors
- only `lib/client.js` changes under `lib/`

### Lint

Not available. No `lint` script exists in `package.json`.

### Typecheck

Not available. No `typecheck` script exists in `package.json`; source is plain JavaScript and tests are Node scripts.

### Plan integrity

- [ ] No file outside the Changed Files table is modified.
- [ ] `lib/client.js` is rebuilt, never hand-edited.
- [ ] No dependency, version, lockfile, or locale change.
- [ ] If a host selector assumption fails in the browser check, stop and add a Plan Adjustment before continuing.
