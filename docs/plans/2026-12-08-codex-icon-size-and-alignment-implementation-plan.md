# Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the plugin's large icon buttons and the conversation-header workspace glyph render at the confirmed Codex large-icon size of 20px, while keeping small chevrons, status icons, composer controls, and unrelated icon systems unchanged.

**Architecture:** This is a presentation-only change. The plugin already centralizes shared CSS in `src/style.css`, header CSS in `src/header.css`, design tokens in `assets/tokens.css`, and generated runtime CSS in `lib/client.js`. The change adds one semantic 20px icon token, applies it only to the identified large-icon selectors, and extends the existing generated-bundle CSS assertions.

**Tech Stack:** CSS (`assets/tokens.css`, `src/header.css`, `src/style.css`), JavaScript client bundle (`src/client.js` / `src/chrome.js` for markup, `lib/client.js` generated), Node test runner (`node --test`), and the existing Playwright/Chromium fixture used by `scripts/test-client.mjs`.

## Global Constraints

- Only the files listed in section 4 may be modified. Any additional file requires a documented Plan Adjustment and approval before editing.
- Do not modify DSH host source, `src/client.js`, `src/chrome.js`, `src/header.js`, `src/body.js`, `cordis.patch.yml`, `package.json`, locale files, or generated release archives.
- Do not change slot ownership, navigation state, workspace selection, model selection, permission behavior, or host callbacks.
- Do not globally resize every `.dsc-ui svg`. Small chevrons, checkmarks, spinners, status icons, composer send/stop icons, and image-annotation tools must keep their current sizes.
- `lib/client.js` is generated: edit `src/*` and `assets/*`, then run `npm run build`; never hand-edit `lib/client.js`.
- Preserve the header's existing 22×22 workspace-mark container, title `font-weight: 600`, left alignment, grid tracks, gaps, and vertical `align-items: center` rules.
- Do not change colors, hover states, light/dark themes, tooltips, menus, or ARIA attributes.
- The current working tree already contains unrelated uncommitted changes in `src/body.css`, `scripts/test-body-reasoning.mjs`, and generated `lib/client.js` from concurrent work. They are out of scope. Do not include them in this task's final Changed Files Tracking, and do not overwrite them.
- The confirmed requirement is "large Codex icon buttons are 20px", not "every SVG in the application is 20px". The original Codex CSS confirms `--control-icon-size-lg: 1.25rem`, but that token only maps to `--button-icon-size` for `2xl/3xl` or explicit `data-icon-size=lg` buttons; normal `sm/md` buttons remain 16/18px.

---

## 1. Goal

### Modification goal

1. Add a reusable plugin token for the confirmed large-icon size: `--cx-icon-lg: 20px`.
2. Change the conversation-header workspace glyph from 18px to 20px while keeping its 22×22 container and its existing vertical centering.
3. Make the identified large icon-button surfaces and host extension navigation glyphs use the 20px token.
4. Add generated-bundle regression assertions so the 20px header glyph and large-icon selectors cannot silently regress.
5. Rebuild `lib/client.js` and verify the generated `CSS_TEXT` and `HEADER_CSS_TEXT`.

### Not included

- No change to small icon sizes: model chevrons, reasoning reset, send/stop, session status, archive actions, menu checkmarks, image-annotation tools, or body-process chevrons.
- No change to `assets/icons.json` artwork or viewBoxes.
- No change to icon colors, opacity, hover/active states, tooltips, or dark/light theme rules.
- No change to header grid tracks, title font size/weight, leading gap, right-side seats, or view-switch geometry.
- No change to React component structure, state ownership, host slots, or callbacks.
- No new dependency, loader, network request, or runtime abstraction.
- No version bump, CHANGELOG entry, README change, package repackaging, profile installation, or commit.

### Success criteria

- In the conversation header, `.dsc-workspace-mark` remains 22×22 and its inner SVG computes to 20×20.
- The header workspace icon and title text remain vertically centered within 1 CSS px in both light and dark themes.
- `.dsc-icon-button > svg` computes to 20×20 in the shared plugin icon-button surfaces.
- `[data-dsc-extension-glyph] svg` computes to 20×20 and does not overflow its 36×36 host navigation row.
- Small controls retain their existing sizes: `.dsc-model-trigger svg` remains 12px, composer send/stop SVG remains 14px, `.dsc-thread-action svg` remains `1em`, and body-process icons remain 16/12px.
- `npm run build` succeeds and generated `CSS_TEXT`/`HEADER_CSS_TEXT` contain the new token and selectors.
- `node --check lib/client.js`, `node --test scripts/test-theme.mjs`, `node --test scripts/test-client.mjs`, and `npm test` complete with no new failure caused by this change.
- No new lint/typecheck requirement is introduced; this project has no lint or typecheck script.

---

## 2. Current Understanding

### 2.1 Current call chain and ownership

```text
scripts/build.mjs
├─ assets/tokens.css                    -> merged into CSS_TEXT
├─ assets/chrome.css                    -> merged into CSS_TEXT
└─ src/style.css                        -> merged into CSS_TEXT
   └─ injected by src/client.js:1471

src/header.js
└─ HEADER_CSS_TEXT                      -> injected by mountCodexHeader()
   └─ src/header.css

src/chrome.js
├─ makeNavigationRail()                 -> PrototypeIcon(name)
│  └─ assets/icons.json                 -> PROTOTYPE_ICONS
├─ useNativeExtensionNavigation()       -> marks host glyph as [data-dsc-extension-glyph]
└─ makeCollapsedNewChat()               -> .dsc-workspace-mark + Icon(folder)
```

### 2.2 Current header implementation

`src/header.css` currently contains:

```css
[data-dsc-conversation-header] {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) 120px 28px;
  align-items: center;
  gap: 4px 8px;
  min-height: 44px;
  padding: 6px 14px;
}

[data-conversation-header-leading] {
  grid-area: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 2px;
}

[data-dsc-header-title-row] {
  grid-area: 1 / 2;
  display: flex;
  align-items: center;
  justify-content: flex-start;
}

[data-dsc-header-title-cluster] {
  display: flex;
  align-items: center;
  flex: 1;
}

[data-conversation-header-leading] .dsc-workspace-mark {
  width: 22px;
  height: 22px;
}

[data-conversation-header-leading] .dsc-workspace-mark svg {
  width: 18px;
  height: 18px;
}
```

The icon and title already share a vertical axis through the flex/grid `align-items: center` declarations. The mismatch is the 18px SVG visual size.

### 2.3 Current shared icon-button implementation

`src/style.css` currently has:

```css
.dsc-proto-icon { display: inline-flex; align-items: center; justify-content: center; flex: none; line-height: 1; }
.dsc-proto-icon svg { display: block; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
.dsc-proto-icon svg:is(.dsc-rail__fill-icon, .dsc-rail__plugin-icon) { fill: currentColor; stroke: none; }

body[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-glyph] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}
body[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-glyph] svg {
  display: block;
  max-width: 20px;
  max-height: 20px;
}

.dsc-icon-button { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 7px; color: var(--cx-text-2); }
```

The main rail artwork already has `width="20" height="20"` in `assets/icons.json` for home/tasks/plugins/more. Other `Icon` call sites default to 16px and some explicitly pass 11/12/14/15/16/18px. Therefore a blanket `.dsc-ui svg { width: 20px; height: 20px; }` would be incorrect.

### 2.4 Confirmed original Codex semantics

The local original Codex app asset contains:

```css
--control-icon-size-sm: 1rem;
--control-icon-size-md: 1.125rem;
--control-icon-size-lg: 1.25rem;
```

The `Button` component maps `--button-icon-size` to `--control-icon-size-lg` only for large button sizes (`2xl`/`3xl`) or explicit `data-icon-size=lg`. Normal `sm`/`md` buttons use 18px. The screenshot's `1.25rem` is therefore a large-button icon token, not a universal SVG override.

### 2.5 Confirmed affected areas

- `assets/tokens.css`: add the 20px semantic token.
- `src/header.css`: header workspace SVG.
- `src/style.css`: shared large icon-button surface and extension navigation glyph.
- `scripts/test-theme.mjs`: generated-bundle assertions for the token and selectors.
- `lib/client.js`: generated output only.

### 2.6 Current workspace state and execution precondition

The working tree currently contains these relevant uncommitted changes from earlier work:

```text
assets/tokens.css       (icon token already added)
src/header.css          (header SVG already changed to var(--cx-icon-lg, 20px))
lib/client.js           (regenerated; may include unrelated body changes)
scripts/test-theme.mjs  (may contain unrelated concurrent changes)
src/body.css            (unrelated concurrent change)
scripts/test-body-reasoning.mjs (unrelated concurrent change)
```

Before Coding, the executor must establish a clean task boundary:

1. Preserve the existing unrelated `src/body.css` and `scripts/test-body-reasoning.mjs` changes.
2. Ensure `lib/client.js` is regenerated only from the intended source state, or isolate this task in a worktree so concurrent body changes are not bundled into this task's generated artifact.
3. Do not revert or overwrite unrelated changes.
4. If isolation is not possible, pause and report a Plan Conflict before continuing.

---

## 3. Implementation Steps

### Step 1

#### Target

- File: `assets/tokens.css`
- Section: design tokens, immediately after the existing `字号 / 行高` block and before `字重`

#### Current Behavior

There is no semantic icon-size token. Icon sizes are written directly in multiple selectors and SVG attributes.

#### Change

Insert exactly:

```css
  /* ---- 图标尺寸 ---- */
  --cx-icon-sm: 16px;
  --cx-icon-md: 18px;
  --cx-icon-lg: 20px; /* 对齐 Codex --control-icon-size-lg: 1.25rem */
```

The surrounding block must remain:

```css
  --cx-leading-md: 24px;
  --cx-leading-lg: 28px;

  /* ---- 图标尺寸 ---- */
  --cx-icon-sm: 16px;
  --cx-icon-md: 18px;
  --cx-icon-lg: 20px; /* 对齐 Codex --control-icon-size-lg: 1.25rem */

  /* ---- 字重 ---- */
```

#### Reason

A semantic token expresses the confirmed Codex large-icon size once and lets the header and button rules use the same value without scattering magic numbers.

#### Risk

- A malformed CSS declaration could invalidate the rest of the token block.
- Adding tokens that are not actually used would be dead code; Steps 2 and 3 must consume `--cx-icon-lg`.

#### Verification

```bash
rg -n -- "--cx-icon-(sm|md|lg)" assets/tokens.css
```

Expected: three declarations, including `--cx-icon-lg: 20px;`.

Also run:

```bash
node --test --test-name-pattern="primary controls, hover icons, and header title ship in the generated bundle" scripts/test-theme.mjs
```

Expected: the existing test passes before the new assertions are added.

---

### Step 2

#### Target

- File: `src/header.css`
- Selector: `[data-conversation-header-leading] .dsc-workspace-mark svg`
- Component: `ConversationHeaderLeading` / `.dsc-workspace-mark` in `src/chrome.js:875-882`

#### Current Behavior

The workspace-mark container is 22×22 and the inner SVG is hard-coded to 18×18:

```css
[data-conversation-header-leading] .dsc-workspace-mark { width: 22px; height: 22px; }
[data-conversation-header-leading] .dsc-workspace-mark svg { width: 18px; height: 18px; }
```

#### Change

Replace only the SVG rule:

```css
body[data-dsh-codex-style][data-dsc-codex-header] [data-conversation-header-leading] .dsc-workspace-mark svg {
  width: var(--cx-icon-lg, 20px);
  height: var(--cx-icon-lg, 20px);
}
```

Keep the container rule unchanged:

```css
body[data-dsh-codex-style][data-dsc-codex-header] [data-conversation-header-leading] .dsc-workspace-mark {
  width: 22px;
  height: 22px;
}
```

Keep the current header layout and centering rules unchanged:

```css
[data-dsc-conversation-header] { align-items: center; }
[data-conversation-header-leading] { display: flex; align-items: center; }
[data-dsc-header-title-row] { display: contents; }
[data-dsc-header-title-cluster] { display: contents; }
[data-dsc-header-navigation] { display: flex; align-items: center; }
```

The latest `main` splits the title row from the action row. The title row and title cluster are `display: contents`; the title navigation is the actual flex row that centers the breadcrumb/title content. Do not restore the old `display: flex` rules on the two wrappers.

#### Reason

The confirmed target is a 20px visual glyph. A 22×22 container preserves the existing header leading footprint and prevents the title from shifting left/right or the row from growing. The existing `align-items: center` keeps the icon and title vertically centered.

#### Risk

- Changing the container from 22×22 to 20×20 would change the title start position and the header grid measurement; do not do that.
- Removing the fallback `20px` inside `var()` would make the header depend on the token stylesheet being mounted before `HEADER_CSS_TEXT`; keep the fallback.
- A 20px SVG inside a 22px container has only 1px vertical slack; verify the icon is not clipped and remains centered.

#### Verification

```bash
rg -n "dsc-workspace-mark" src/header.css
```

Expected: the container still reports `width: 22px; height: 22px;`, and the SVG rule reports `var(--cx-icon-lg, 20px)`.

After the build in Step 5, verify with a browser or DOM measurement:

```js
const mark = document.querySelector('[data-conversation-header-leading] .dsc-workspace-mark');
const svg = mark.querySelector('svg');
const markBox = mark.getBoundingClientRect();
const svgBox = svg.getBoundingClientRect();
const titleBox = document.querySelector('[data-dsc-header-title]').getBoundingClientRect();
({
  mark: [markBox.width, markBox.height],
  svg: [svgBox.width, svgBox.height],
  verticalDelta: Math.abs(
    (svgBox.top + svgBox.height / 2) - (titleBox.top + titleBox.height / 2)
  )
});
```

Expected: `mark: [22, 22]`, `svg: [20, 20]`, `verticalDelta <= 1`.

---

### Step 3

#### Target

- File: `src/style.css`
- Selectors:
  - `.dsc-icon-button > svg`
  - `body[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-glyph] svg`

#### Current Behavior

`.dsc-icon-button` is a 28×28 grid container, but its SVG has no shared visual-size rule. `Icon` defaults to 16px and some call sites explicitly pass 14/16/18px. The extension navigation glyph only has `max-width: 20px; max-height: 20px`, so a source SVG can render smaller than 20px.

#### Change

Add the following rule immediately after the existing `.dsc-icon-button` rule:

```css
.dsc-icon-button > svg {
  width: var(--cx-icon-lg, 20px);
  height: var(--cx-icon-lg, 20px);
}
```

Replace the extension-glyph SVG rule with:

```css
body[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-glyph] svg {
  display: block;
  width: var(--cx-icon-lg, 20px);
  height: var(--cx-icon-lg, 20px);
}
```

Do not add a global `.dsc-ui svg` size rule. Do not modify these existing rules:

```css
.dsc-secondary-item .dsc-proto-icon svg { width: 16px; height: 16px; }
.dsc-thread-action svg { width: 1em; height: 1em; }
body[data-dsh-codex-style] [data-slot="conversation.composer.bar"] [data-composer-card] button:is(...) svg { width: 14px; height: 14px; }
.dsc-model-trigger svg { flex: none; color: #989898; }
```

#### Reason

`.dsc-icon-button` is the plugin's shared large icon-button container, and `[data-dsc-extension-glyph]` is the host extension navigation glyph container. Applying the 20px token there covers the identified large-icon surfaces without changing small inline icons.

#### Risk

- `.dsc-icon-button` is also used by skills-page search/refresh, dialog close buttons, and archive notice close buttons. A 20px SVG inside a 24/28/30/32px container is geometrically safe, but visual density may change. Verify those surfaces explicitly.
- If a 20px icon overflows a 24px close button or crowds a 30/32px toolbar, do not change the container size and do not widen the scope. Pause and add a Plan Adjustment that narrows the selector to the confirmed large-icon contexts.
- `[data-dsc-extension-glyph]` may contain third-party SVGs with different intrinsic attributes. The explicit width/height overrides those attributes, so verify the glyph is not clipped and remains centered in the 36×36 row.
- Do not use `max-width/max-height` alone; the requirement is a fixed 20px visual box.

#### Verification

```bash
rg -n "dsc-icon-button > svg|dsc-extension-glyph\] svg|--cx-icon-lg" src/style.css
```

Expected: both selectors use `width: var(--cx-icon-lg, 20px); height: var(--cx-icon-lg, 20px);`.

After Step 5, verify computed sizes in the browser:

```js
const buttonIcons = [...document.querySelectorAll('.dsc-icon-button > svg')].map(svg => {
  const box = svg.getBoundingClientRect();
  return [box.width, box.height];
});
const extensionIcons = [...document.querySelectorAll('[data-dsc-extension-glyph] svg')].map(svg => {
  const box = svg.getBoundingClientRect();
  return [box.width, box.height];
});
({ buttonIcons, extensionIcons });
```

Expected: every measured entry is `[20, 20]`.

Also verify the unchanged small icons:

```js
({
  modelChevron: document.querySelector('.dsc-model-trigger svg')?.getBoundingClientRect().width,
  composerAction: document.querySelector('[data-composer-card] button svg')?.getBoundingClientRect().width,
  threadAction: document.querySelector('.dsc-thread-action svg')?.getBoundingClientRect().width
});
```

Expected: model chevron remains 12px, composer action remains 14px, thread action remains `1em` (14px at the current font size).

---

### Step 4

#### Target

- File: `scripts/test-theme.mjs`
- Test: `primary controls, hover icons, and header title ship in the generated bundle`
- Existing assertions around lines 207-223

#### Current Behavior

The test asserts the header workspace SVG is 18px and does not assert the new token or large-icon selectors:

```js
assert.match(headerCss, /\[data-conversation-header-leading\] \.dsc-workspace-mark\s*\{[^}]*width:\s*22px[^}]*height:\s*22px/);
assert.match(headerCss, /\[data-conversation-header-leading\] \.dsc-workspace-mark svg\s*\{[^}]*width:\s*18px[^}]*height:\s*18px/);
```

#### Change

Replace the 18px SVG assertion with:

```js
assert.match(headerCss, /\[data-conversation-header-leading\] \.dsc-workspace-mark\s*\{[^}]*width:\s*22px[^}]*height:\s*22px/);
assert.match(headerCss, /\[data-conversation-header-leading\] \.dsc-workspace-mark svg\s*\{[^}]*width:\s*var\(--cx-icon-lg,\s*20px\)[^}]*height:\s*var\(--cx-icon-lg,\s*20px\)/);
```

Add these assertions immediately after the existing `.dsc-thread-action svg` assertion:

```js
assert.match(css, /--cx-icon-lg:\s*20px/);
assert.match(css, /\.dsc-icon-button > svg\s*\{[^}]*width:\s*var\(--cx-icon-lg,\s*20px\)[^}]*height:\s*var\(--cx-icon-lg,\s*20px\)/);
assert.match(css, /\[data-dsc-extension-glyph\] svg\s*\{[^}]*width:\s*var\(--cx-icon-lg,\s*20px\)[^}]*height:\s*var\(--cx-icon-lg,\s*20px\)/);
```

Keep the existing assertions that protect:

```js
assert.match(headerCss, /\[data-dsc-header-title-row\]\s*\{[^}]*display:\s*contents/);
assert.match(headerCss, /\[data-dsc-header-title-cluster\]\s*\{[^}]*display:\s*contents/);
assert.match(headerCss, /\[data-dsc-header-navigation\]\s*\{[^}]*display:\s*flex[^}]*align-items:\s*center/);
assert.match(css, /\.dsc-thread-action svg\s*\{[^}]*width:\s*1em[^}]*height:\s*1em/);
```

#### Reason

The test reads the generated bundle rather than source files, so it proves the token and selectors actually ship. Keeping the 22px container assertion and the centering assertions prevents a future change from silently shrinking the header footprint or breaking vertical alignment.

#### Risk

- The regex must tolerate the exact minified/concatenated CSS output produced by `scripts/build.mjs`.
- If the CSS formatter later changes spacing, the assertion may need a targeted update; do not weaken it to match any width.
- The test must still read `HEADER_CSS_TEXT` and `CSS_TEXT` separately.

#### Verification

```bash
npm run build
node --test --test-name-pattern="primary controls, hover icons, and header title ship in the generated bundle" scripts/test-theme.mjs
```

Expected: the test passes and reports no assertion failure for the token, header SVG, `.dsc-icon-button > svg`, or extension glyph.

---

### Step 5

#### Target

- File: `lib/client.js`
- Generated artifacts: `CSS_TEXT` and `HEADER_CSS_TEXT`

#### Current Behavior

`lib/client.js` is generated by `scripts/build.mjs`; manual edits are overwritten on the next build.

#### Change

Run the existing build command:

```bash
npm run build
```

Do not edit `lib/client.js` directly. Confirm the generated bundle contains the new token and selectors.

#### Reason

The runtime consumes only the generated bundle. A source-only edit would leave the installed plugin behavior unchanged.

#### Risk

- The current working tree has unrelated `src/body.css` changes; building from the shared tree will bundle them into `lib/client.js`. If the task is not isolated, pause and report a Plan Conflict rather than shipping an unrelated body change.
- A failed build can leave `lib/client.js` partially written; rerun the build after resolving the error.
- Do not include the unrelated generated diff in this task's final changed-files record if isolation is not achieved.

#### Verification

```bash
node --check lib/client.js
```

Expected: no output and exit code 0.

Then run:

```bash
node - <<'NODE'
const fs = require('node:fs');
const source = fs.readFileSync('lib/client.js', 'utf8');
for (const name of ['CSS_TEXT', 'HEADER_CSS_TEXT']) {
  const match = source.match(new RegExp('const\\s+' + name + '\\s*=\\s*("(?:\\\\.|[^"\\\\])*")\\s*;'));
  if (!match) throw new Error('missing ' + name);
  const css = JSON.parse(match[1]);
  if (name === 'CSS_TEXT') {
    if (!css.includes('--cx-icon-lg: 20px')) throw new Error('missing icon token');
    if (!/\.dsc-icon-button > svg\s*\{[^}]*width:\s*var\(--cx-icon-lg,\s*20px\)/.test(css)) throw new Error('missing icon-button rule');
    if (!/\[data-dsc-extension-glyph\] svg\s*\{[^}]*width:\s*var\(--cx-icon-lg,\s*20px\)/.test(css)) throw new Error('missing extension glyph rule');
  } else {
    if (!/\.dsc-workspace-mark svg\s*\{[^}]*width:\s*var\(--cx-icon-lg,\s*20px\)/.test(css)) throw new Error('missing header SVG rule');
    if (!/\[data-dsc-header-title-row\]\s*\{[^}]*align-items:\s*center/.test(css)) throw new Error('missing title-row centering');
    if (!/\[data-dsc-header-title-cluster\]\s*\{[^}]*align-items:\s*center/.test(css)) throw new Error('missing title-cluster centering');
  }
}
console.log('generated icon CSS ok');
NODE
```

Expected: `generated icon CSS ok`.

---

## 4. Changed Files Tracking

This table reflects the actual changes merged into `main` from the isolated branch.

| File | Action | Reason |
| ---- | ------ | ------ |
| `src/header.css` | Modify | Use the 20px icon token for the header workspace SVG while keeping the 22px container and current `display: contents` layout. |
| `src/style.css` | Modify | Size `.dsc-icon-button > svg` and host extension navigation glyphs at 20px without changing small icon rules. |
| `scripts/test-theme.mjs` | Modify | Assert the 20px token, header SVG, icon-button, and extension glyph rules in the generated bundle. |
| `lib/client.js` | Modify | Regenerated by `npm run build` after the merge; version remains 0.5.0. |
| `docs/plans/2026-12-08-codex-icon-size-and-alignment-implementation-plan.md` | Modify | Added the approved Plan Adjustment, actual changed-file record, and execution log. |

`assets/tokens.css` was already updated on `main` before this branch and therefore has no branch diff; the token `--cx-icon-lg: 20px` is present at the merge base.

---

## 5. Verification Checklist

### Main flow

- [ ] Conversation header with a workspace: `.dsc-workspace-mark` is 22×22.
- [ ] Header workspace SVG computes to 20×20.
- [ ] Header icon and current title remain vertically centered within 1 CSS px.
- [ ] Header title remains left-aligned and does not shift horizontally relative to the existing leading container.
- [ ] `.dsc-icon-button > svg` computes to 20×20.
- [ ] `[data-dsc-extension-glyph] svg` computes to 20×20 and stays inside its 36×36 row.

### Related flows

- [ ] Sidebar search button, skills search/refresh button, dialog close button, and archive-notice close button remain visually intact with the new 20px SVG rule.
- [ ] Rail home/tasks/plugins/more glyphs remain 20×20 and centered.
- [ ] Collapsed sidebar still shows the collapsed new-chat button without overlapping the workspace mark.
- [ ] Extension navigation third-party glyphs remain visible, centered, and unclipped.
- [ ] Model selector chevron remains 12px and the model pill's 14px/22px text baseline is unchanged.
- [ ] Composer send/stop icons remain 14px; `.dsc-thread-action svg` remains `1em`; body-process icons remain 16/12px.
- [ ] Light and dark themes retain their existing colors and contrast.

### Edge cases

- [ ] Long conversation title does not overlap the right-side utilities/corner controls after the header SVG change.
- [ ] Narrow container (`@container (max-width: 640px)`) still lays out the header actions and view row without horizontal overflow.
- [ ] No-workspace header does not render an empty icon placeholder and the title remains left-aligned.
- [ ] Multi-level breadcrumbs / subagent lineage still show the current title and icon on the same vertical axis.
- [ ] Reduced-motion mode still disables the relevant transitions/animations.

### Build and tests

- [ ] `npm run build` succeeds and regenerates `lib/client.js`.
- [ ] `node --check lib/client.js` exits 0.
- [ ] `node --test --test-name-pattern="primary controls, hover icons, and header title ship in the generated bundle" scripts/test-theme.mjs` passes.
- [ ] `node --test scripts/test-theme.mjs` passes.
- [ ] `node --test scripts/test-client.mjs` passes; if the browser fixture is skipped because Playwright/Chromium or `DSH_ASAR` is unavailable, record it as skipped, not as a pass.
- [ ] `npm test` completes with no new failure caused by this change.
- [ ] No lint script exists; do not add one.
- [ ] No typecheck script exists; do not add one.

### Required evidence

Record the exact commands and results in the Execution Log and Final Report. Do not claim completion if the build, generated-bundle assertions, or relevant browser checks did not run.

---

## Plan Adjustment

### Adjustment 1: Header layout changed after the plan was written

**Original plan:**

- Step 2 assumed `[data-dsc-header-title-row]` and `[data-dsc-header-title-cluster]` were `display: flex; align-items: center`.
- Step 4 instructed preserving those flex centering assertions.

**New finding:**

- Current `main` at `eb8e4d2 fix: split header title and action rows` uses `display: contents` on both wrappers.
- The actual title row is `[data-dsc-header-navigation] { display: flex; align-items: center; }`.
- The header grid and `[data-conversation-header-leading]` also retain `align-items: center`.

**Why adjustment is needed:**

- Reintroducing flex on the wrappers would revert the merged title/action row split.
- The 20px icon change does not require any layout-model change.

**Adjusted scope:**

- Step 2 changes only the `.dsc-workspace-mark svg` size.
- Step 4 asserts the current `display: contents` layout and navigation centering instead of restoring the old flex rules.
- No additional files are required.

**Approval:**

- User confirmed the adjustment before execution.


### Adjustment 2: Session hover pin/archive actions were missed

**Original plan:**

- The plan explicitly preserved `.dsc-thread-action svg { width: 1em; height: 1em; }` as a small icon.
- User confirmed all Codex icon surfaces must be 20px.

**New finding:**

- Hovering a project session reveals two `.dsc-thread-action` buttons: pin and archive.
- Their SVGs were `PinMark` at 14px and `Icon(archive)` at 14px, both further constrained by the `1em` rule.

**Why adjustment is needed:**

- These are part of the confirmed "global icon size" surface and were missed by the first pass.

**Adjusted scope:**

- `src/style.css`: change `.dsc-thread-action svg` to the 20px token.
- `scripts/test-theme.mjs`: change the corresponding assertion from `1em` to the 20px token.
- `lib/client.js`: rebuild.
- No JS/DOM change; the existing `25×26` action buttons remain unchanged.

**Approval:**

- User requested the missing hover icons be covered globally.


---

## Execution Log

### Step 1 Completed

Modified:

- `assets/tokens.css` (already present at branch baseline; verified, no new diff)

Changes:

- Confirmed the semantic icon tokens:
  - `--cx-icon-sm: 16px`
  - `--cx-icon-md: 18px`
  - `--cx-icon-lg: 20px`

Reason:

- Use one shared 20px value for the confirmed Codex large-icon size.

Verification:

- `rg -n -- "--cx-icon-(sm|md|lg)" assets/tokens.css` returned the three declarations.

### Step 2 Completed

Modified:

- `src/header.css`
- `lib/client.js` (generated)

Changes:

- Changed the conversation-header workspace SVG from `18px` to `var(--cx-icon-lg, 20px)`.
- Kept the workspace-mark container at `22×22`.
- Kept the current `display: contents` title row/cluster and navigation centering unchanged.

Reason:

- Match the confirmed 20px large-icon size without changing the header footprint or reverting the merged title/action row split.

Verification:

- `npm run build` succeeded.
- `node --check lib/client.js` succeeded.
- Generated CSS checks confirmed the 22px container, 20px SVG, `display: contents` wrappers, and centered navigation.

### Step 3 Completed

Modified:

- `src/style.css`
- `lib/client.js` (generated)

Changes:

- Added `.dsc-icon-button > svg { width/height: var(--cx-icon-lg, 20px); }`.
- Replaced the extension glyph's `max-width/max-height` with explicit `width/height: var(--cx-icon-lg, 20px)`.

Reason:

- Apply the confirmed large-icon size to the shared large icon-button surface and host extension navigation glyphs.

Verification:

- `npm run build` succeeded.
- Generated CSS checks confirmed both selectors use the 20px token.
- `.dsc-thread-action svg` remained `1em`.

### Step 4 Completed

Modified:

- `scripts/test-theme.mjs`

Changes:

- Replaced the 18px header SVG assertion with the 20px token assertion.
- Added generated-bundle assertions for `--cx-icon-lg`, `.dsc-icon-button > svg`, and `[data-dsc-extension-glyph] svg`.
- Kept the current `display: contents` layout and navigation centering assertions.

Reason:

- Prevent regressions in the generated runtime CSS.

Verification:

- Targeted generated-bundle test passed (1/1).

### Step 5 Completed

Modified:

- `lib/client.js` (generated by `npm run build`)

Changes:

- Generated bundle contains:
  - `--cx-icon-lg: 20px`
  - 20px `.dsc-icon-button > svg`
  - 20px `[data-dsc-extension-glyph] svg`
  - 20px header workspace SVG

Verification:

- `npm run build` succeeded.
- `node --check lib/client.js` succeeded.
- Generated CSS inspection passed.

### Browser Measurement

Command:

```bash
node .investigation/browser-icon-check.mjs
```

Measured values:

- `.dsc-workspace-mark`: 22×22
- header workspace SVG: 20×20
- `.dsc-icon-button > svg`: 20×20
- `[data-dsc-extension-glyph] svg`: 20×20
- `.dsc-thread-action > svg`: 14×14 (unchanged)
- Header icon/title vertical delta: 0px

Result: `browser icon measurements ok`.

### Full Verification

- `node --test scripts/test-theme.mjs`: 12 passed, 0 failed.
- `DSH_ASAR=... node --test scripts/test-client.mjs`: 25 passed, 0 failed, 0 skipped.
- `DSH_ASAR=... npm test`: 303 tests, 284 passed, 0 failed, 19 skipped.
- No lint or typecheck script exists in this project.

### Merge Result

- Branch: `codex/codex-icon-size-and-alignment`
- Branch commit: `aa5452b fix: align large Codex icons to 20px`
- Merge commit on `main`: `4401e23 merge: align large Codex icons to 20px`
- `main` advanced during the work to 0.5.0; the merge retained that release version and did not downgrade the generated bundle.
- Merge conflicts were limited to generated `lib/client.js` and the stricter header assertion in `scripts/test-theme.mjs`. The generated file was rebuilt from merged sources; the stricter 20px assertion was kept.
- Post-merge full verification passed with the same counts recorded above.

### Adjustment 2 Verification

- `npm run build` succeeded (version 0.5.2).
- `node --check lib/client.js` succeeded.
- Targeted generated-bundle test passed.
- `DSH_ASAR=... node --test scripts/test-client.mjs`: 27 passed, 0 failed.
- `DSH_ASAR=... npm test`: 306 tests, 287 passed, 0 failed, 19 skipped.
