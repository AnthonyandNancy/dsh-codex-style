# Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the running “thinking” process-group header show only the plugin-owned “正在思考” label plus the host’s live reasoning summary, remove the host “正在分析请求” label from the visible header, and preserve the existing shimmer animation.

**Architecture:** Keep the DSH host `ChatGroupSeat` and its group data as the only source of truth. The host currently renders the group label and live summary as one text node under `[data-process-activity="thinking"] > [data-shimmer]`. A small DOM decorator in `src/body.js` splits that text at the host separator and writes the summary to a plugin-owned attribute; `src/body.css` renders “正在思考” plus that attribute through the existing `::before` shimmer, while the original host text remains in the DOM for fallback and accessibility. No host component is replaced and no new reasoning store is introduced.

**Tech Stack:** JavaScript client bundle (`src/body.js`), CSS (`src/body.css`), Node test runner, VM/browser fixtures using the installed DSH `app.asar`, Playwright/Chromium, and the existing `npm run build` pipeline.

## Global Constraints

- Only the files listed in §4 may be modified. Any additional file requires a Plan Adjustment and explicit approval before editing.
- Do not modify DSH host source, host packages, `src/host.mjs`, `cordis.patch.yml`, `package.json`, locale files, or unrelated UI.
- Do not add dependencies, services, persistence keys, network requests, or a second reasoning renderer.
- Do not replace `ChatGroupSeat`, `ReasoningRow`, or `ReasoningContent`; keep host reasoning data and expansion behavior unchanged.
- Preserve the existing shimmer visual: `dsc-body-thinking` keyframes, gradient colors, 250% background, 2s linear loop, and reduced-motion fallback.
- Preserve the original host text in the DOM. Do not use `innerHTML`, `textContent =`, or otherwise destroy host-rendered content.
- Preserve per-file line endings; `src/body.css` and the existing test files currently use CRLF where applicable.
- Do not hand-edit `lib/client.js`; regenerate it with `npm run build`.
- Do not commit, tag, publish, or push. The user requested implementation in the current workspace after plan approval.
- Test commands assume the installed DSH asar at `D:/Program Files/DeepSeekHarness/resources/app.asar`; if that path is unavailable, report the affected browser test as skipped, not passed.

---

## 1. Goal

### Modification goal

1. A running thinking process-group header displays exactly:
   - `正在思考 <host summary>` when the host summary is present.
   - `正在思考` when the host summary is empty.
2. The host-native label `正在分析请求` / `Analyzing the request` is not visible in that header.
3. The plugin’s existing shimmer animation remains on the visible “正在思考 + summary” text.
4. The summary updates live when the host updates `summary.runningDetail`.
5. The host’s original text remains in the DOM and the button receives an explicit matching accessible name.
6. Completed groups, tool groups, ordinary “思考” reasoning rows, and other process rows are unchanged.

### Not included

- No host `ChatGroupSeat` replacement or new group slot.
- No changes to the host reasoning body, `conversation.chat.reasoning.body`, or `ReasoningRow`.
- No new reasoning store, streaming protocol, Markdown renderer, or locale dictionary.
- No changes to the sidebar, header, composer, model selector, permissions, navigation, image annotations, or unrelated animations.
- No redesign of the disclosure row, group body, tool entrance, body smoothing, or whole-turn folding.
- No version bump, dependency update, changelog entry, or commit.

### Success criteria

- Running header visible pseudo-content is `正在思考 <summary>` and never contains `正在分析请求` or `Analyzing the request`.
- `getComputedStyle(thinkingText, '::before').animationName === 'dsc-body-thinking'`.
- The host live summary updates are reflected in the visible text and `aria-label` without remounting the header.
- The host shimmer decoration copy is hidden, so no duplicate/host-label highlight remains visible.
- The original text still contains the real summary for fallback/accessibility.
- Completed groups retain their original host title and no plugin pseudo-content.
- Ordinary reasoning rows still show “思考” and remain independently expandable.
- Existing tests, the real-host reasoning test, the work-steps regression, and `npm run build` pass.

---

## 2. Current Understanding

### 2.1 Host rendering and data flow

```text
DSH ChatGroupSeat
  -> useChatGroup(groupKey).data.summary
     -> summary.running === 'thinking'
     -> summary.runningDetail = live reasoning summary
  -> ProcessGroupHeader
     -> label = t('message.stepProcess.thinking')       // 正在分析请求
     -> detail = summary.runningDetail
     -> title = label + t('message.turnProcess.separator') + detail
     -> <button data-process-activity="thinking">
          <span data-shimmer>
            <span class="_content"><span class="_text">title</span></span>
            <span aria-hidden="true">host TextShimmer decoration</span>
          </span>
        </button>
```

The host label and summary are one text node. Therefore CSS alone cannot remove only the host label while keeping the dynamic summary. The host uses `TextShimmer active={!data.closed}`, so the `data-shimmer` attribute is present only on running rows; it is absent on completed groups. This is the discriminator that keeps this change scoped to running thinking headers.

### 2.2 Plugin rendering and existing behavior

- `src/body.js:1480 mountCodexBody` injects `BODY_CSS_TEXT` and starts body observers.
- `src/body.js:1020 mountBodyToolEntrance` explicitly excludes `thinking` from tool-title entrance handling.
- `src/body.css:36-56` currently injects `::before { content: '正在思考 · '; ... }` before the host text. It leaves the host label visible, producing:
  `正在思考 · 正在分析请求 · Need inspect commit ...`.
- `src/body.css:121` defines `dsc-body-thinking`; `src/body.css:229` currently targets `::after` in reduced-motion, which does not match the current `::before` implementation.
- The host decoration is a sibling `[aria-hidden="true"]` inside `[data-shimmer]`; the plugin currently only sets `position: relative` and does not hide it.

### 2.3 Relevant tests

- `scripts/test-body-reasoning.mjs` uses the real host `ChatGroupSeat` and `ReasoningRow` with a synthetic stream. It already asserts the old fixed `"正在思考 · "` prefix and the `dsc-body-thinking` animation.
- `scripts/test-body-work-steps.mjs` asserts completed group headers have `::before` content `none` and preserve “已完成分析”; the new selector must not match completed groups.
- `scripts/test-theme.mjs` asserts generated `BODY_CSS_TEXT` contains the old fixed prefix and animation keyframes.
- `lib/client.js` is generated by `scripts/build.mjs`; tests that read the package bundle must run after `npm run build`.

### 2.4 Confirmed impact range

Direct modifications:

- `src/body.js` — new idempotent DOM decorator and lifecycle mount.
- `src/body.css` — visible text, ellipsis, host-decoration hiding, reduced-motion correction.
- `scripts/test-body-reasoning.mjs` — real-host assertions for replacement, live update, narrow layout, cleanup.
- `scripts/test-theme.mjs` — generated CSS assertions.
- `lib/client.js` — generated output from `npm run build`.

No changes are needed to host packages, locale files, `conversation.chat.reasoning.body`, `CodexTurnProcess`, `mountBodyExpansion`, `mountBodySmoothing`, or `mountBodyToolEntrance`.

---

## 3. Implementation Steps

### Step 1

#### Target

- Files: `scripts/test-body-reasoning.mjs`, `scripts/test-theme.mjs`
- Tests/functions: real-host thinking-header assertions; generated-CSS assertions.

#### Current Behavior

- `scripts/test-body-reasoning.mjs` asserts `::before` content is the fixed `"正在思考 · "` and does not check that the host label is removed, that the summary updates, or that the host decoration is hidden.
- The fixture does not expose a way to update `summary.runningDetail`.
- `scripts/test-theme.mjs` asserts the old fixed prefix and does not assert the new attribute-driven content or the reduced-motion selector.

#### Change

1. In `scripts/test-body-reasoning.mjs`:

   Change the bundle export seam from:

   ```js
   pluginBundle = bundle.replace(marker, `module.exports.fixture={mountBodySmoothing,dscBodyIsRoot,mountBodyToolEntrance};${marker}`);
   ```

   to:

   ```js
   pluginBundle = bundle.replace(marker, `module.exports.fixture={mountBodySmoothing,dscBodyIsRoot,mountBodyToolEntrance,mountBodyThinkingHeader};${marker}`);
   ```

   Change the fixture translation so the group header uses a realistic host label while the ordinary reasoning row remains `Thinking`:

   ```js
   const translate=key=>({'message.think':'Thinking','message.stepProcess.thinking':'正在分析请求','row.running':'Running','tool.title.bash':'正在运行'}[key]||key);
   ```

   Add a fixture helper next to `text()`:

   ```js
   summary(detail){const next=new Map(groups.getSnapshot()),g=next.get('g');next.set('g',{...g,data:{...g.data,summary:{...g.data.summary,runningDetail:detail}}});groups.set(next);},
   ```

   After loading the plugin source, mount the new decorator:

   ```js
   await page.evaluate(() => {
     const compiled = window.loaded['@xinxing1708/dsh-codex-style']?.fixture;
     window.disposeThinkingHeader = (compiled?.mountBodyThinkingHeader ?? window.mountBodyThinkingHeader)(window.fixtureBodyContext);
   });
   ```

   Replace the old thinking-header assertions with:

   ```js
   const thinkingText = group.locator(':scope > [data-shimmer] > :first-child > :first-child');
   await thinkingText.waitFor({ state: 'visible' });
   assert.match((await thinkingText.textContent()).trim(), /Initial reasoning/,
     'host source text remains available for fallback and accessibility');
   assert.equal(
     await thinkingText.evaluate(node => getComputedStyle(node, '::before').content),
     '"正在思考 Initial reasoning."',
     'visible header uses the plugin label plus the host live summary');
   assert.doesNotMatch(
     await thinkingText.evaluate(node => getComputedStyle(node, '::before').content),
     /正在分析请求/,
     'host-native thinking label is not visible');
   assert.equal(
     await thinkingText.evaluate(node => getComputedStyle(node, '::before').animationName),
     'dsc-body-thinking',
     'plugin thinking shimmer remains active');
   assert.equal(await group.getAttribute('aria-label'), '正在思考 Initial reasoning.',
     'accessible name matches the visible plugin label and summary');
   assert.equal(
     await group.locator(':scope > [data-shimmer] > [aria-hidden="true"]').evaluate(node => getComputedStyle(node).display),
     'none',
     'host shimmer decoration is hidden to avoid the duplicate host label');
   ```

   After the existing `inlineText` assertion, add live-update and empty-summary checks:

   ```js
   await page.evaluate(() => window.fixture.summary('Updated live reasoning.'));
   await page.waitForFunction(() =>
     document.querySelector('[data-chat-group-key="g"] > div > [data-process-activity="thinking"]')?.getAttribute('aria-label') === '正在思考 Updated live reasoning.');
   assert.equal(
     await thinkingText.evaluate(node => getComputedStyle(node, '::before').content),
     '"正在思考 Updated live reasoning."',
     'live host summary updates the visible plugin text');

   await page.evaluate(() => window.fixture.summary(''));
   await page.waitForFunction(() =>
     document.querySelector('[data-chat-group-key="g"] > div > [data-process-activity="thinking"]')?.getAttribute('aria-label') === '正在思考');
   assert.equal(
     await thinkingText.evaluate(node => getComputedStyle(node, '::before').content),
     '"正在思考"',
     'empty host summary leaves only the plugin label');
   ```

   Add the narrow/long-summary check:

   ```js
   await page.evaluate(() => {
     document.getElementById('fixture').style.width = '240px';
     window.fixture.summary('Need inspect commit that introduced 2-row and worktrees. Maybe an existing plan with a long continuation.');
   });
   await page.waitForFunction(() =>
     document.querySelector('[data-chat-group-key="g"] > div > [data-process-activity="thinking"]')?.getAttribute('aria-label')?.includes('Need inspect commit'));
   const narrow = await group.evaluate(node => {
     const text = node.querySelector(':scope > [data-shimmer] > :first-child > :first-child');
     const before = getComputedStyle(text, '::before');
     return {
       button: node.getBoundingClientRect().width,
       text: text.getBoundingClientRect().width,
       fixture: document.getElementById('fixture').getBoundingClientRect().width,
       overflow: before.overflow,
       textOverflow: before.textOverflow,
       whiteSpace: before.whiteSpace,
     };
   });
   assert.ok(narrow.button <= narrow.fixture + 1, 'header stays within the fixture width');
   assert.ok(narrow.text <= narrow.button + 1, 'replacement text stays within the header');
   assert.equal(narrow.overflow, 'hidden');
   assert.equal(narrow.textOverflow, 'ellipsis');
   assert.equal(narrow.whiteSpace, 'pre');
   ```

   Before the final test cleanup, assert that unmounting removes plugin state:

   ```js
   await page.evaluate(() => window.disposeThinkingHeader());
   assert.equal(await thinkingText.getAttribute('data-dsc-body-thinking-detail'), null);
   assert.equal(await group.getAttribute('aria-label'), null);
   ```

   Add `window.disposeThinkingHeader();` to the final cleanup block alongside `window.disposeToolEntrance();` and `window.disposeSmoothing();`.

2. In `scripts/test-theme.mjs`, replace the old generated-CSS assertions with:

   ```js
   assert.match(css, /content:\s*'正在思考'\s*attr\(data-dsc-body-thinking-detail\)/,
     'generated CSS renders the plugin label plus the host summary attribute');
   assert.doesNotMatch(css, /content:\s*'正在思考 · '/,
     'generated CSS no longer hard-codes the old host-label prefix');
   assert.match(css, /@keyframes\s+dsc-body-thinking/,
     'generated CSS keeps the original thinking animation');
   assert.match(css, /\[data-process-activity="thinking"\][\s\S]*?\[aria-hidden="true"\][\s\S]*?\{\s*display:\s*none/,
     'generated CSS hides the host shimmer decoration for decorated thinking headers');
   assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\[data-dsc-body-thinking-detail\][^{]*::before\s*\{[^}]*animation:\s*none/,
     'reduced motion stops the replacement shimmer');
   ```

#### Reason

The current tests lock in the buggy fixed prefix. Tests must first describe the desired replacement text, live-update behavior, ellipsis, and cleanup before production code is changed. This is the RED phase.

#### Risk

- The test may fail as an error (`mountBodyThinkingHeader is not a function`) rather than an assertion until Step 2 lands. That is an expected “feature missing” failure.
- Updating the fixture translation must not change the ordinary reasoning-row title assertion (`Thinking`); only `message.stepProcess.thinking` is changed.
- The narrow-layout check must not depend on exact pixel text width; it only asserts containment and CSS ellipsis properties.

#### Verification

Run:

```bash
DSH_ASAR="D:/Program Files/DeepSeekHarness/resources/app.asar" node --test scripts/test-body-reasoning.mjs
node --test scripts/test-theme.mjs
```

Expected before implementation:

- `test-body-reasoning.mjs` fails because `mountBodyThinkingHeader` is absent (or, once Step 2 exists, because the old CSS still renders `"正在思考 · "`).
- `test-theme.mjs` fails the new `content: '正在思考' attr(...)` assertion and the old-prefix `doesNotMatch`.

### Step 2

#### Target

- File: `src/body.js`
- New module-level selectors/constants and `mountBodyThinkingHeader(ctx)`.
- Mount call inside `mountCodexBody(ctx)`.

#### Current Behavior

`src/body.js` has no logic that reads or decorates the running thinking group header. The host text remains `正在分析请求 · <summary>`. `mountBodyToolEntrance` explicitly excludes thinking rows and must remain untouched.

#### Change

Add these constants near the other body selectors (for example immediately after `DSC_BODY_EXPAND_CONTROL` at line 55):

```js
const DSC_BODY_THINKING_HOST = '[data-process-activity="thinking"]';
const DSC_BODY_THINKING_HEADER = `${DSC_BODY_THINKING_HOST}:has(> [data-shimmer])`;
const DSC_BODY_THINKING_TEXT = ':scope > [data-shimmer] > :first-child > :first-child';
const DSC_BODY_THINKING_DETAIL = 'data-dsc-body-thinking-detail';
const DSC_BODY_THINKING_LABEL = '正在思考';
```

Add `mountBodyThinkingHeader` before `mountBodyToolEntrance` (around line 1020):

```js
// 宿主把运行中思考组的标题和实时摘要渲染在同一个文本节点里。这里只把摘要
// 拆到插件属性上，交给样式显示“正在思考 + 摘要”；原文本保留给无障碍回退。
// data-shimmer 只存在于运行中的 TextShimmer，完成后的组不会命中。
function mountBodyThinkingHeader(ctx) {
  if (typeof MutationObserver !== 'function') return () => {};
  const decorated = new Set();
  const priorLabel = new WeakMap();
  const separator = () => ctx.get('locale')?.bind('chat')?.('message.turnProcess.separator') || ' · ';
  const decorate = header => {
    if (!header.isConnected || !header.matches(DSC_BODY_THINKING_HEADER)) return;
    const text = header.querySelector(DSC_BODY_THINKING_TEXT);
    if (!text) return;
    if (!decorated.has(header)) {
      decorated.add(header);
      priorLabel.set(header, header.getAttribute('aria-label'));
    }
    const raw = text.textContent ?? '';
    const mark = separator();
    const at = raw.indexOf(mark);
    const detail = at === -1 ? '' : raw.slice(at + mark.length);
    const attribute = detail === '' ? '' : ' ' + detail;
    const label = detail === '' ? DSC_BODY_THINKING_LABEL : DSC_BODY_THINKING_LABEL + ' ' + detail;
    if (text.getAttribute(DSC_BODY_THINKING_DETAIL) !== attribute) text.setAttribute(DSC_BODY_THINKING_DETAIL, attribute);
    if (header.getAttribute('aria-label') !== label) header.setAttribute('aria-label', label);
  };
  const forget = header => {
    if (!decorated.delete(header)) return;
    header.querySelector(`[${DSC_BODY_THINKING_DETAIL}]`)?.removeAttribute(DSC_BODY_THINKING_DETAIL);
    const previous = priorLabel.get(header);
    if (previous === null) header.removeAttribute('aria-label');
    else header.setAttribute('aria-label', previous);
    priorLabel.delete(header);
  };
  const hostOf = node => {
    const element = node instanceof Element ? node : node?.parentElement;
    return element?.closest?.(DSC_BODY_THINKING_HOST) ?? null;
  };
  const scan = root => {
    for (const header of root.querySelectorAll?.(DSC_BODY_THINKING_HEADER) ?? []) decorate(header);
  };
  scan(document);
  const observer = new MutationObserver(records => {
    const candidates = new Set();
    for (const record of records) {
      const header = hostOf(record.target);
      if (header) candidates.add(header);
      for (const node of record.addedNodes ?? []) {
        if (!(node instanceof Element)) continue;
        const owner = node.closest?.(DSC_BODY_THINKING_HOST);
        if (owner) candidates.add(owner);
        for (const inner of node.querySelectorAll?.(DSC_BODY_THINKING_HOST) ?? []) candidates.add(inner);
      }
    }
    for (const header of candidates) {
      if (header.isConnected && header.matches(DSC_BODY_THINKING_HEADER)) decorate(header);
      else forget(header);
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['data-process-activity', 'data-shimmer']
  });
  return () => {
    observer.disconnect();
    for (const header of [...decorated]) forget(header);
  };
}
```

In `mountCodexBody(ctx)`, add the lifecycle effect after the expansion effect and before the tool-entrance effect:

```js
ctx.effect(() => mountBodyThinkingHeader(ctx), 'codex-style: thinking header summary');
```

Do not change `DSC_BODY_TOOL_ACTIVITY`, `dscBodyGroupCall`, `mountBodyToolEntrance`, `mountBodyExpansion`, or `mountBodySmoothing`.

#### Reason

The host has no public slot for replacing only the group header text. A DOM decorator in the existing `mountCodexBody` lifecycle is the smallest change that can split the text without taking ownership of host stores or touching host source. The `data-shimmer` guard keeps the change limited to running rows.

#### Risk

- `MutationObserver` self-triggering: the observer does not watch `aria-label` or `data-dsc-body-thinking-detail`, so plugin writes do not create a loop.
- Completed groups lose `data-shimmer`; the observer must use a looser host selector (`DSC_BODY_THINKING_HOST`) to find and clear the header after `data-shimmer` disappears.
- Locale changes: the separator is read at decoration time from `ctx.locale.bind('chat')`; if locale is unavailable, the fallback is ` · `. If the separator cannot be found, detail is treated as empty and the header shows only “正在思考”.
- The host may add unrelated `aria-label`; the decorator stores and restores the prior value on cleanup.

#### Verification

Run:

```bash
node --check src/body.js
DSH_ASAR="D:/Program Files/DeepSeekHarness/resources/app.asar" node --test scripts/test-body-reasoning.mjs
```

Expected:

- `node --check` passes.
- The reasoning test now mounts the decorator and exposes `data-dsc-body-thinking-detail`; CSS-dependent assertions still fail until Step 3 (old prefix remains, host decoration visible, reduced-motion rule not corrected).

### Step 3

#### Target

- File: `src/body.css`
- Thinking-header block around lines 36-56 and the reduced-motion rule around line 229.

#### Current Behavior

The current rule only prepends `正在思考 · ` to the host’s existing `正在分析请求 · <summary>` text. The host label remains visible. The host shimmer decoration is still displayed, and reduced-motion still targets a non-existent `::after`.

#### Change

Replace the current thinking-header block:

```css
/* 思考保留插件原有文案和流光，并把宿主实时思考摘要接到同一行。
   宿主标题仍负责摘要文本与无障碍内容；插件只在文字前注入“正在思考 · ”。 */
body[data-dsc-codex-body] [data-process-activity="thinking"]:has(> [data-shimmer]) > [data-shimmer] { position: relative; }
body[data-dsc-codex-body] [data-process-activity="thinking"]:has(> [data-shimmer]) > [data-shimmer] > :first-child > :first-child {
  display: inline-flex;
  align-items: center;
  gap: 0;
}
body[data-dsc-codex-body] [data-process-activity="thinking"]:has(> [data-shimmer]) > [data-shimmer] > :first-child > :first-child::before {
  content: '正在思考 · ';
  color: transparent;
  background: linear-gradient(105deg, var(--dsc-body-running) 42%, var(--dsc-body-shimmer) 50%, var(--dsc-body-running) 58%);
  background-clip: text;
  background-size: 250% 100%;
  animation: dsc-body-thinking 2s linear infinite;
}
body[data-dsc-codex-body] [data-process-activity="thinking"]:has(> [data-shimmer]) > [data-shimmer] > :first-child > :first-child > :not(:first-child) {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
```

with:

```css
/* 运行中的思考组头只显示插件的“正在思考”和宿主实时摘要。
   宿主把标签和摘要渲染在同一个文本节点里，脚本把摘要拆到属性；
   原文本仍保留在 DOM，供无障碍和脚本未启用时回退。 */
body[data-dsc-codex-body] [data-process-activity="thinking"]:has(> [data-shimmer]) > [data-shimmer] { position: relative; max-width: 100%; min-width: 0; }
body[data-dsc-codex-body] [data-process-activity="thinking"]:has(> [data-shimmer]) > [data-shimmer] > :first-child { min-width: 0; max-width: 100%; }
body[data-dsc-codex-body] [data-process-activity="thinking"]:has(> [data-shimmer]) > [data-shimmer] > :first-child > :first-child[data-dsc-body-thinking-detail] {
  display: inline-block;
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0;
  line-height: 0;
}
body[data-dsc-codex-body] [data-process-activity="thinking"]:has(> [data-shimmer]) > [data-shimmer] > :first-child > :first-child[data-dsc-body-thinking-detail]::before {
  content: '正在思考' attr(data-dsc-body-thinking-detail);
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: pre;
  vertical-align: top;
  color: transparent;
  background: linear-gradient(105deg, var(--dsc-body-running) 42%, var(--dsc-body-shimmer) 50%, var(--dsc-body-running) 58%);
  background-clip: text;
  background-size: 250% 100%;
  animation: dsc-body-thinking 2s linear infinite;
  font-size: var(--dsh-content-font-size, 14px);
  line-height: calc(24px + var(--dsh-content-font-delta, 0px));
}
body[data-dsc-codex-body] [data-process-activity="thinking"]:has(> [data-shimmer] > :first-child > :first-child[data-dsc-body-thinking-detail]) > [data-shimmer] > [aria-hidden="true"] { display: none; }
```

The `data-dsc-body-thinking-detail` value written by Step 2 starts with one leading space when a summary exists, so the pseudo-content reads `正在思考 <summary>`; when the summary is empty, the attribute is empty and the content reads only `正在思考`.

Replace the reduced-motion rule:

```css
body[data-dsc-codex-body] [data-process-activity="thinking"]::after { animation: none !important; color: var(--dsc-body-running) !important; background: none !important; }
```

with:

```css
body[data-dsc-codex-body] [data-process-activity="thinking"]:has(> [data-shimmer]) > [data-shimmer] > :first-child > :first-child[data-dsc-body-thinking-detail]::before {
  animation: none !important;
  color: var(--dsc-body-running) !important;
  background: none !important;
}
```

Do not change the existing generic rules for hiding `[data-variant="think"]` leading icons, reasoning summary layout, tool intro, or the `dsc-body-thinking` keyframes.

#### Reason

The replacement pseudo-element is the smallest CSS mechanism that can show a different visible label while keeping the host’s original text in the DOM. `font-size: 0` hides only the source text; the pseudo-element restores the real font size. The `max-width`/ellipsis chain prevents long summaries from breaking the host row. Hiding only the decorated header’s host decoration removes the duplicate `正在分析请求` highlight while preserving the plugin animation.

#### Risk

- If the decorator is not mounted, the `[data-dsc-body-thinking-detail]` selector does not apply and the host text remains visible as a safe fallback.
- The pseudo-element must have an explicit font size and line height; otherwise it inherits `font-size: 0`/`line-height: 0` from the text span.
- `white-space: pre` is required to preserve the leading space supplied by the attribute; without it CSS collapses the separator.
- Hiding the host decoration must be scoped to decorated headers; otherwise a script-disabled fallback would lose its shimmer.
- Completed groups have no `data-shimmer` and will not match the selector; this preserves the existing work-steps test.

#### Verification

Run:

```bash
DSH_ASAR="D:/Program Files/DeepSeekHarness/resources/app.asar" node --test scripts/test-body-reasoning.mjs
node --test scripts/test-theme.mjs
```

Expected: both pass. In particular, the reasoning test should show `"正在思考 Initial reasoning."`, update to `"正在思考 Updated live reasoning."`, show only `"正在思考"` for an empty summary, and report hidden host decoration plus `dsc-body-thinking`.

### Step 4

#### Target

- File: `lib/client.js` (generated only)
- Command: `scripts/build.mjs`

#### Current Behavior

`lib/client.js` still embeds the old `src/body.css` and `src/body.js` content. Tests that read the package bundle will see the old prefix.

#### Change

Run:

```bash
npm run build
```

Do not manually edit `lib/client.js`. The build must regenerate the bundle from `src/client.js`, `src/body.js`, `src/body.css`, and the other existing inputs.

#### Reason

The package entry and generated-CSS tests consume `lib/client.js`. Source changes do not reach the shipped bundle until the build runs.

#### Risk

- The build may fail if the edited `src/body.js` has invalid syntax; `node --check` in Step 2 should catch syntax before building.
- The build may include unrelated concurrent changes in the workspace; only the thinking-header diff should be attributable to this plan. Inspect `git diff -- lib/client.js` for unexpected changes.
- Do not commit the generated file separately from the source changes.

#### Verification

Run:

```bash
npm run build
rg -n "正在思考|data-dsc-body-thinking-detail|dsc-body-thinking" lib/client.js
```

Expected:

- Build exits 0.
- `lib/client.js` contains `data-dsc-body-thinking-detail`, `content: '正在思考' attr(data-dsc-body-thinking-detail)`, and `@keyframes dsc-body-thinking`.
- `lib/client.js` no longer contains `content: '正在思考 · '`.

### Step 5

#### Target

- Whole repository verification and cleanup.
- Files: no new edits expected beyond Steps 1-4.

#### Current Behavior

N/A; this is the final gate after implementation.

#### Change

Run the full verification checklist in §5. If any command fails:
- Fix only in-scope code.
- Re-run the failed command.
- If the fix requires an extra file or scope change, stop and add a Plan Adjustment before editing.

#### Reason

The change touches host DOM observation and CSS shared with other process rows; the full suite plus the real-host reasoning/work-steps tests are needed to catch selector or animation regressions.

#### Risk

- Browser tests may skip if `DSH_ASAR`, Playwright, or Chromium is unavailable; report skipped tests explicitly.
- The full suite may contain concurrent unrelated changes; compare failures against the baseline and do not claim them as caused or fixed by this plan without evidence.

#### Verification

All commands in §5 pass, or skipped browser tests are listed with their skip reason.

---

## 4. Changed Files Tracking

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-08-thinking-header-live-summary-implementation-plan.md` | Add | Implementation plan for the thinking-header live-summary change |
| `scripts/test-body-reasoning.mjs` | Modify | Added real-host assertions for the replacement label, live summary update, empty summary, narrow ellipsis, hidden host shimmer copy, matching aria label, and disposal restoration |
| `scripts/test-theme.mjs` | Modify | Updated generated-CSS assertions for the attribute-driven content, host decoration hiding, and reduced-motion selector |
| `src/body.js` | Modify | Added `mountBodyThinkingHeader`, its selectors/constants, and lifecycle mounting in `mountCodexBody` |
| `src/body.css` | Modify | Replaced the fixed prefix with `正在思考` plus the summary attribute; added overflow/ellipsis, hid the host decoration, and corrected reduced-motion matching |
| `lib/client.js` | Modify (generated) | Regenerated by `npm run build` from the modified source |

During execution, update this table if any file is added, removed, or changed beyond the planned scope. Any such change requires a Plan Adjustment and approval before editing.

---

## 5. Verification Checklist

### 主流程验证

- [ ] Open a running session with a thinking process group and verify the visible header is `正在思考 <summary>` (or just `正在思考` when the summary is empty).
- [ ] Verify `正在分析请求` / `Analyzing the request` is not visible in that header.
- [ ] Verify the header’s `aria-label` matches the visible text exactly.
- [ ] Verify `getComputedStyle(thinkingText, '::before').animationName === 'dsc-body-thinking'` and the gradient sweep remains visible.
- [ ] Verify the host live summary updates in place as the reasoning stream continues.

### 关联流程验证

- [ ] Click the thinking group header and verify expansion/collapse still works and is not duplicated.
- [ ] Expand an ordinary “思考” reasoning row and verify its title, summary, and body are unchanged.
- [ ] Trigger a tool call and verify the tool group title remains host-owned and its entrance animation does not replay because of the new observer.
- [ ] Finish the turn and verify the completed group title is restored (`已完成分析` / host original) with no plugin pseudo-content.
- [ ] Verify the whole-turn “已处理” control, folded replies, and final answer are unaffected.

### 边界情况验证

- [ ] Empty `summary.runningDetail` shows only `正在思考`, with no trailing separator or stale host label.
- [ ] A long summary at a narrow width ellipsizes at the end and the header does not overflow its container.
- [ ] `prefers-reduced-motion: reduce` stops the replacement animation and keeps the text readable in the running color.
- [ ] Light and dark theme colors remain correct.
- [ ] Switching the host locale still strips the localized host label and shows the plugin “正在思考” label.
- [ ] Unmounting/disabling the plugin removes `data-dsc-body-thinking-detail` and the plugin `aria-label` and restores the host text.

### Test

- [ ] `node --check src/body.js`
- [ ] `node --check scripts/test-body-reasoning.mjs`
- [ ] `node --check scripts/test-theme.mjs`
- [ ] `DSH_ASAR="D:/Program Files/DeepSeekHarness/resources/app.asar" node --test scripts/test-body-reasoning.mjs`
- [ ] `DSH_ASAR="D:/Program Files/DeepSeekHarness/resources/app.asar" node --test scripts/test-body-work-steps.mjs`
- [ ] `node --test scripts/test-theme.mjs`
- [ ] `DSH_ASAR="D:/Program Files/DeepSeekHarness/resources/app.asar" npm test`
- [ ] `DSH_ASAR="D:/Program Files/DeepSeekHarness/resources/app.asar" DSH_BODY_BUNDLE="lib/client.js" node --test scripts/test-body-reasoning.mjs`

Expected: all runnable tests pass; any skipped browser test has an explicit reason. The work-steps test must continue to report `::before` content `none` for its completed group.

### Build

- [ ] `npm run build`
- [ ] Inspect the generated `lib/client.js` for the new CSS and decorator source.
- [ ] Confirm `lib/client.js` no longer contains the old fixed `content: '正在思考 · '`.

### Lint

- [ ] There is no `lint` script in `package.json`; do not invent one. Use `node --check` for syntax validation and report that no repository lint command exists.

### Typecheck

- [ ] There is no TypeScript or `typecheck` script in this repository; report typecheck as not applicable. The build’s `new Script(...)` syntax check and `node --check` are the available static checks.

---

## Plan Adjustment

None at planning time. If execution discovers that an extra file or a broader behavior change is required, stop before editing it and add a Plan Adjustment with:

- Original plan.
- New finding.
- Why the adjustment is necessary.
- New file/scope to modify.

Wait for approval before continuing.

## Execution Log

### Step 1 Completed

Modified:

- `scripts/test-body-reasoning.mjs`
- `scripts/test-theme.mjs`

Changes:

- Added the RED assertions for replacement text, live updates, empty summaries, narrow ellipsis, host-decoration hiding, aria-label matching, and teardown.
- Added the fixture `summary(detail)` helper and exported `mountBodyThinkingHeader` in the bundle test seam.

Reason:

- The existing tests encoded the buggy fixed prefix, so the desired behavior had to be specified before implementation.

Verification:

- `node --check` passed for both test files.
- `test-body-reasoning.mjs` failed with the expected missing `mountBodyThinkingHeader` error.
- `test-theme.mjs` failed the new attribute-driven content assertion, as expected.

### Step 2 Completed

Modified:

- `src/body.js`

Changes:

- Added the thinking-header selectors/constants.
- Added `mountBodyThinkingHeader(ctx)` with idempotent decoration, live mutation handling, aria-label preservation, and cleanup.
- Mounted it in the existing `mountCodexBody` lifecycle.

Reason:

- The host renders the label and summary in one text node; the decorator exposes the summary to CSS without destroying host content.

Verification:

- `node --check src/body.js` passed.
- The reasoning test advanced to the expected CSS failure, confirming the decorator was mounted and the old prefix remained.

### Step 3 Completed

Modified:

- `src/body.css`

Changes:

- Replaced the fixed `正在思考 · ` prefix with `正在思考` plus `attr(data-dsc-body-thinking-detail)`.
- Added width, overflow, and ellipsis rules.
- Hid the host shimmer decoration only for decorated running headers.
- Corrected reduced motion to target the actual `::before` pseudo-element.

Reason:

- The visible header must show only the plugin label and host live summary while retaining the existing shimmer animation.

Verification:

- The real-host reasoning test passed all new assertions, including live update, empty summary, narrow width, host-decoration hiding, animation name, and teardown.
- `node --check` passed.

### Step 4 Completed

Modified:

- `lib/client.js` (generated)

Changes:

- Regenerated the package bundle with `npm run build`.

Reason:

- Published client entry and generated-CSS tests read `lib/client.js`.

Verification:

- `npm run build` exited 0.
- The bundle contains `data-dsc-body-thinking-detail`, the new content rule, and `@keyframes dsc-body-thinking`.
- The old fixed `content: '正在思考 · '` is absent.

### Step 5 Completed

Modified:

- None beyond Steps 1-4.

Changes:

- Ran the verification checklist in the isolated worktree.

Reason:

- Required final regression gate before merging.

Verification:

- `DSH_ASAR=... node --test scripts/test-body-reasoning.mjs` passed (source).
- `DSH_ASAR=... DSH_BODY_BUNDLE=lib/client.js node --test scripts/test-body-reasoning.mjs` passed (bundle).
- `node --test scripts/test-theme.mjs` passed (13/13).
- `DSH_ASAR=... npm test` passed on rerun: 287 passed, 0 failed, 19 skipped.
- `test-body-work-steps.mjs` is timing-sensitive standalone: it failed intermittently both on pristine `main` and on this branch, then passed within the full suite. No source change was made for it.
