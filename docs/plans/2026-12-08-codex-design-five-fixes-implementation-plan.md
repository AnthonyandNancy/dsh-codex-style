# Codex Design Five Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Align five confirmed DSH Codex-style surfaces with the ChatGPT/Codex design evidence: session hover pin/archive geometry, the hero composer strip, Todo and Goal dock cards, the rail active/inactive glyphs, and the project view/sort menu.

**Architecture:** This is a presentation and icon-asset change inside the existing DSH client plugin. Keep all host-owned state and actions unchanged: `ctx.layout.panelInfo` owns rail selection, `ctx.workspaces` owns session pin/archive membership, `conversation.hero.*` owns workspace/preset selection, `conversation.input.dock` owns Todo/Goal/Queue content, and `sidebar.workspaces` owns grouping/order. The plugin only adds source SVGs from the ChatGPT sprite to `assets/icons.json`, switches the existing React renderers to those assets, adds one `bottom-start` placement branch, and narrows CSS to plugin-owned or public `data-*` anchors. `lib/client.js` remains generated.

**Tech Stack:** CommonJS client source loaded by a Cordis bundle factory (`src/client.js`, `src/chrome.js`), plain CSS (`assets/tokens.css`, `assets/chrome.css`, `src/style.css`), JSON SVG assets (`assets/icons.json`), Node test runner (`node --test`), `node:vm` bundle fixtures, and `scripts/build.mjs`.

## Global Constraints

- Execute in the current repository working tree on a new branch named `codex/codex-design-five-fixes`; do **not** create a Git worktree.
- Do not modify DSH host source, `src/host.mjs`, `cordis.patch.yml`, `package.json`, lockfiles, locale files, `src/header.*`, `src/body.*`, `src/navigation.*`, `src/skills.*`, `src/image-annotations*`, or `src/sidebar-pins.js`.
- Do not add dependencies, RPCs, persistence keys, host services, or a second state store.
- Source icons are copied verbatim from the ChatGPT sprite symbol descriptions recorded in §2.5. Do not redraw, rescale, reinterpret, or convert their `viewBox`.
- If a required active/inactive artwork does not exist in the source evidence, keep the single available glyph and express state with the existing row background and `currentColor`. Never invent a second glyph and call it upstream artwork.
- `lib/client.js` is generated. Edit `src/*` and `assets/*`, then run `npm run build`; never hand-edit `lib/client.js`.
- Preserve the existing code style: `h()` React factories, Chinese behavior comments for non-obvious CSS/JS boundaries, plugin-owned `dsc-*` class names, and public host `data-slot` / `data-testid` / `data-*` anchors.
- Do not commit, tag, publish, or push during implementation. The final state is a verified working tree on the new branch.
- Do not change non-view menus: session menu, project menu, settings menu, model picker, permission picker, skills menu, and image-annotation popovers keep their current geometry.
- Do not change host Todo/Goal/Queue behavior, including Todo expansion, Goal editing/actions, Queue editing/steering, or dock width variables.
- Do not change rail ordering, collapsed-preview behavior, host extension pinning, or right-click pin menus.
- Do not change the host workspace order/group actions or manual drag logic beyond what the existing view menu already does.
- Preserve LF line endings in `src/client.js`, `src/chrome.js`, `src/style.css`, `scripts/test-client.mjs`, `scripts/test-theme.mjs`, and `scripts/test-sidebar-recents.mjs`.

---

# Implementation Plan

## 1. Goal

### Modification goal

1. **Session hover actions:** Render pin and archive with the ChatGPT sprite's 16px glyphs inside 24×24 action buttons, inset 16px from the row's trailing edge, preserving the existing pin/archive actions, pressed state, tooltips, and hover/focus reveal behavior.
2. **Hero composer strip:** Remove the 24px overlap, keep the strip at 40px with a 12px top radius, 12px horizontal padding, a secondary surface and a hairline stroke, and only bridge the host's real 6px composer-stack gap.
3. **Todo and Goal dock cards:** Give Todo a 12px-radius secondary card with a hairline and no shadow; give Goal a 22px-radius elevated card with a 1px border and `shadow-md`, while retaining the host's 36px interactive height and inner controls.
4. **Rail glyphs:** Use the ChatGPT sprite for Home (outline/filled), Scheduled (outline/filled), Plugins, and More. Use the two-piece state only where both source glyphs exist; keep single glyphs for Plugins and More. Derive active/inactive state only from the existing `category` / `active` inputs.
5. **Project view/sort menu:** Use the ChatGPT sprite's sort glyph (`arrow-up-arrow-down`) for the project toolbar trigger and the sort row, open the root menu with `bottom-start`, keep child menus `right-start`, and adopt the design evidence's 16px root radius, 6px gutter, 24px item height, 10px item radius, 10px gap, and 13px item text.

### Not included

- No new feature, page, panel, RPC, scheduler, goal system, queue behavior, or task state.
- No changes to session pin/archive semantics, ordering semantics, grouping semantics, or workspace membership.
- No redesign of the rail, sidebar, composer internals, model picker, permission picker, header, transcript, skills, or image annotation surfaces outside the listed selectors.
- No extraction into new modules.
- No new icon set, icon font, sprite runtime fetch, SVG loader, or network dependency.
- No version bump, changelog rewrite, README update, release packaging, commit, tag, push, or publish.

### Success criteria

- A hovered or keyboard-focused session row shows 24×24 pin/archive buttons with 16×16 glyphs, 16px trailing inset, and no clipping.
- Pin and archive still toggle the same host state and preserve labels/tooltips.
- The hero strip is 40px tall, has a 12px top radius, touches but does not cover the input card, and retains its workspace, preset, and overflow controls.
- Todo and Goal render at the host's shared dock width relationship: narrower than the input card by the host's 32px dock inset budget, centered, with the specified surface/radius/shadow hierarchy.
- Home and Scheduled use distinct outline/filled source glyphs when selected; Plugins and More keep their source glyph and use row state. `aria-current` and `.dsc-rail__item--active` always agree.
- The project view root menu opens below the trigger with `bottom-start`; its child menus remain `right-start`; right-edge fallback still works; and non-view menus keep their previous radius and padding.
- `npm run build`, `node --check lib/client.js`, the three focused test files, and the full `npm test` pass.

---

## 2. Current Understanding

### 2.1 Session hover actions

```text
makeWorkspaceTree()
  -> row(s)                                         src/client.js
     -> .dsc-thread-actions
        -> ThreadAction(label, active, onIntent, onClick, children)
           -> button.dsc-thread-action
              -> PinMark(filled)                    self-drawn 16 viewBox, 14×14
              -> Icon('archive', size: 14)          self-drawn plugin path
           -> RowTooltip
     -> togglePin(s) / toggleArchive(s)              host actions stay unchanged
```

CSS facts:

- `src/style.css:376` — `.dsc-thread-actions { right: 4px; gap: 1px; }`
- `src/style.css:378` — `.dsc-thread-action { width: 25px; height: 26px; border-radius: 5px; font-size: 14px; }`
- `src/style.css:380` — `.dsc-thread-action svg { width: var(--cx-icon-lg, 20px); height: var(--cx-icon-lg, 20px); }`

Design evidence:

- `codex-design.beacon.host/design.md` — row trailing actions are 24px icon buttons with 16px glyphs and a 16px right inset.
- The current 20px glyph, 25×26 button, and 4px inset do not match that evidence.

### 2.2 Hero composer strip

```text
ConversationRoot (host)
  -> .composerStack                              `gap: var(--dsh-composer-stack-gap)` = 6px
     -> heroWorkspaceRow                         host-owned row
        -> plugin `makeHeroWorkspace()`
           -> .dsc-composer-context
              -> workspace buttons / more button
        -> host `conversation.hero.agentPreset`
        -> host `conversation.hero.options`
     -> composer input card
```

Current plugin CSS (`src/style.css:63`):

```css
min-height: 40px;
margin: 0 auto -24px;
padding: 6px 16px;
border-radius: 16px 16px 0 0;
background: var(--cx-summary);
```

Confirmed cause:

- The host stack gap is 6px, so `-24px` pulls the row 18px too far and the row covers part of the input card.
- The design evidence's `-12px` strip offset assumes a 12px internal bottom padding; it cannot be copied into this DOM without re-deriving the offset.

### 2.3 Todo and Goal dock cards

```text
host `conversation.input.dock`
  -> TodoDock -> section[data-testid="todo-panel"]
  -> GoalBar -> div[data-goal-bar] > div
  -> QueueDock -> div[data-queue-dock]

plugin CSS today:
  [data-testid="todo-panel"] { border-radius: 16px; }
  [data-goal-bar] > div { border-radius: 16px; }
```

Host width relationship:

```text
Todo/Goal width = 100% - 2*side-clearance - 4*dock-inset
Input card max-width = composer-card-max-width
```

Consequence:

- Todo/Goal are intentionally narrower than the input card by the host's 32px dock-inset budget; this is the shared width axis and must not be "fixed" to equal width.

Design evidence:

- `.cdx-card` — secondary surface, 12px radius, hairline elevation stroke, no shadow.
- Goal pill — 22px container radius, elevated surface, `shadow-md` plus a 1px ring.
- Host Goal remains 36px tall with editable input and 28px icon actions; the 36px interactive height must be preserved.

### 2.4 Rail

```text
makeNavigationRail()
  -> useNavigationDirectory()
     -> ctx.layout.panelInfo (host-owned active panel)
     -> category = navigationCategoryOf(panel)
     -> pluginRows / pinnedTaskRows / hasMore
  -> item(id, name, icon, action, active, pinRow)
     -> className includes `dsc-rail__item--active` when `active === true || category === id`
     -> aria-current="page" under the same condition
     -> PrototypeIcon({ name: icon })
```

Current assets in `assets/icons.json`: `home`, `tasks`, `plugins`, `settings`, `newChat`, `more`.

Current rendering contract:

- One glyph per rail item.
- `Plugins` is selected when `category === 'skills'`.
- `Tasks` is rendered only when a pinned Scheduled row exists.
- `More` is rendered only when `hasEntryActions` includes `entry-customization`.

### 2.5 Icon source evidence

Source sprite:

```text
https://chatgpt.com/cdn/assets/startup-v2/optimized/assets/icons-3cc8f47d590150bd.svg
```

The following symbols were extracted verbatim and are the only new icon inputs allowed by this plan.

| Asset key | Sprite symbol | viewBox |
| --- | --- | --- |
| `siteHome` | `codex-icon-home-light-20` | `0 0 20 20` |
| `siteHomeFill` | `codex-icon-home-fill-light-20` | `0 0 20 20` |
| `siteTasks` | `codex-icon-calendar-checkmark-light-20` | `0 0 20 20` |
| `siteTasksFill` | `codex-icon-calendar-checkmark-fill-light-20` | `0 0 20 20` |
| `sitePlugins` | `codex-icon-plugin-light-20` | `0 0 20 20` |
| `siteMore` | `codex-icon-ellipsis-horizontal-light-20` | `0 0 20 20` |
| `siteFolder` | `codex-icon-folder-light-20` | `0 0 20 20` |
| `sitePin` | `codex-icon-pin-light-16` | `0 0 16 16` |
| `sitePinFill` | `codex-icon-pin-fill-light-16` | `0 0 16 16` |
| `siteArchive` | `codex-icon-archive-light-16` | `0 0 16 16` |
| `siteSort` | `codex-icon-arrow-up-arrow-down-light-16` | `0 0 16 16` |
| `siteChevronRight` | `codex-icon-chevron-right-md-light-12` | `0 0 12 12` |

No filled variant exists for `Plugins` or `More`; those entries stay single-glyph.

### 2.6 Project view/sort menu

```text
WorkspaceTree
  -> projectHeading()
     -> button[aria-label="视图选项"]
        -> Icon({ name: 'sliders' })
  -> workspace chrome
     -> viewMenuPanel()
        -> Popover placement="bottom-end" width=240 className="dsc-view-menu"
           -> organize row (folder icon + chevron)
           -> order row (more icon + chevron)
        -> child Popover placement="right-start" width=260
           -> Option rows
```

Current CSS facts:

- `src/style.css:411` — `.dsc-menu { padding: 6px; border-radius: 14px; box-shadow: 0 12px 36px #0007; }`
- `src/style.css:413` — `.dsc-menu.dsc-view-menu { border-radius: var(--dsw-radius-lg, 16px); }`
- `src/style.css:420` — `.dsc-view-option { gap: 9px; min-height: 34px; padding: 7px 8px; border-radius: 8px; }`

Current behavior and impact:

- `Popover` implements `top`, `top-start`, `bottom`, `bottom-end`, `right-start`, and `right`; it has no `bottom-start`.
- `bottom-end` aligns the menu's right edge to the trigger's right edge.
- Child menus already open to the right and have a viewport fallback.
- A shared `.dsc-menu` radius change would leak into unrelated menus.

### 2.7 Confirmed impacted files

Directly modified:

- `assets/icons.json`
- `src/client.js`
- `src/chrome.js`
- `src/style.css`
- `scripts/test-client.mjs`
- `scripts/test-theme.mjs`
- `scripts/test-sidebar-recents.mjs`
- `lib/client.js` (generated by `npm run build` only)

Reviewed and confirmed out of scope:

- `src/sidebar-pins.js`: navigation pane pins, not session pins.
- `src/navigation.js` / `src/navigation.css`: browser history controls and native title-bar button shifts.
- `src/header.js` / `src/header.css`: conversation header.
- `src/body.js` / `src/body.css`: transcript rendering.
- `src/skills.js` / `src/skills.css`: separate page and menu consumer.
- `src/image-annotations*`: attachment and annotation flows.
- Host Todo/Goal/Queue source: presentation consumed through public anchors only.
- `src/host.mjs`, `cordis.patch.yml`, `package.json`, lockfiles.

---

## 3. Implementation Steps

### Step 1

#### Target

- File: `assets/icons.json`
- Add twelve source-derived entries under the exact keys in §2.5.
- Keep every existing entry unchanged.

#### Current Behavior

The file contains six self-drawn/plugin-local entries (`home`, `tasks`, `plugins`, `settings`, `newChat`, `more`) as JSON string values containing full `<svg>...</svg>` markup. `scripts/build.mjs` reads this file as JSON and embeds it as `PROTOTYPE_ICONS`. `PrototypeIcon` inserts the string via `dangerouslySetInnerHTML`.

#### Change

Add these keys and values. Each value is a full `<svg>` string with the sprite's original `viewBox`; omit sprite `id`/`data-*` attributes. Root-level `fill="currentColor"` must be present because plugin CSS otherwise applies `fill: none`.

```json
{
  "siteHome": "<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M10 3.828c-.156 0-.328.016-.484.063-.313.078-.625.312-1.547 1.03L4.875 7.298c-.594.469-.797.625-.937.812a1.6 1.6 0 0 0-.282.594c-.062.219-.078.469-.078 1.235V14c0 .484 0 .797.031 1.047.016.234.047.344.078.406.094.188.25.344.438.438.078.03.188.078.422.093.234.016.562.016 1.031.016H7.25v-2.047a2.754 2.754 0 0 1 2.75-2.75 2.754 2.754 0 0 1 2.75 2.75V16h1.672c.469 0 .797 0 1.031-.016.235-.015.344-.062.422-.093a1 1 0 0 0 .438-.438c.03-.062.062-.172.078-.406.03-.25.03-.563.03-1.047V9.938c0-.766-.015-1.016-.077-1.235a1.6 1.6 0 0 0-.282-.594c-.14-.187-.343-.343-.937-.812l-3.094-2.375c-.922-.719-1.234-.953-1.547-1.031A1.7 1.7 0 0 0 10 3.828m0 8.719c-.781 0-1.422.625-1.422 1.406v2.719a.66.66 0 0 1-.656.656h-2.36c-.437 0-.828 0-1.125-.015-.328-.032-.625-.094-.906-.235A2.3 2.3 0 0 1 2.5 16.063a2.3 2.3 0 0 1-.219-.907c-.031-.312-.031-.703-.031-1.156V9.766c0-.594 0-1.016.125-1.422.094-.375.266-.719.5-1.031.281-.375.656-.657 1.188-1.079L7.156 3.86c.813-.64 1.375-1.078 2.016-1.25.281-.078.547-.109.828-.109s.547.031.828.11c.64.171 1.203.609 2.016 1.25l3.094 2.374c.53.422.906.703 1.187 1.078.234.313.406.657.5 1.032.125.406.125.828.125 1.422V14c0 .453 0 .844-.031 1.156-.016.313-.078.61-.219.906a2.4 2.4 0 0 1-1.031 1.016c-.282.14-.578.203-.907.235-.313.015-.687.015-1.124.015h-2.36a.66.66 0 0 1-.656-.656v-2.719c0-.781-.64-1.406-1.422-1.406\"/></svg>",
  "siteHomeFill": "<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M10 2.5c.281 0 .547.031.828.094.64.187 1.203.625 2.016 1.265l3.094 2.375c.53.422.906.703 1.187 1.078.234.297.406.657.5 1.032.125.406.125.828.125 1.422V14c0 .453 0 .828-.031 1.14a2.35 2.35 0 0 1-.219.922 2.4 2.4 0 0 1-1.031 1.016c-.282.14-.578.203-.907.235-.312.015-.687.015-1.124.015h-1.735a.66.66 0 0 1-.656-.656v-2.5c0-1.14-.922-2.047-2.047-2.047a2.044 2.044 0 0 0-2.047 2.047v2.5a.66.66 0 0 1-.656.656H5.563c-.438 0-.829 0-1.125-.015-.329-.032-.625-.094-.907-.235A2.3 2.3 0 0 1 2.5 16.063a2.35 2.35 0 0 1-.219-.922c-.031-.297-.031-.688-.031-1.141V9.766c0-.594 0-1.016.125-1.422.094-.375.266-.735.5-1.031.281-.375.656-.657 1.188-1.079L7.156 3.86c.813-.64 1.375-1.078 2.016-1.265A3.7 3.7 0 0 1 10 2.5\"/></svg>",
  "siteTasks": "<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M12.828 7.688c.375 0 .672.296.672.656a.67.67 0 0 1-.125.375l-3.453 5.156a.86.86 0 0 1-.735.39.9.9 0 0 1-.64-.28l-1.86-2a.63.63 0 0 1-.187-.454c0-.36.297-.656.672-.656a.65.65 0 0 1 .484.203l1.469 1.578 3.156-4.687a.64.64 0 0 1 .547-.282\"/><path fill-rule=\"evenodd\" d=\"M13.328 1.828c.375 0 .672.297.672.672v.578h.61a3.13 3.13 0 0 1 3.124 3.14v8.391c0 1.735-1.39 3.141-3.125 3.141H5.391a3.13 3.13 0 0 1-3.125-3.14V6.218c0-1.735 1.39-3.14 3.125-3.14H6V2.5a.664.664 0 1 1 1.328 0v.578h5.344V2.5c0-.375.297-.672.656-.672M14 4.406V5a.664.664 0 0 1-1.328 0v-.594H7.328V5A.664.664 0 0 1 6 5v-.594h-.61A1.8 1.8 0 0 0 3.595 6.22v8.39a1.8 1.8 0 0 0 1.797 1.813h9.218a1.81 1.81 0 0 0 1.797-1.813V6.22a1.8 1.8 0 0 0-1.797-1.813z\" clip-rule=\"evenodd\"/></svg>",
  "siteTasksFill": "<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M13.328 1.828c.375 0 .672.297.672.672v.578h.61a3.13 3.13 0 0 1 3.124 3.14v8.391c0 1.735-1.39 3.141-3.125 3.141H5.391a3.13 3.13 0 0 1-3.125-3.14V6.218c0-1.735 1.39-3.14 3.125-3.14H6V2.5a.664.664 0 1 1 1.328 0v.578h5.344V2.5c0-.375.297-.672.656-.672m-.5 5.86a.64.64 0 0 0-.547.28l-3.156 4.688-1.469-1.578a.65.65 0 0 0-.484-.203.664.664 0 0 0-.672.656c0 .172.063.328.188.453l1.859 2a.9.9 0 0 0 .64.282.86.86 0 0 0 .735-.391l3.453-5.156a.67.67 0 0 0 .125-.375.664.664 0 0 0-.672-.656\"/></svg>",
  "sitePlugins": "<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M10.516 1.875c5.203 0 7.797 3.844 7.797 7.313 0 1.468-.625 2.984-1.704 3.843a3.23 3.23 0 0 1-2.03.719c-.657 0-1.345-.203-2.032-.61-.672.532-1.484.907-2.36.907-.812 0-1.624-.328-2.28-1.016l-.032-.047-1.266-1.328-.062-.062a.9.9 0 0 1-.188-.547c0-.219.094-.453.266-.625l.219-.203-.985-1.016a.7.7 0 0 1-.187-.469.66.66 0 0 1 .656-.656c.172 0 .36.063.485.188l.984 1.03 1.797-1.733-.985-1.016a.664.664 0 0 1 .469-1.125c.188 0 .36.062.485.203l.984 1.016c.266-.25.437-.454.828-.454.234 0 .469.094.64.266l1.298 1.375c.64.656.953 1.422.953 2.203s-.313 1.5-.766 2.11c.406.203.766.28 1.078.28.453 0 .844-.155 1.203-.421.703-.578 1.203-1.656 1.203-2.812 0-2.829-2.078-5.97-6.468-5.97-3.657 0-6.813 2.782-7.063 6.313-.015.172-.015.36-.015.531 0 3.704 2.718 6.72 6.765 6.735 1.61 0 3.203-.406 4.313-1.266a.667.667 0 0 1 1.078.531c0 .188-.094.391-.266.516-1.406 1.094-3.328 1.547-5.125 1.547-4.828 0-8.094-3.672-8.094-8.062 0-.22 0-.422.016-.626.297-4.28 4.094-7.562 8.39-7.562m-2.641 9.188.969 1.015.031.031c.406.422.86.61 1.313.61.062 0 .109-.016.156-.016.531-.047 1.11-.312 1.656-.844.484-.468.938-1.125.938-1.828 0-.422-.172-.86-.579-1.281l-.984-1.031z\"/></svg>",
  "siteMore": "<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M4.172 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M10 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M15.828 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3\"/></svg>",
  "siteFolder": "<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M7 2.703c.453 0 .89.125 1.266.39l1.671 1.095c.157.125.36.187.563.187h4.797c1.562 0 2.844 1.266 2.844 2.828v7.125a2.967 2.967 0 0 1-2.97 2.969H4.829a2.967 2.967 0 0 1-2.969-2.969V5.672a2.967 2.967 0 0 1 2.97-2.969zm9.86 7.094H3.14v4.531c0 .938.75 1.703 1.688 1.703h10.344c.937 0 1.687-.765 1.687-1.703zM3.14 8.53h13.72V7.203c0-.875-.688-1.562-1.563-1.562H10.5c-.453 0-.89-.141-1.266-.391L7.563 4.14A1 1 0 0 0 7 3.97H4.828c-.937 0-1.687.765-1.687 1.703z\"/></svg>",
  "sitePin": "<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M8.7 2.275c.613-.912 1.85-1.05 2.675-.412l.15.137.013.012 2.437 2.413c.425.425.563 1 .5 1.5-.05.513-.3 1.013-.712 1.325h-.013v.013l-2.425 1.725a.8.8 0 0 0-.312.5l-.538 2.587v.025c-.2.725-.712 1.3-1.375 1.525-.675.238-1.437.063-2.037-.575l-1.7-1.675-2.988 3c-.212.2-.537.2-.75 0a.544.544 0 0 1 0-.75l2.988-2.987-1.588-1.563c-.587-.575-.787-1.35-.6-2.05.2-.688.775-1.25 1.613-1.413l2.474-.575A.78.78 0 0 0 7 4.712zm2.025.425a.8.8 0 0 0-1.162.163v.012l-1.7 2.438c-.263.387-.663.65-1.113.75l-2.475.575H4.25c-.475.087-.725.375-.812.675-.076.262-.026.6.2.887l.112.113.013.012L7.8 12.3v.012h.013c.35.388.687.413.95.325.3-.1.574-.387.687-.8l.525-2.562c.1-.463.363-.875.75-1.15l2.4-1.713a1 1 0 0 0 .313-.6c.024-.25-.038-.487-.2-.637L10.8 2.762z\"/></svg>",
  "sitePinFill": "<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M9.188 2.225c.537-.787 1.662-.925 2.35-.225l2.55 2.55c.687.688.562 1.8-.226 2.35l-2.7 1.95v.013a.8.8 0 0 0-.337.474l-.663 2.9c-.175.713-.662 1.225-1.262 1.413s-1.263.037-1.75-.45l-1.8-1.8-2.975 2.975c-.213.2-.538.2-.75 0a.544.544 0 0 1 0-.75L4.6 10.65 2.887 8.937a1.74 1.74 0 0 1-.45-1.762c.188-.6.688-1.075 1.413-1.25l2.9-.675a.79.79 0 0 0 .475-.325h.012z\"/></svg>",
  "siteArchive": "<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M9.338 8.137c.287 0 .525.238.525.525a.52.52 0 0 1-.525.525H6.663a.52.52 0 0 1-.525-.524c0-.288.237-.526.525-.526z\"/><path fill-rule=\"evenodd\" d=\"M12.338 2.138c1.025 0 1.85.837 1.85 1.862v.663c0 .45-.15.85-.413 1.174v5.5a2.526 2.526 0 0 1-2.525 2.525h-6.5a2.526 2.526 0 0 1-2.525-2.525v-5.5a1.84 1.84 0 0 1-.412-1.175V4c0-1.025.825-1.863 1.85-1.863zm.387 4.35a2 2 0 0 1-.387.037H3.662c-.126 0-.263-.013-.388-.038v4.85c0 .813.662 1.475 1.475 1.475h6.5c.813 0 1.475-.662 1.475-1.475zm-9.062-3.3c-.438 0-.8.362-.8.812v.663c0 .287.137.524.35.674h.062v.038c.113.062.25.1.388.1h8.675a.8.8 0 0 0 .387-.1v-.038h.063c.212-.15.35-.4.35-.675V4a.81.81 0 0 0-.8-.813z\" clip-rule=\"evenodd\"/></svg>",
  "siteSort": "<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M11.338 3.138c.287 0 .525.237.525.525v7.962l1.762-1.8c.2-.2.538-.212.738-.012a.53.53 0 0 1 .012.75l-2.425 2.474-.062.063a.87.87 0 0 1-1.1 0l-.063-.062-2.437-2.476a.53.53 0 0 1 .012-.75.53.53 0 0 1 .737.013l1.775 1.8V3.663c0-.288.238-.526.526-.526M4.125 2.988a.85.85 0 0 1 1.088 0l.062.05 2.438 2.487c.2.2.2.537-.013.737-.212.2-.537.2-.737 0L5.188 4.45v7.887a.52.52 0 0 1-.525.525.53.53 0 0 1-.526-.525V4.45L2.375 6.262c-.2.2-.538.2-.738 0a.517.517 0 0 1-.012-.737L4.05 3.037z\"/></svg>",
  "siteChevronRight": "<svg viewBox=\"0 0 12 12\" width=\"12\" height=\"12\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M4.219 8.719a.39.39 0 0 0 0 .562c.15.16.412.16.562 0L7.603 6.46a.65.65 0 0 0 0-.918L4.781 2.719a.39.39 0 0 0-.562 0 .39.39 0 0 0 0 .562L6.937 6z\"/></svg>"
}
```

Insert the keys into the existing JSON object; do not replace the file and do not change existing values.

#### Reason

The site evidence supplies real source SVGs for every required state except `Plugins` and `More`, and keeps all visual data inside the built artifact instead of fetching a sprite at runtime.

#### Risk

- The JSON values must be valid escaped JSON; a raw newline or unescaped quote invalidates the bundle.
- Root `fill="currentColor"` must be preserved, because `src/style.css:132` otherwise sets `fill: none`.
- Replacing existing keys would regress the extension nav and settings icons.

#### Verification

```bash
node -e "const i=require('./assets/icons.json'); for (const k of ['siteHome','siteHomeFill','siteTasks','siteTasksFill','sitePlugins','siteMore','siteFolder','sitePin','sitePinFill','siteArchive','siteSort','siteChevronRight']) { if (!/^<svg\\b/.test(i[k])) throw new Error(k); } console.log('site icons ok', Object.keys(i).length)"
```

Expected: `site icons ok\n`, exit code 0.

---

### Step 2

#### Target

- File: `src/client.js`
- `PinMark`
- `popoverPlacement` / `Popover` placement switch
- `projectHeading()` view trigger

#### Current Behavior

- `PinMark({ filled })` draws one plugin path and chooses fill by prop.
- `Popover` has no `bottom-start`; `bottom-end` aligns to the trigger's right edge.
- The view trigger renders `Icon({ name: 'sliders' })`.
- `Icon` is a 16-viewBox stroke renderer; it must not be used for the source SVG strings.

#### Change

Replace `PinMark` with a raw source SVG renderer:

```js
function PinMark({ filled }) {
  return h('span', {
    className: 'dsc-site-icon dsc-site-icon--pin',
    'aria-hidden': true,
    dangerouslySetInnerHTML: { __html: filled ? PROTOTYPE_ICONS.sitePinFill : PROTOTYPE_ICONS.sitePin }
  });
}
```

Do **not** add a second renderer. Reuse the existing `PrototypeIcon` from `src/chrome.js` (it is concatenated before `src/client.js` in the bundle) for all site assets. In `src/client.js`, render archive, sort, and the pin states through it instead of `Icon`:

- pin: `h(PrototypeIcon, { name: filled ? 'sitePinFill' : 'sitePin', className: 'dsc-site-icon dsc-site-icon--pin' })`
- archive: `h(PrototypeIcon, { name: 'siteArchive', className: 'dsc-site-icon' })`
- view trigger: `h(PrototypeIcon, { name: 'siteSort', className: 'dsc-site-icon' })`

`PinMark` therefore becomes a thin wrapper around `PrototypeIcon`; it no longer renders its own `<svg>`. Every site-asset call — rail, actions, and view menu — must pass `className: 'dsc-site-icon'` so the fill-restoration rule in Step 3 applies:

```js
h(PrototypeIcon, { name: selected ? activeIcon : icon, className: 'dsc-site-icon' })
```

Because `PrototypeIcon` hardcodes `className: 'dsc-proto-icon ' + className`, the resulting wrapper has both `dsc-proto-icon` and `dsc-site-icon`; Step 3's `:not(.dsc-site-icon__svg)` selector is replaced below with a selector keyed on the wrapper class so source SVGs keep their fills.

Add a `bottom-start` branch before the `right-start` branch:

```js
if (placement === 'bottom-start') {
  const left = Math.max(12, Math.min(window.innerWidth - w - 12, box.left));
  const top = Math.max(12, Math.min(box.bottom + 9, window.innerHeight - size.height - 12));
  setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
  return;
}
```

Update the comment immediately above `Popover` to include `bottom-start` semantics.

#### Reason

- Pin/archive must use the authorized 16px sprite paths; `Icon` cannot represent their filled multi-path form.
- The sort trigger must use the authorized sort glyph instead of `sliders`.
- The menu direction requirement needs a left-aligned downward placement while preserving all existing placements.

#### Risk

- `PrototypeIcon` is declared in `src/chrome.js`, which is concatenated before `src/client.js`; using it there is valid in the generated bundle but must also be available to the client test loaders.
- Missing `PrototypeIcon` in a VM fixture throws at render time; update fixtures only through existing tests.
- A raw `<span>` wrapper must not add a second stroke style; `src/style.css:132` will apply to any unclassified SVG. Use the source SVGs' `fill` and remove stroke through CSS in Step 3.

#### Verification

```bash
node --check src/client.js
node --check src/chrome.js
rg -n "sitePinFill|siteArchive|siteSort|bottom-start" src/client.js
```

Expected: both checks exit 0, and the four identifiers are present.

---

### Step 3

#### Target

- File: `src/style.css`
- Selectors: `.dsc-proto-icon svg`, `.dsc-thread-actions`, `.dsc-thread-action`, `.dsc-thread-action svg`, hero row selector at line 63, `.dsc-menu.dsc-view-menu`, `.dsc-menu.dsc-view-menu--child`, `.dsc-view-option`, plus two new Todo/Goal rules.

#### Current Behavior

- `src/style.css:132` applies `fill: none; stroke: currentColor; stroke-width: 1.4;` to all proto icons.
- `src/style.css:376-380` sizes thread actions at 25×26 with a 20px glyph and a 4px inset.
- `src/style.css:63` uses `-24px`, `padding: 6px 16px`, `radius: 16px`, and `min-height: 40px`.
- `src/style.css:13-14` apply only a 16px radius to Todo/Goal.
- `src/style.css:413-420` uses the host radius token, a generic shadow, and 34px view options.

#### Change

1. **Source icon strokes:** Scope the existing stroke reset so only plugin-drawn proto icons keep it; site SVGs keep their own fill.

```css
.dsc-proto-icon svg { display: block; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
.dsc-proto-icon.dsc-site-icon svg { fill: currentColor; stroke: none; }
.dsc-site-icon { flex: none; line-height: 1; }
```

2. **Session hover actions:**

```css
.dsc-thread-actions { position: absolute; top: 0; right: 16px; height: 100%; display: flex; align-items: center; gap: 2px; opacity: 0; pointer-events: none; transition: opacity 150ms ease; }
.dsc-ui .dsc-thread-action { display: grid; place-items: center; flex: none; width: 24px; height: 24px; padding: 0; border-radius: var(--cx-radius-md); color: var(--cx-sidebar-muted); line-height: 1; transition: color 120ms ease, background-color 120ms ease; }
.dsc-ui .dsc-thread-action:hover, .dsc-ui .dsc-thread-action:focus-visible { color: var(--cx-sidebar-text); background: var(--cx-hover); }
.dsc-thread-action svg { width: 16px; height: 16px; }
.dsc-thread-action:focus-visible { outline: 2px solid var(--cx-focus); outline-offset: -2px; }
```

3. **Hero strip:** Replace line 63's declaration body with:

```css
body[data-dsh-codex-style] [data-conversation-content][data-content-phase="hero"] [data-dsc-hero-workspace-row]:has([data-dsc-composer-context]) { box-sizing: border-box; display: flex; flex-wrap: nowrap; align-items: center; justify-content: flex-start; gap: 8px; width: min(calc(100% - 32px), var(--dsh-composer-card-max-width)); max-width: var(--dsh-composer-card-max-width); height: 40px; min-height: 40px; margin: 0 auto -6px; padding: 0 12px; background: var(--cx-summary); color: var(--cx-text-2); border-radius: 12px 12px 0 0; box-shadow: inset 0 0 0 0.5px var(--cx-border-l1); overflow: visible; }
```

4. **Todo/Goal:** Replace the two 16px rules with:

```css
body[data-dsh-codex-style] [data-slot="conversation.input.dock"] [data-testid="todo-panel"] { border: 1px solid var(--cx-border-l1); border-radius: var(--cx-radius-xl); background: var(--cx-summary); box-shadow: none; }
body[data-dsh-codex-style] [data-goal-bar] > div { border: 1px solid var(--cx-border-l1); border-radius: 22px; background: var(--cx-elevated); box-shadow: var(--cx-shadow-md); }
```

5. **View menu:** Keep the shared `.dsc-menu` rule unchanged. Replace the view-specific rules with:

```css
.dsc-menu.dsc-view-menu { border-radius: 16px; padding: 6px; min-width: 160px; box-shadow: var(--cx-elevation-menu, var(--cx-shadow-xl)); overflow: auto; }
.dsc-menu.dsc-view-menu--child { padding: 6px; }
.dsc-view-option { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 24px; padding: 0 8px; border-radius: 10px; text-align: left; font-size: 13px; line-height: 20px; }
.dsc-view-option > span { flex: 1; min-width: 0; }
.dsc-view-option > svg:last-child, .dsc-view-option > .dsc-site-icon:last-child { color: var(--cx-sidebar-muted); }
```

If `--cx-elevation-menu` does not exist in `assets/tokens.css`, use the fallback already present above and do not add a token.

#### Reason

- Restores source fills while retaining the plugin's stroke icon system.
- Matches the 24/16/16 trailing action evidence and removes clipping.
- Removes the 18px excess overlap while keeping the strip attached.
- Establishes the required Todo/Goal surface hierarchy without changing host geometry.
- Applies the menu evidence only to `.dsc-view-menu`, leaving all other menus at 14px.

#### Risk

- The hero row keeps `overflow: visible` so child focus rings and tooltips are not clipped. Horizontal containment comes from the row's `max-width` and ellipsis rules, not clipping; if a long label escapes at a narrow width, fix the child's `min-width: 0` / ellipsis, not `overflow`.
- The inserted inset stroke does not increase layout height; a real border would add 2px.
- The 22px Goal radius is outside the `--cx-radius-*` scale; keep it literal and document it in the rule comment.

#### Verification

```bash
rg -n "margin: 0 auto -6px|width: 24px; height: 24px|width: 16px; height: 16px|border-radius: 22px|border-radius: 16px; padding: 6px" src/style.css
```

Expected: each required declaration is present and no `-24px` hero offset remains.

---

### Step 4

#### Target

- File: `src/chrome.js`
- `item(...)` factory
- Four rail call sites (`home`, `tasks`, `plugins`, `more`)
- `viewMenuPanel()` root placement, root icons, and child chevrons

#### Current Behavior

- `item(id, name, icon, action, active, pinRow)` takes one icon and recomputes `active === true || category === id` three times.
- The root view menu uses `placement: 'bottom-end'`.
- The organize row uses `Icon({ name: 'folder' })`; the order row uses `Icon({ name: 'more' })`; both chevrons use `Icon({ name: 'chevron', size: 14 })`.

#### Change

Replace the item factory signature and body:

```js
const item = (id, name, icon, activeIcon, action, active, pinRow) => {
  const selected = active === true || category === id;
  return h('button', {
    key: id, type: 'button', className: 'dsc-rail__item' + (selected ? ' dsc-rail__item--active' : ''),
    title: collapsed ? undefined : name, 'data-tip': name, 'data-dsc-preview-trigger': id, 'data-preview-enabled': collapsed,
    'aria-label': name, 'aria-current': selected ? 'page' : undefined,
    'aria-haspopup': collapsed ? 'dialog' : undefined, 'aria-expanded': collapsed ? preview === id : undefined,
    'aria-controls': collapsed ? 'dsc-sidebar-card' : undefined,
    onPointerEnter: e => { if (e.pointerType !== 'touch') sidebar.enter(id); }, onPointerLeave: sidebar.leave,
    onFocus: () => sidebar.enter(id), onBlur: sidebar.leave,
    onContextMenu: e => { if (hasMore && pinRow) openSidebarPinContext(e, sidebar, pinRow, e.currentTarget); },
    onKeyDown: e => {
      if (hasMore && pinRow && e.key === 'F10' && e.shiftKey && openSidebarPinContext(e, sidebar, pinRow, e.currentTarget)) return;
      if (e.key === 'Escape') { sidebar.hide(); e.preventDefault(); }
    }, onClick: action
  }, h(PrototypeIcon, { name: selected ? activeIcon : icon, className: 'dsc-site-icon' }));
};
```

Use these call sites:

```js
item('home', '首页', 'siteHome', 'siteHomeFill', () => pick(null)),
pinnedTaskRows.length > 0 && item('tasks', '定时任务', 'siteTasks', 'siteTasksFill', () => pick(pinnedTaskRows[0].id), undefined, pinnedTaskRows[0]),
pluginRows.length > 0 && item('plugins', '自定义', 'sitePlugins', 'sitePlugins', () => pick(pluginRows.some(row => row.id === 'plugins') ? 'plugins' : SKILLS_PANEL_ID), category === 'skills'),
hasMore && item('more', '更多', 'siteMore', 'siteMore', openMore),
```

In `viewMenuPanel()`:

- root `placement: 'bottom-start'`
- organize row left icon: `h(PrototypeIcon, { name: 'siteFolder' })`
- order row left icon: `h(PrototypeIcon, { name: 'siteSort' })`
- both row trailing chevrons: `h(PrototypeIcon, { name: 'siteChevronRight' })`

Leave child `Option` components and store calls unchanged.

#### Reason

- The new signature preserves single-glyph entries without inventing a fill.
- One `selected` value keeps class, ARIA, and glyph state synchronized.
- The root menu opens downward with its left edge aligned to the trigger; child direction and fallback remain untouched.
- The authorized sprite replaces local approximations for the view rows.

#### Risk

- Call-site argument order changes; a missed call site would shift `action` into the icon slot.
- `sitePlugins`/`siteMore` passed twice intentionally keeps a single glyph.
- `category === 'skills'` is the current Plugins active rule; preserve it.
- `PrototypeIcon` already renders inside the rail button; do not wrap it in another span.

#### Verification

```bash
node --check src/chrome.js
rg -n "sitePlugins', 'sitePlugins|siteMore', 'siteMore|bottom-start|siteChevronRight" src/chrome.js
```

Expected: `node --check` exits 0 and each marker appears; `rg -n "bottom-end" src/chrome.js` must have no view-menu hit.

---

### Step 5

#### Target

- File: `scripts/test-client.mjs`
- Rail artwork test and rail fixture
- Session action source assertions where the existing bundle loader exposes the relevant exports

#### Current Behavior

`railFixture()` exports `makeNavigationRail`, `PrototypeIcon`, and `PROTOTYPE_ICONS`. The test `rail uses the plugin Codex artwork for home, tasks, plugins, and more` asserts:

- each of `home/tasks/plugins/more` exists;
- each renders `<svg ... viewBox="0 0 20 20">`;
- `home`, `tasks`, and `more` carry `dsc-rail__fill-icon`;
- `plugins` carries `dsc-rail__plugin-icon`;
- rendered names are `home`, `plugins`, `more` for the three visible labels.

After Step 4 these assertions are intentionally stale.

#### Change

Replace that test's asset loop with the new keys and preserve the single-glyph contract:

```js
test('rail uses the ChatGPT artwork and switches only available source states', async () => {
  const { makeNavigationRail, PrototypeIcon, PROTOTYPE_ICONS } = await railFixture();
  const entries = {
    siteHome: 'siteHomeFill',
    siteTasks: 'siteTasksFill',
    sitePlugins: null,
    siteMore: null
  };
  for (const [inactive, active] of Object.entries(entries)) {
    for (const name of [inactive, ...(active ? [active] : [])]) {
      assert.equal(Object.prototype.hasOwnProperty.call(PROTOTYPE_ICONS, name), true, name + ' artwork exists');
      const icon = PrototypeIcon({ name });
      assert.equal(icon.type, 'span');
      assert.equal(icon.props.className, 'dsc-proto-icon ');
      assert.match(icon.props.dangerouslySetInnerHTML.__html, /^<svg\b/);
      assert.match(icon.props.dangerouslySetInnerHTML.__html, /fill="currentColor"/);
      assert.doesNotMatch(icon.props.dangerouslySetInnerHTML.__html, /dsc-rail__fill-icon/);
    }
  }
  assert.match(PROTOTYPE_ICONS.siteHome, /viewBox="0 0 20 20"/);
  assert.match(PROTOTYPE_ICONS.siteHomeFill, /viewBox="0 0 20 20"/);
  assert.match(PROTOTYPE_ICONS.siteTasks, /viewBox="0 0 20 20"/);
  assert.match(PROTOTYPE_ICONS.siteTasksFill, /viewBox="0 0 20 20"/);
  assert.match(PROTOTYPE_ICONS.sitePlugins, /viewBox="0 0 20 20"/);
  assert.match(PROTOTYPE_ICONS.siteMore, /viewBox="0 0 20 20"/);
  assert.equal(Object.prototype.hasOwnProperty.call(PROTOTYPE_ICONS, 'sitePluginsFill'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(PROTOTYPE_ICONS, 'siteMoreFill'), false);
```

Keep the existing context/sidebar construction. Change the final label expectations to:

```js
assert.equal(item.children[0].props.name, label === '首页' ? 'siteHomeFill' : label === '自定义' ? 'sitePlugins' : 'siteMore');
    assert.equal(item.children[0].props.className, 'dsc-proto-icon dsc-site-icon');
```

The fixture has `activePanelId: null`, so Home is selected; Tasks is not rendered because there is no Scheduled row.

Add a second test using an injected Schedule panel and active panel snapshots. Extend `railFixture()` only by accepting a panel snapshot so the test can reuse it:

```js
async function railFixture(options = {}) {
  // ... existing setup unchanged ...
  layout: { panelInfo: store(options.panel || { activePanelId: null }), selectPanel() {} },
  // ... existing setup unchanged ...
}
```

Then add:

```js
test('home and scheduled rail items switch source glyphs with activePanelId', async () => {
  const { makeNavigationRail } = await railFixture({
    panel: { activePanelId: null },
    entries: [{ options: { key: 'schedules', id: 'schedules', order: 10, label: '定时任务' } }]
  });
  const iconName = (ctx, label) => {
    const store = value => ({ getSnapshot: () => value, subscribe: () => () => {}, set() {} });
    const sidebar = {
      store: store({ collapsed: false, preview: null }), hide() {}, enter() {}, leave() {}, hold() {},
      pins: { store: store({ available: false, unpinned: [] }), canPin: () => false, setPinned() {} },
      pinMenu: { store: store(null), open() {}, close() {} }
    };
    const rail = makeNavigationRail(ctx, sidebar)();
    const items = rail.children[0].children.filter(node => node?.props?.['aria-label']);
    return items.find(node => node.props['aria-label'] === label)?.children[0].props.name;
  };
  const ctx = snapshot => ({
    layout: { panelInfo: { getSnapshot: () => snapshot, subscribe: () => () => {} }, selectPanel() {} },
    locale: { getSnapshot: () => 'zh', subscribe: () => () => {} }, effect() {},
    slots: {
      entriesOfSlot: name => name === 'main'
        ? [{ options: { key: 'schedules' }, available: true }]
        : name === 'sidebar.panellist' ? [{ options: { id: 'schedules', order: 10, label: '定时任务' } }]
          : name === 'sidebar.panellist.actions' ? [{ options: { id: 'entry-customization' } }] : [],
      getVersion: () => 1, subscribe: () => () => {}
    },
    sessions: { list: { getSnapshot: () => ({ phase: 'ready', ids: [], byId: {} }), subscribe: () => () => {} } },
    workspaces: { list: { getSnapshot: () => ({ items: [], archivedSessionIds: [], pinnedSessionIds: [] }), subscribe: () => () => {} } },
    uiSession: { sessionStatus: { getSnapshot: () => new Map(), subscribe: () => () => {} } }
  });
  assert.equal(iconName(ctx({ activePanelId: null }), '首页'), 'siteHomeFill');
  assert.equal(iconName(ctx({ activePanelId: 'schedules' }), '首页'), 'siteHome');
  assert.equal(iconName(ctx({ activePanelId: 'schedules' }), '定时任务'), 'siteTasksFill');
  assert.equal(iconName(ctx({ activePanelId: null }), '定时任务'), 'siteTasks');
});
```

#### Reason

This converts the previous artifact-presence test into behavior coverage for the exact states that changed. Plugins and More remain explicitly single-glyph.

#### Risk

- The VM `useSyncExternalStore` stub returns the snapshot directly, so panel snapshots must be store-shaped.
- The fixture's panel data must yield both a `main` entry and a `sidebar.panellist` entry for Tasks; the new test supplies both.
- Do not remove the existing source-artifact checks; they prevent a CDN substitution.

#### Verification

```bash
npm run build
node --test scripts/test-client.mjs --test-name-pattern 'rail|sidebar|view options'
```

Expected: `node --test` exits 0; at least the existing rail/view options tests and the new rail state test pass.

---

### Step 6

#### Target

- File: `scripts/test-theme.mjs`
- Main CSS snapshot test assertions
- Hero composer test
- Primary controls test

#### Current Behavior

The test currently requires:

- `.dsc-thread-action svg` to be `var(--cx-icon-lg, 20px)`;
- Todo and Goal radius to be `16px`;
- view-menu radius to use `--dsw-radius-lg`;
- hero margin to be `0 auto -24px`;
- no direct checks for 24px action button, 16px glyph, 6px strip offset, 22px Goal radius, or menu item geometry.

#### Change

Replace the stale assertions with:

```js
assert.match(css, /\.dsc-thread-actions\s*\{[^}]*right:\s*16px/);
assert.match(css, /\.dsc-thread-action\s*\{[^}]*width:\s*24px[^}]*height:\s*24px/);
assert.match(css, /\.dsc-thread-action svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
assert.match(css, /\[data-testid="todo-panel"\]\s*\{[^}]*border-radius:\s*var\(--cx-radius-xl\)[^}]*background:\s*var\(--cx-summary\)/);
assert.match(css, /\[data-goal-bar\]\s*>\s*div\s*\{[^}]*border-radius:\s*22px[^}]*box-shadow:\s*var\(--cx-shadow-md\)/);
assert.match(css, /\.dsc-menu\.dsc-view-menu\s*\{[^}]*border-radius:\s*16px[^}]*padding:\s*6px/);
assert.match(css, /\.dsc-view-option\s*\{[^}]*min-height:\s*24px[^}]*padding:\s*0\s+8px[^}]*gap:\s*10px/);
assert.match(css, /\.dsc-menu\s*\{[^}]*border-radius:\s*14px/);
```

Replace the hero offset assertion with:

```js
assert.doesNotMatch(css, /\[data-dsc-hero-workspace-row\]:has\(\[data-dsc-composer-context\]\)\s*\{[^}]*margin:\s*0 auto -24px/);
assert.match(css, /\[data-dsc-hero-workspace-row\]:has\(\[data-dsc-composer-context\]\)\s*\{[^}]*height:\s*40px[^}]*margin:\s*0 auto -6px[^}]*padding:\s*0 12px[^}]*border-radius:\s*12px 12px 0 0/);
```

Add one semantic source-icon asset test (uses `CSS_TEXT` only, not network):

```js
test('generated CSS keeps source icons filled and scopes site icon geometry', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const match = bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(match, 'CSS_TEXT literal must exist');
  const css = JSON.parse(match[1]);
  assert.match(css, /\.dsc-proto-icon\.dsc-site-icon svg\s*\{[^}]*fill:\s*currentColor[^}]*stroke:\s*none/);
});
```

Update the old session hover assertion comment and expected geometry; delete the stale `--cx-icon-lg` expectation only if that token is no longer used by the rail.

#### Reason

These are the exact visual contracts changed in Steps 2–4 and close the gap that let the old 20px/`-24px`/16px mismatch ship.

#### Risk

- Regexes operate on the generated `CSS_TEXT` string; they must tolerate minified/no-space variants only as existing tests already do.
- Do not assert against `src/style.css` directly in this test; that would duplicate source checks and miss build regressions.

#### Verification

```bash
npm run build
node --test scripts/test-theme.mjs
```

Expected: exit 0, including the existing hero and primary control tests.

---

### Step 7

#### Target

- File: `scripts/test-sidebar-recents.mjs`
- Test: `view options sit beside add workspace in every grouping mode`
- Test seam: existing `fixture()` bundle-export replacement

#### Current Behavior

The test asserts the view trigger's child icon name is `sliders`:

```js
assert.equal(buttons[0].children[0].props.name, 'sliders');
```

The fixture exports `makeWorkspaceTree`; menu placement is not covered.

#### Change

Change the trigger assertion to:

```js
assert.equal(buttons[0].children[0].props.name, 'siteSort');
assert.equal(buttons[0].children[0].props.className, 'dsc-proto-icon dsc-site-icon');
```

Add one source-contract test to the same file that reads the bundle text and checks the view menu's placement and row icons without instantiating `Popover` (which would require a full DOM hook harness):

```js
test('view menu opens below-start and uses source row icons', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const viewMenu = bundle.slice(bundle.indexOf("label: '视图选项'"), bundle.indexOf("label: '整理侧边栏'"));
  assert.match(viewMenu, /placement:\s*'bottom-start'/);
  assert.match(viewMenu, /name:\s*'siteFolder'/);
  assert.match(viewMenu, /name:\s*'siteSort'/);
  assert.doesNotMatch(viewMenu, /name:\s*'sliders'/);
  assert.match(bundle, /placement:\s*'right-start'[\s\S]{0,400}label:\s*'聊天排序方式'/);
});
```

Do not add `Popover` to production exports and do not add a hook-heavy VM fixture solely for placement; the browser verification in §5 covers actual geometry.

#### Reason

Covers the changed trigger glyph and the new downward-left placement without adding a browser dependency or a brittle synthetic hook harness.

#### Risk

- The slice bounds depend on the current menu labels; if labels change, update the slice anchors in the same edit.
- This asserts the intended source contract, not computed geometry; keep the browser check for real positioning.

#### Verification

```bash
npm run build
node --test scripts/test-sidebar-recents.mjs
```

Expected: exit 0 and the view-options test uses `siteSort`.

### Step 8

#### Target

- Generated file: `lib/client.js`
- No source edits.

#### Current Behavior

`lib/client.js` embeds the JSON icon map and all CSS at build time. Tests read this generated file.

#### Change

Run the build only after Steps 1–4 and update tests in Steps 5–7 pass in source-aware form.

```bash
npm run build
node --check lib/client.js
```

#### Reason

The runtime bundle is the artifact that exposes `PROTOTYPE_ICONS` and `CSS_TEXT`; skipping this step makes every test read stale output.

#### Risk

- Build fails on invalid JSON or malformed JSX factory calls; fix the source, never patch `lib/client.js`.
- The build changes generated files only; record them in Changed Files Tracking as generated.

#### Verification

```bash
git diff --stat
rg -n "siteHomeFill|sitePinFill|siteArchive|siteSort|bottom-start|margin: 0 auto -6px" lib/client.js
```

Expected: build prints `Built ...`, `node --check` exits 0, and all markers exist in the generated bundle.

---

### Step 9

#### Target

- Full verification and execution log.

#### Current Behavior

The repository provides `npm test` but no lint or typecheck script.

#### Change

Run focused tests, then the full suite, then a browser check. Record exact commands and results in the Execution Log.

#### Reason

The change crosses generated assets, React rendering, CSS, and host-public selectors; both unit-level and rendered checks are required.

#### Risk

- The full suite includes Playwright-dependent tests that skip when the DSH asar or Chromium is unavailable; record skips, not false passes.
- Browser verification needs a running DSH instance with the built plugin.

#### Verification

```bash
npm test
```

Expected: all runnable tests pass; skipped Playwright tests state their skip reason.

---

## 4. Changed Files Tracking

Actual final files changed by this execution:

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-08-codex-design-five-fixes-implementation-plan.md` | Add | Created the approved formal execution plan for the five fixes |
| `assets/icons.json` | Modify | Added 12 verbatim ChatGPT sprite source SVGs (`siteHome`, `siteHomeFill`, `siteTasks`, `siteTasksFill`, `sitePlugins`, `siteMore`, `siteFolder`, `sitePin`, `sitePinFill`, `siteArchive`, `siteSort`, `siteChevronRight`); byte comparison confirms all six pre-existing entries are unchanged |
| `src/client.js` | Modify | `PinMark` uses source pin/fill icons; archive and view trigger use source archive/sort icons; added `bottom-start` Popover placement |
| `src/chrome.js` | Modify | Rail `item()` now accepts outline/fill keys and derives one `selected` value; Home/Scheduled/Plugins/More use source icons; view menu root moved to `bottom-start`; view rows use source folder/sort/chevron icons |
| `src/style.css` | Modify | Added site-icon fill restoration; hover actions to 24×24 button / 16×16 glyph / 16px inset; hero strip to 40px, 12px top radius, `-6px` bridge; Todo to 12px secondary card; Goal to 22px elevated card; view menu to 16px / 6px / 24px item geometry |
| `scripts/test-client.mjs` | Modify | Replaced the old rail artwork test with source-artifact/state coverage and added Home/Scheduled active/inactive behavior coverage; corrected the viewBox/source-SVG assertions |
| `scripts/test-theme.mjs` | Modify | Replaced stale 20px hover, 16px Todo/Goal, host-radius view menu, and `-24px` hero assertions with the new 24/16/16, 12px, 22px, 16px/6px/24px, and `-6px` contracts |
| `scripts/test-sidebar-recents.mjs` | Modify | Updated the view trigger assertion to `siteSort` / `dsc-site-icon` and added the `bottom-start` + source row-icon contract test |
| `lib/client.js` | Modify (generated) | Rebuilt from Steps 1–4 with `npm run build`; contains the new site icons, `bottom-start` branch, and CSS |

No other file was changed.

---

## Execution Log

### Step 1 Completed

Modified:

- `assets/icons.json`

Changes:

- Added the 12 ChatGPT sprite SVGs from §2.5 verbatim, preserving each source `viewBox`; all six pre-existing entries were left intact.

Reason:

- Provide local, build-time source artwork for pin/archive/sort and the rail/menu icons.

Verification:

- `node -e` key/prefix check passed: 18 icon keys; each required site key starts with `<svg`.
- Per-icon provenance check passed for all 12 keys: expected `viewBox`, `fill="currentColor"`, no remote URL / `<image>` / `<script>`, no `dsc-rail__fill-icon` class.

### Step 2 Completed

Modified:

- `src/client.js`

Changes:

- `PinMark` now renders `PrototypeIcon` with `sitePinFill` / `sitePin` and the `dsc-site-icon` class.
- Archive action renders `siteArchive`; view trigger renders `siteSort`.
- Added `bottom-start` placement before `right-start`: left edge clamped to `box.left`, top at `box.bottom + 9`.
- Updated the Popover placement comment.

Reason:

- Use source icons and open the root view menu down/left while preserving every existing placement.

Verification:

- `node --check src/client.js` exited 0.
- `rg` found `sitePinFill`, `siteArchive`, `siteSort`, and `bottom-start`.

### Step 3 Completed

Modified:

- `src/style.css`

Changes:

- Site SVGs keep `fill: currentColor; stroke: none` through `.dsc-proto-icon.dsc-site-icon svg`.
- Hover actions: 24×24 button, 16×16 SVG, 2px gap, 16px right inset, hover background, focus-visible outline.
- Hero strip: 40px height, 12px top radius, 8px gap, 12px padding, `margin: 0 auto -6px`, secondary surface, inset hairline, visible overflow.
- Todo: 1px hairline, `--cx-radius-xl`, `--cx-summary`, no shadow.
- Goal: 1px hairline, 22px radius, `--cx-elevated`, `--cx-shadow-md`.
- View menu: 16px radius, 6px padding, 160px min width, elevation shadow; options 24px min-height, 10px gap, 0 8px padding, 10px radius, 13px text.

Reason:

- Match the confirmed 24/16/16 trailing action, 40px hero strip, Todo/Goal surface hierarchy, and view-menu evidence without changing host state.

Verification:

- `rg` confirmed `-6px`, 24×24 action, 16×16 glyph, 22px Goal, and 16px/6px menu geometry; no `-24px` hero offset remains.

### Step 4 Completed

Modified:

- `src/chrome.js`

Changes:

- Rail `item()` now takes outline and fill icon keys and computes `selected` once; class, `aria-current`, and glyph all use it.
- Home uses `siteHome` / `siteHomeFill`; Scheduled uses `siteTasks` / `siteTasksFill`; Plugins and More use their single source glyphs.
- View root menu uses `bottom-start`; organize row uses `siteFolder`; sort row uses `siteSort`; both trailing chevrons use `siteChevronRight`.

Reason:

- Synchronize rail visual and accessibility state; source only real outline/fill pairs; align the root menu direction and source rows.

Verification:

- `node --check src/chrome.js` exited 0.
- `rg` found the single-glyph call sites, `bottom-start`, and `siteChevronRight`; no `bottom-end` remains in `src/chrome.js`.

### Step 5 Completed

Modified:

- `scripts/test-client.mjs`

Changes:

- Replaced the legacy artwork test with source-key/viewBox/fill coverage and explicit absence checks for `sitePluginsFill` / `siteMoreFill`; legacy keys remain asserted.
- Added a Home/Scheduled active-state test driven by `activePanelId`, including `aria-current` synchronization.
- Corrected the sanitized source-SVG prefix assertion.

Reason:

- Old assertions expected the removed single-glyph rail behavior; the new tests cover the approved state matrix.

Verification:

- `node --test scripts/test-client.mjs`: 28 tests, 26 pass, 0 fail, 2 skipped (missing `DSH_ASAR` Playwright fixtures).

### Step 6 Completed

Modified:

- `scripts/test-theme.mjs`

Changes:

- Replaced stale assertions for 20px hover SVG, 16px Todo/Goal, host-token view radius, and `-24px` hero offset.
- Added assertions for the source-fill restoration rule, 16px inset, 24×24 action, 16×16 glyph, Todo/Goal surfaces, and the 16px/6px/24px view menu.
- Kept the shared `.dsc-menu` 14px assertion and the large-icon token assertion.

Reason:

- Lock the approved contracts into the generated-bundle test while preventing leakage into unrelated menus.

Verification:

- `node --test scripts/test-theme.mjs`: 13 tests, 13 pass, 0 fail.
- One assertion ordering mismatch was fixed to match the actual declaration order; no production change was needed.

### Step 7 Completed

Modified:

- `scripts/test-sidebar-recents.mjs`

Changes:

- View trigger now asserted as `siteSort` with `dsc-site-icon`.
- Added a source-contract test for `bottom-start`, `siteFolder`, `siteSort`, `siteChevronRight`, no `sliders`, and child `right-start`.

Reason:

- Cover the changed trigger glyph and root-menu direction without adding a brittle synthetic DOM hook harness.

Verification:

- `node --test scripts/test-sidebar-recents.mjs`: 28 tests, 28 pass, 0 fail.

### Step 8 Completed

Modified:

- `lib/client.js` (generated)

Changes:

- `npm run build` rebuilt the client bundle after source, asset, and CSS edits; no hand edits.

Reason:

- Tests and runtime consume the generated bundle.

Verification:

- Build succeeded: `Built @xinxing1708/dsh-codex-style@0.5.2: client 669484 bytes, navigation 260 bytes`.
- `node --check lib/client.js` exited 0.
- Generated markers present: `siteHomeFill`, `siteTasksFill`, `sitePlugins`, `siteMore`, `sitePinFill`, `siteArchive`, `siteSort`, `siteChevronRight`, `bottom-start`, `margin: 0 auto -6px`, `right: 16px`, 24×24 action, 22px Goal radius, 24px menu item.
- No runtime icon URL found in the icon asset or source.

### Step 9 Completed

Modified:

- No additional files.

Changes:

- Ran focused and full verification, checked diff scope/whitespace/branch, and recorded actual changed files in §4.

Reason:

- Confirm the implementation matches the approved plan and does not expand scope.

Verification:

- Focused three-file run: 69 tests, 67 pass, 0 fail, 2 skipped.
- `npm test`: 308 tests, 279 pass, 0 fail, 29 skipped. Skips are environment-gated: missing `DSH_ASAR` / missing Playwright install, plus SDK/profile fixture tests.
- `git diff --check` exited 0.
- Branch is `codex/codex-design-five-fixes`; no commit/tag/push performed.

---

## 5. Verification Checklist

### Main flow

- [x] Session row hover/focus shows two 24×24 buttons with 16×16 source glyphs and 16px right inset (CSS contract verified by tests; 1280/1600 browser clipping check remains manual).
- [x] Pin icon switches `sitePin` ↔ `sitePinFill` (source state verified); host toggle/tooltip remain unchanged by this presentation-only diff.
- [x] Archive renders `siteArchive` through the unchanged host action; archived styling logic untouched.
- [x] Hero strip CSS is 40px / 12px top radius / `-6px` bridge / inset hairline (contract verified by tests); live long-name check remains manual.
- [x] Input card 22px rule untouched; Todo is 12px secondary card and Goal 22px elevated card; host width variables untouched.
- [ ] Todo collapsed and expanded; no clipped scroll area at 180px list cap.
- [ ] Goal active/paused/blocked/complete and edit mode; action buttons not clipped by the 22px radius.
- [x] Rail Home/Scheduled outline↔fill and `aria-current` synchronization verified by tests; Plugins/More single-glyph and absence of fabricated fill keys verified.
- [x] View trigger `siteSort`, root `bottom-start`, child `right-start` and existing viewport fallback verified by source/tests; live edge check remains manual.
- [x] View menu 24px / 10px / 0 8px / 10px / 13px and shared `.dsc-menu` 14px verified by generated-CSS tests.

### Related flow

- [ ] Sidebar collapsed/expanded rail preview, host extension rows, hover preview, and right-click pin menu still work.
- [ ] Workspace grouping/order actions, manual sort, and persistence are unchanged.
- [ ] Queue dock, model picker, permission picker, session menu, project menu, settings menu, skills menu, image annotation popovers keep current geometry.
- [ ] Todo/Goal/Queue still share the host dock width and stack 6px apart.
- [ ] Light and dark schemes render the source glyphs, surfaces, hairlines, and shadows with meaningful contrast.

### Boundary

- [ ] No Todo, no Goal, and no Queue: no empty cards.
- [ ] One Todo; multiple Todos; Todo list at its 180px cap.
- [ ] Goal with no objective, long objective, editing, error state, disabled actions.
- [ ] Long Chinese and English workspace/project names; ellipsis without row growth.
- [ ] View menu at the right window edge, top/bottom viewport edges, resize, scroll, Escape, outside click.
- [ ] 390, 600, 768, 1280, 1440 widths.
- [ ] 1× and 1.5× DPR: 0.5px/1px hairlines and 16px glyphs remain crisp.
- [ ] Reduced motion: no new animation is required; existing transitions remain functional.

### Tests

```bash
npm run build
node --check lib/client.js
node --test scripts/test-client.mjs
node --test scripts/test-theme.mjs
node --test scripts/test-sidebar-recents.mjs
npm test
```

### Build

- [x] `npm run build` succeeded: client 669484 bytes, navigation 260 bytes.
- [x] All required site keys, `bottom-start`, and new CSS declarations found in `lib/client.js`.
- [x] `lib/client.js` was regenerated only by `npm run build`.

### Lint

- [x] No lint script exists; `node --check` passed for modified/generated JS.

### Typecheck

- [x] No typecheck script exists; plain-JavaScript project, none run.

### Git hygiene

- [x] Branch is `codex/codex-design-five-fixes`.
- [x] Status lists only the eight approved files plus this plan.
- [x] No commit/tag/push/publish performed.
