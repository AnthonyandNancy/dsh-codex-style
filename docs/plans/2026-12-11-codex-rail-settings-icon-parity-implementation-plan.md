# Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan step by step. Load `superpowers:test-driven-development` before implementation and `superpowers:verification-before-completion` before claiming completion. Steps use checkbox (`- [x]`) syntax for tracking. Start Coding only after explicit user approval. Do not commit, merge, push, or publish unless separately requested.

> **Baseline:** `main @ d38c84e`, package version `0.5.14`. The working tree was clean before this plan document was created.

> **Status:** Implementation and verification completed on 2026-12-11; ready for merge to `main`.

**Goal:** Replace the left-rail settings gear with the canonical Codex 20px filled gear and render it at the existing large-icon token size, without changing behavior, menu geometry, or unrelated settings icons.

**Architecture:** Keep the current `makeGearLauncher → PrototypeIcon → PROTOTYPE_ICONS` rendering path. Replace the static `settings` artwork in `assets/icons.json`, reuse the existing `dsc-rail__fill-icon` fill/stroke rule, and change only the rail gear's SVG dimensions from 16px to `var(--cx-icon-lg, 20px)`. The shared app-menu settings glyph remains 16px. Regenerate `lib/client.js` through the existing build script.

**Tech Stack:** Node.js >=20, JSON icon manifest, React-style `h()` components, CSS tokens, `node:test`, existing Playwright/Chromium fixtures, generated CommonJS client bundle.

## Global Constraints

- Scope is limited to: `assets/icons.json`, `src/style.css`, `scripts/test-icon-assets.mjs`, `scripts/test-theme.mjs`, `scripts/test-client.mjs`, generated `lib/client.js`, and this plan document.
- Do not modify `src/chrome.js`; both the rail gear and app-menu settings row already consume the shared `settings` asset.
- Use the canonical `gear` SVG from `https://codex-design.beacon.host/icons-real.json` (`gear.svg`, source marker `i5r@app-initial`, `viewBox="0 0 20 20"`). Do not redraw, trace, rotate, or approximate the path.
- Preserve both `fill-rule="evenodd"` and `clip-rule="evenodd"` so the gear holes remain transparent.
- Add `class="dsc-rail__fill-icon"` to the root SVG so the existing `.dsc-proto-icon svg:is(.dsc-rail__fill-icon, ...)` rule sets `fill: currentColor; stroke: none`. Do not rely on `stroke="none"` on the root SVG alone; `.dsc-proto-icon svg` overrides that presentation attribute.
- The rail gear must use `var(--cx-icon-lg, 20px)`; the settings menu glyph must remain 16px through `.dsc-app-menu__glyph`.
- Do not change button dimensions, hit area, menu state, ARIA, locale text, event handlers, settings behavior, navigation, other rail icons, or unrelated icon utilities.
- Do not modify `src/client.js`'s independent `paths.settings`; it serves edit-project and host settings-trigger surfaces outside this requirement.
- Do not hand-edit `lib/client.js`; regenerate it only with `npm run build`.
- Follow Red → Green: update contract tests first, run them to confirm failure, then make the smallest implementation changes.
- If implementation reveals a required file outside Changed Files Tracking, stop, append a Plan Adjustment, and wait for approval.
- This repository has no standalone lint or typecheck script. Do not invent or claim those checks.
- Do not commit, merge, push, publish, install to the daily profile, or modify unrelated worktrees without separate approval.

---

## 1. Goal

### 本次修改目标

1. 将左下角操作栏的设置齿轮替换为 Codex 原始 `gear` SVG。
2. 将操作栏齿轮从当前 16px 恢复为 Codex 操作栏使用的 20px 字号轴。
3. 保持设置菜单中的同语义齿轮图标仍为 16px。
4. 保持设置菜单、宿主设置调用、悬停/聚焦状态、键盘操作和按钮热区不变。
5. 用自动测试锁定图标来源、网格、填充规则、尺寸以及菜单行尺寸。

### 不包含的内容

- 不调整操作栏宽度、按钮尺寸、位置、边距、圆角、颜色或 hover 背景。
- 不调整顶部首页、定时任务、自定义、更多图标。
- 不调整设置菜单宽度、行高、间距、账号区、帮助子菜单或第三方 footer 分组。
- 不修改 `src/client.js` 中另一套 `paths.settings` 图标，也不改“编辑项目”或 `settings.trigger`。
- 不添加新的图标文件、图标库、依赖、设计 token、构建脚本或组件抽象。
- 不修改版本号、README、locale、权限、远程服务或打包配置。
- 不提交、推送、合并、发布或安装到日常 DSH profile。

### 成功标准

- [x] 左下角操作栏齿轮使用设计站 `icons-real.json → gear` 的两条原生路径，`viewBox` 为 `0 0 20 20`。
- [x] 齿轮在 36×36 按钮内以 20×20 SVG 盒渲染，视觉尺寸明显大于当前 16×16 盒，且水平、垂直居中。
- [x] 齿轮为填充图形，计算样式为 `fill: currentColor`、`stroke: none`，内部镂空保留。
- [x] 设置菜单中的齿轮仍为 16×16，菜单宽度、行高、锚点和交互不回归。
- [x] 深色/浅色主题、hover、菜单打开和键盘聚焦时颜色随现有 `currentColor` 规则变化。
- [x] 定向测试、`npm run build`、完整 `npm test` 和 `git diff --check` 通过。
- [x] 若真实 UI 视觉验证因环境不可用而无法执行，Final Report 必须明确记录，不能冒充已通过。

---

## 2. Current Understanding

### 当前实现方式

- `scripts/build.mjs` 读取 `assets/icons.json`，将完整图标表注入 `lib/client.js` 的 `PROTOTYPE_ICONS`。
- `src/chrome.js:41` 的 `PrototypeIcon` 用 `dangerouslySetInnerHTML` 渲染对应 SVG 字符串。
- `src/chrome.js:1358` 的 `makeGearLauncher` 渲染左下角设置按钮：
  - 按钮类名为 `.dsc-gear-button`
  - 内部调用 `PrototypeIcon({ name: 'settings' })`
  - `aria-label="设置"`，点击打开设置/账号菜单
- 同一 `settings` 资产也被 `src/chrome.js:1401` 的设置菜单行使用，className 为 `dsc-app-menu__glyph`。
- `src/style.css:689` 当前固定 `.dsc-gear-button svg` 为 16×16。
- `src/style.css:552-555` 中：
  - `.dsc-proto-icon svg` 默认 `fill: none; stroke: currentColor; stroke-width: 1.4`
  - `.dsc-proto-icon svg:is(.dsc-rail__fill-icon, .dsc-rail__plugin-icon)` 覆盖为 `fill: currentColor; stroke: none`
- `src/style.css:1049` 固定 `.dsc-app-menu__glyph svg` 为 16×16。
- `assets/tokens.css:97` 已定义 `--cx-icon-lg: 20px`，注释明确对齐 Codex `--control-icon-size-lg: 1.25rem`。

### 数据流 / 调用链

```text
assets/icons.json["settings"]
  └─ scripts/build.mjs
      └─ lib/client.js: PROTOTYPE_ICONS
          ├─ makeGearLauncher (src/chrome.js:1459)
          │   └─ PrototypeIcon("settings")
          │       └─ .dsc-gear-button > span.dsc-proto-icon > svg
          │           └─ src/style.css:689 sizes the rail SVG
          └─ settingsRow (src/chrome.js:1401)
              └─ PrototypeIcon("settings", "dsc-app-menu__glyph")
                  └─ src/style.css:1049 keeps the menu SVG at 16px
```

### 已确认根因

1. **Artwork mismatch:** 当前 `settings` 是自绘八齿描边近似图，不是 Codex 原始齿轮。
2. **Size mismatch:** 当前 CSS 将所有 `.dsc-gear-button svg` 强制为 16px，而操作栏大图标轴为 20px。
3. **Shared-asset side effect:** 替换 `settings` 会同步更正设置菜单行图标；这是同语义复用，不应复制第二份 SVG。
4. **Fill inheritance hazard:** 仅替换 SVG 路径而不使用填充类，会让原生填充路径额外继承 1.4px 描边，轮廓变粗。
5. **Historical implementation:** 提交 `aa5452b` 已将扩展导航大图标统一为 20px，并留下 `--cx-icon-lg`；本次直接复用该方向，不新增 token。
6. **Design-doc distinction:** 设计资料中的 16px 图标规则面向普通侧栏行和较小图标按钮；固定操作栏齿轮使用 20px 大图标轴。参考截图中齿轮可见范围约为 16×18px，当前约为 16×14px。

### 已确认影响范围

- 产品代码只影响静态图标资产和一处 CSS 尺寸。
- 不改变任何 React 状态、菜单逻辑、快捷键、宿主设置调用或占位。
- 测试需要同步更新三处契约：原始资产、生成 CSS、浏览器可见尺寸/填充。
- `lib/client.js` 是构建生成且被 Git 跟踪，必须重新构建。

---

## 3. Implementation Steps

### Step 1: Add the canonical settings-gear asset contract test

#### Target

- Modify: `scripts/test-icon-assets.mjs`

#### Current Behavior

- The manifest test suite validates other canonical icons but does not assert the shape or render contract of `settings`.
- Current `settings` is the legacy eight-tooth stroke artwork and therefore does not satisfy the new canonical assertions.

#### Change

- [x] Add the following test after the existing `notification bell uses the canonical Codex 20px artwork` test:

```js
test('settings gear uses the canonical Codex 20px artwork', () => {
  const svg = icons.settings;
  assert.ok(svg, 'settings gear missing');
  assert.match(svg, /viewBox="0 0 20 20"/);
  assert.match(svg, /class="dsc-rail__fill-icon"/);
  assert.match(svg, /fill="none"/);
  assert.match(svg, /fill="currentColor"/);
  assert.match(svg, /aria-hidden="true"/);
  assert.match(svg, /M9\.99944 7\.24939/);
  assert.match(svg, /M10\.6391 1\.67517/);
  assert.equal((svg.match(/<path\b/g) || []).length, 2);
  assert.equal((svg.match(/fill-rule="evenodd"/g) || []).length, 2);
  assert.equal((svg.match(/clip-rule="evenodd"/g) || []).length, 2);
  assert.doesNotMatch(svg, /\bdata-src=|\bwidth="|\bheight="|\bstroke=/);
  assert.doesNotMatch(svg, /M8\.80 3\.20/);
  assert.match(sources.chrome, /PrototypeIcon, \{ name: 'settings'/);
});
```

- [x] Run the focused test before changing production files:

```bash
node --test --test-name-pattern='settings gear uses the canonical Codex 20px artwork' scripts/test-icon-assets.mjs
```

Expected: FAIL because the current asset does not contain `dsc-rail__fill-icon` and does not use the canonical path data.

#### Reason

- Lock the exact source, grid, path topology, fill rule, and consumer name before changing the asset.
- Prevent a future substitution with another hand-drawn gear.

#### Risk

- Overly broad path assertions can make intentional upstream icon updates noisy. The two path-prefix assertions are specific enough to prove the intended source while leaving room for harmless formatting.
- This test must not require a fixed `width`/`height` attribute, because CSS controls 20px in the rail and 16px in the menu.

#### Verification

- The focused test fails for the expected canonical-asset reasons and does not fail because of syntax or missing test infrastructure.
- Existing icon-manifest key count remains 31; no new manifest key is added.

---

### Step 2: Update CSS and browser contracts for 20px rail size and fill-only rendering

#### Target

- Modify: `scripts/test-theme.mjs`
- Modify: `scripts/test-client.mjs`

#### Current Behavior

- `scripts/test-theme.mjs:213` asserts the generated CSS contains `.dsc-gear-button svg { width: 16px; height: 16px; }`.
- `scripts/test-client.mjs:5549` asserts the browser fixture gear is `[16, 16]`.
- The browser fixture does not assert that the gear is filled without an inherited stroke.

#### Change

- [x] In `scripts/test-theme.mjs`, replace the current gear assertion with:

```js
assert.match(css, /\.dsc-gear-button svg\s*\{[^}]*width:\s*var\(--cx-icon-lg,\s*20px\)[^}]*height:\s*var\(--cx-icon-lg,\s*20px\)/);
```

- [x] In `scripts/test-client.mjs`, extend the `metrics` object inside the `settings launcher: keeps compact geometry and theme isolation` test:

```js
gearPaint: (() => {
  const style = getComputedStyle(button.querySelector('svg path'));
  return [style.fill, style.stroke];
})(),
settingsPaint: (() => {
  const style = getComputedStyle(node.querySelector('.dsc-app-menu__glyph svg path'));
  return [style.fill, style.stroke];
})(),
```

- [x] Replace the gear-size expectation and add fill/stroke assertions:

```js
assert.deepEqual(metrics.gear, [20, 20]);
assert.notEqual(metrics.gearPaint[0], 'none');
assert.equal(metrics.gearPaint[1], 'none');
assert.notEqual(metrics.settingsPaint[0], 'none');
assert.equal(metrics.settingsPaint[1], 'none');
assert.deepEqual(metrics.leading, [[16, 16], [16, 16]]);
```

- [x] Run the focused tests before changing production files:

```bash
npm run build
node --test --test-name-pattern='composer width axis and active row styles ship in the generated bundle' scripts/test-theme.mjs
node --test --test-name-pattern='settings launcher: keeps compact geometry and theme isolation' scripts/test-client.mjs
```

Expected:
- Theme test FAILS because generated CSS still contains 16px.
- Browser test FAILS because the gear is still `[16, 16]` and/or lacks the expected fill contract.
- If the Playwright fixture is skipped by the local environment, record it as skipped; do not report it as passed.

#### Reason

- Encode both visual requirements: 20px rail glyph and fill-only canonical artwork.
- Ensure the shared menu icon remains 16px and does not gain an inherited stroke.

#### Risk

- The browser test depends on the existing `chromeMenuFixture` and local host/vendor assets. A skipped environment must not invalidate the source/CSS contract tests.
- `getComputedStyle(...).stroke` returns `'none'` only when the existing fill class actually wins; this test catches the main rendering hazard.

#### Verification

- Tests fail for the intended size/fill reasons, not because of invalid selectors or fixture setup.
- The menu leading-size expectation remains `[16, 16]`.

---

### Step 3: Replace the `settings` manifest artwork with the canonical Codex gear

#### Target

- Modify: `assets/icons.json` — `settings` key only
- Consumer (unchanged): `src/chrome.js:1401`, `src/chrome.js:1459`

#### Current Behavior

- `settings` is an approximation: `viewBox="0 0 20 20"`, `width="18" height="18"`, `stroke-width="1.4"`, one eight-tooth outer path and one inner `<circle>`.
- The CSS overrides its display box to 16px in the rail.

#### Change

- [x] Replace only the `settings` value with the following canonical asset. Keep all other icon keys byte-for-byte unchanged:

```json
"settings": "<svg class=\"dsc-rail__fill-icon\" fill=\"none\" aria-hidden=\"true\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M9.99944 7.24939C11.5169 7.2495 12.7473 8.47995 12.7475 9.99744C12.7475 11.5151 11.517 12.7454 9.99944 12.7455C8.48176 12.7455 7.2514 11.5151 7.2514 9.99744C7.25155 8.47988 8.48186 7.24939 9.99944 7.24939ZM9.99944 8.57947C9.2164 8.57947 8.58163 9.21442 8.58148 9.99744C8.58148 10.7806 9.2163 11.4154 9.99944 11.4154C10.7825 11.4153 11.4174 10.7805 11.4174 9.99744C11.4173 9.21449 10.7824 8.57958 9.99944 8.57947Z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M10.6391 1.67517C11.2939 1.67532 11.8991 2.02577 12.226 2.59314L13.2485 4.36755H15.2963C15.9505 4.36758 16.555 4.71709 16.8823 5.28357L17.5219 6.39001C17.8489 6.95668 17.8481 7.65542 17.5209 8.22205L16.4975 9.99451L17.5239 11.7689C17.8519 12.3357 17.8521 13.0347 17.5248 13.6019L16.8862 14.7084C16.559 15.2747 15.9543 15.6243 15.3002 15.6244H13.2514L12.2299 17.3988C11.9029 17.9663 11.297 18.3168 10.642 18.3168L9.3637 18.3158C8.71064 18.3155 8.10718 17.9678 7.77972 17.4027L6.74847 15.6234L4.69964 15.6244C4.04558 15.6242 3.44087 15.2747 3.1137 14.7084L2.47503 13.6019C2.14791 13.0349 2.14836 12.3366 2.47601 11.7699L3.50237 9.99548L2.47894 8.22205C2.15175 7.65533 2.15174 6.95673 2.47894 6.39001L3.11761 5.28259C3.44458 4.71663 4.04894 4.36813 4.70257 4.36755L6.75042 4.36658L7.77581 2.59119C8.10301 2.02476 8.7076 1.67527 9.36175 1.67517H10.6391ZM9.36273 3.00623C9.1835 3.00623 9.01679 3.10199 8.92718 3.2572L7.82659 5.16345C7.63652 5.49253 7.28473 5.69529 6.90472 5.69568L4.70355 5.69763C4.52451 5.69782 4.3585 5.79355 4.26898 5.94861L3.6303 7.05505C3.54091 7.2102 3.54077 7.40192 3.6303 7.55701L4.73089 9.46326C4.92108 9.7929 4.92135 10.1992 4.73089 10.5287L3.62737 12.4359C3.5378 12.591 3.53792 12.7817 3.62737 12.9369L4.26605 14.0433C4.35567 14.1982 4.52067 14.2932 4.69964 14.2933L6.90276 14.2943C7.28242 14.2946 7.63335 14.497 7.82366 14.8256L8.93011 16.7357C9.01984 16.8905 9.18578 16.9857 9.36468 16.9857H10.642C10.8213 16.9857 10.987 16.89 11.0766 16.7347L12.1752 14.8275C12.3653 14.4975 12.7182 14.2943 13.0991 14.2943H15.3002C15.4794 14.2942 15.6452 14.1985 15.7348 14.0433L16.3725 12.9379C16.4621 12.7826 16.4621 12.5911 16.3725 12.4359L15.27 10.5287C15.1032 10.2404 15.0808 9.89331 15.2055 9.59021L15.269 9.46326L16.3696 7.55701C16.4591 7.40189 16.459 7.21022 16.3696 7.05505L15.7309 5.94861C15.6412 5.79363 15.4754 5.69863 15.2963 5.69861L13.0951 5.69763L12.9535 5.68884C12.6751 5.65158 12.4217 5.50519 12.2504 5.28259L12.1723 5.16443L11.0737 3.2572C10.9841 3.10175 10.8175 3.00525 10.6381 3.00525L9.36273 3.00623Z\" fill=\"currentColor\"></path></svg>",
```

- [x] Do not add `width`, `height`, `stroke-width`, `<circle>`, `data-src`, or another wrapper element.
- [x] Validate the JSON parses and the focused asset test now passes:

```bash
node -e "JSON.parse(require('fs').readFileSync('assets/icons.json','utf8')); console.log('icons.json ok')"
node --test --test-name-pattern='settings gear uses the canonical Codex 20px artwork' scripts/test-icon-assets.mjs
```

Expected: `icons.json ok`; focused test PASSES.

#### Reason

- Replace the incorrect hand-drawn glyph with the exact Codex artwork.
- Reuse the existing icon injection map and fill class; no component or API change is needed.
- The rail and settings menu obtain the corrected same-semantic artwork from one source.

#### Risk

- Invalid JSON escaping would break the whole client bundle; the parse check catches it.
- Omitting `fill-rule`/`clip-rule` would make the gear solid or malformed.
- Adding `stroke="none"` only to the root SVG is insufficient because CSS overrides root presentation attributes; the class must remain on the SVG.
- The menu gear shape changes as an intended shared-asset effect, but its 16px box must not change.

#### Verification

- `assets/icons.json` parses.
- The canonical asset test passes.
- `git diff -- assets/icons.json` shows that only the `settings` value changed.

---

### Step 4: Set the rail gear to the existing 20px large-icon token

#### Target

- Modify: `src/style.css:689`

#### Current Behavior

- `.dsc-gear-button svg { width: 16px; height: 16px; }` forces the rail gear below the established Codex large-icon size.
- The settings menu glyph remains 16px via `.dsc-app-menu__glyph svg`.

#### Change

- [x] Replace the gear rule with:

```css
.dsc-gear-button svg { width: var(--cx-icon-lg, 20px); height: var(--cx-icon-lg, 20px); }
```

- [x] Do not alter `.dsc-gear-launcher`, `.dsc-gear-button` dimensions, `.dsc-icon-button`, or `.dsc-app-menu__glyph`.
- [x] Rebuild and run focused tests:

```bash
npm run build
node --test --test-name-pattern='composer width axis and active row styles ship in the generated bundle' scripts/test-theme.mjs
node --test --test-name-pattern='settings launcher: keeps compact geometry and theme isolation' scripts/test-client.mjs
```

Expected: generated-bundle theme test PASSES; browser geometry/paint test PASSES when the existing Playwright environment is available.

#### Reason

- Use the already-established Codex large-icon token rather than introducing another hardcoded size.
- The 36px button has enough room for a 20px glyph; no layout change is required.
- The menu remains governed by its own 16px rule.

#### Risk

- If the CSS rule is broadened beyond `.dsc-gear-button`, unrelated icons can grow.
- If the menu rule is changed to 20px, the 16px grid column will become cramped.
- The existing 36×36 hit area and fixed menu anchor must remain unchanged.

#### Verification

- Generated CSS contains `var(--cx-icon-lg, 20px)` for both width and height.
- Browser fixture reports gear `[20, 20]`, button `[36, 36]`, menu leading icons `[16, 16]`, menu width `228`, identity/menu row heights `[28, 28, 28]`.
- Gear computed paint is filled and stroke-free; settings menu paint is also filled and stroke-free.

---

### Step 5: Run complete regression, build, and visual verification

#### Target

- Generated: `lib/client.js`
- Verification surface: repository tests and real DSH UI, when available

#### Current Behavior

- Before this step, `lib/client.js` contains the generated output from `npm run build` in Step 4.
- Full regression and visual comparison have not yet been run.

#### Change

- [x] Re-run the build to ensure the final source state is reflected:

```bash
npm run build
```

- [x] Run the focused icon and theme suites:

```bash
node --test scripts/test-icon-assets.mjs scripts/test-theme.mjs
```

- [x] Run the existing browser fixture test by exact name:

```bash
node --test --test-name-pattern='settings launcher: keeps compact geometry and theme isolation' scripts/test-client.mjs
```

- [x] Run the full suite:

```bash
npm test
```

- [x] Run whitespace/diff checks:

```bash
git diff --check
git status --short
git diff --stat
```

- [x] If the local DSH UI can be loaded, inspect the actual left rail in both themes:
  - gear uses the original rounded Codex outline
  - visible inked height is approximately 17px rather than the previous approximately 14px
  - glyph is centered in the 36×36 button
  - hover, focus-visible, and menu-open states retain currentColor behavior
  - settings menu row remains 16px and its geometry is unchanged
- [x] Update this plan's Changed Files Tracking and Execution Log with actual results after each file/step.

#### Reason

- Confirm that source, generated bundle, automated tests, and the real rendered UI agree.
- Catch regressions outside the direct asset/CSS scope, especially menu geometry and shared icon rendering.

#### Risk

- Browser tests may skip when local Playwright/host assets are unavailable. A skip is not a pass and must be reported.
- A blank or stale DSH UI could reflect an old bundle; verify build timestamps and reload/restart as appropriate.
- No lint/typecheck command exists; do not describe `npm run build` as either.

#### Verification

- Build exits 0.
- Focused tests and full `npm test` pass, or every skip/failure is reported with its cause.
- `git diff --check` exits 0.
- If UI inspection is unavailable, the remaining visual risk is explicitly listed in the final report.

---

## 4. Changed Files Tracking

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-11-codex-rail-settings-icon-parity-implementation-plan.md` | Modify | Recorded completion status, actual changed files, step results, and verification evidence. |
| `scripts/test-icon-assets.mjs` | Modify | Added canonical Codex `settings` gear artwork contract coverage. |
| `scripts/test-theme.mjs` | Modify | Updated generated CSS expectation from 16px to the 20px large-icon token. |
| `scripts/test-client.mjs` | Modify | Added rail gear `[20, 20]` and fill-only paint assertions for rail and menu gear. |
| `assets/icons.json` | Modify | Replaced only `settings` with the canonical Codex 20×20 two-path filled gear. |
| `src/style.css` | Modify | Sized `.dsc-gear-button svg` with `var(--cx-icon-lg, 20px)`. |
| `lib/client.js` | Modify | Regenerated by `npm run build`; contains the canonical asset and CSS. |

No additional files were modified. `package-lock.json` and `node_modules` are unchanged/untracked by this task.

---

## 5. Verification Checklist

### Main Flow

- [x] Rail settings button renders the canonical Codex gear.
- [x] Gear SVG box is 20×20 inside the unchanged 36×36 button.
- [x] Filled outline has transparent internal cutouts and no inherited stroke.
- [x] Clicking the gear opens the existing settings/account menu.
- [x] Clicking the menu's “设置” row still invokes the host `openSettings()`.

### Related Flow

- [x] Settings menu gear remains 16×16 and uses the same corrected artwork.
- [x] Menu width remains 228px; identity/command rows remain 28px high.
- [x] Menu anchor, footer grouping, outside-click, Escape, Tab order, and focus return are unchanged.
- [x] Existing rail icons and extension-navigation icons are unchanged.
- [x] Dark/light themes, hover, open, and focus-visible states preserve existing color behavior.

### Edge Cases

- [x] Windows 100%, 125%, and 150% scaling show a centered, non-clipped gear.
- [x] A 52×100 viewport does not clip the gear or settings menu.
- [x] `prefers-reduced-motion` does not affect the static icon or menu behavior.
- [x] No double outline, solid center, or missing inner cutout.
- [x] The settings menu glyph still fits its fixed 16px grid column.

### Test

- [x] `node --test --test-name-pattern='settings gear uses the canonical Codex 20px artwork' scripts/test-icon-assets.mjs`
- [x] `node --test --test-name-pattern='composer width axis and active row styles ship in the generated bundle' scripts/test-theme.mjs`
- [x] `node --test --test-name-pattern='settings launcher: keeps compact geometry and theme isolation' scripts/test-client.mjs`
- [x] `node --test scripts/test-icon-assets.mjs scripts/test-theme.mjs`
- [x] `npm test`
- [x] No browser test skipped in the final full-suite run.

### Build

- [x] `npm run build` exits 0.
- [x] `lib/client.js` contains the canonical gear signatures `M9.99944 7.24939` and `M10.6391 1.67517`.
- [x] `lib/client.js` contains `.dsc-gear-button svg` with `var(--cx-icon-lg, 20px)`.
- [x] `git diff --check` exits 0.

### Lint

- [x] N/A: `package.json` has no `lint` script; no lint tooling was introduced.

### Typecheck

- [x] N/A: plain JavaScript with no typecheck script; `npm run build` is not a typecheck.

---

## Execution Log

Status: Completed.

### Step 1 Completed

Modified:
- `scripts/test-icon-assets.mjs`

Changes:
- Added the canonical Codex settings-gear contract test for the 20px grid, two paths, even-odd fill/clip rules, fill class, ARIA, and shared `PrototypeIcon` consumer.

Reason:
- Lock the correct artwork source and rendering contract before implementation.

Verification:
- RED observed: focused test failed because the legacy SVG lacked `dsc-rail__fill-icon` and used the old eight-tooth artwork.

### Step 2 Completed

Modified:
- `scripts/test-theme.mjs`
- `scripts/test-client.mjs`

Changes:
- Theme contract now expects `.dsc-gear-button svg` dimensions from `var(--cx-icon-lg, 20px)`.
- Browser fixture now asserts rail gear `[20, 20]`, fill without stroke for rail and menu gear, and menu leading glyphs remain `[16, 16]`.

Reason:
- Encode the visual requirements and protect against inherited-stroke regressions.

Verification:
- RED observed: generated CSS still contained 16px and Playwright measured rail gear `[16, 16]`.

### Step 3 Completed

Modified:
- `assets/icons.json`

Changes:
- Replaced only `settings` with the canonical Codex `gear` SVG (`viewBox="0 0 20 20"`, two `fill-rule="evenodd"` paths, `fill="currentColor"`, no `data-src` or fixed dimensions).

Reason:
- The legacy eight-tooth stroke approximation was not the Codex asset.

Verification:
- `assets/icons.json` parsed successfully.
- Canonical asset test passed.

### Step 4 Completed

Modified:
- `src/style.css`
- `lib/client.js` (generated)

Changes:
- Changed `.dsc-gear-button svg` from 16px to `var(--cx-icon-lg, 20px)`.
- Rebuilt the generated client bundle.

Reason:
- Restore the existing Codex large-icon axis while leaving the 16px app-menu glyph unchanged.

Verification:
- `npm run build` succeeded (`client 1013150 bytes`).
- Generated-bundle theme test passed.
- Playwright compact-geometry test passed with gear `[20, 20]`, menu glyphs `[16, 16]`, and fill-only paint.

### Step 5 Completed

Modified:
- This plan document.

Changes:
- Recorded the actual changed files, completed steps, environment-specific verification command, and visual/edge evidence.

Reason:
- Maintain an accurate final implementation record.

Verification:
- Full suite with installed DSH and Chrome-backed Playwright:
  `DSH_ASAR=... DSC_PLAYWRIGHT_PATH=... DSC_BROWSER_CHANNEL=chrome npm test`
  Result: `663 tests, 663 pass, 0 fail, 0 skipped`.
- Canvas render at dark and light themes: button `36×36`, SVG `20×20`, filled `currentColor`, `stroke: none`.
- DPR 1, 1.25, and 1.5 at `52×100` viewport: no horizontal or vertical overflow.
- `git diff --check` passed.

---

## Plan Adjustments

None. The implementation stayed within the planned seven-file scope; no product behavior or architecture changed.
