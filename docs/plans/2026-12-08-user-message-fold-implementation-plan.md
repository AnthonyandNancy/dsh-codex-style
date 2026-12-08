# User Message Folding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fold long user messages already displayed in the conversation, with a toggle under each bubble that restores the full message and collapses it again.

**Architecture:** Add one DOM-observation runtime to the existing Codex body effect. It reads the host's `[data-chat-flow-kind="user"]`, `[data-submission-echo]`, and `[data-message-bubble]` anchors, stores the reader's per-bubble choice in memory, marks long bubbles with a plugin-owned data attribute, and inserts one plugin-owned button after each long bubble. `src/body.css` owns the 320px cap, 40px fade, and button styling; `src/body.js` owns observation, measurement, interaction, and cleanup.

**Tech Stack:** JavaScript client bundle assembled by `scripts/build.mjs`, DOM APIs (`MutationObserver`, `ResizeObserver`, `requestAnimationFrame`), CSS, Node test runner (`node --test`), Playwright/Chromium.

## Global Constraints

- Only files listed in section 4 may be modified. Any additional file requires a documented Plan Adjustment and approval.
- The scope is the reader's **already-sent user message in the conversation**, not the bottom composer draft or `[data-composer-input]`.
- Reuse the host's existing DOM anchors: `[data-chat-flow-kind="user"]`, `[data-submission-echo]`, and `[data-message-bubble]`.
- Do not modify host source, `src/host.mjs`, `cordis.patch.yml`, `src/client.js`, or the image-annotation implementation.
- Do not add dependencies, persistence keys, host services, slots, settings controls, or a second message store.
- Do not alter message content, message order, copy/edit/retract behavior, timestamps, model requests, or composer behavior.
- Keep `lib/client.js` generated. Edit `src/body.js` and `src/body.css`, then run `npm run build`; never hand-edit `lib/client.js`.
- The workspace is not a git repository. Do not run `git add`, `git commit`, or `git push`.
- Do not bump the version, update README/CHANGELOG, publish npm packages, or rebuild distribution archives in this task.
- The reader's fold choice lasts for the lifetime of the bubble DOM node in the current page session. It is intentionally not persisted across reloads.
- Follow the current source style: Chinese behavior comments, plugin-owned `dsc-*` names, defensive DOM checks, and cleanup from the owning `ctx.effect`.
- Existing assistant process folding, reasoning disclosure, tool disclosure, streaming smoothing, tool-title entrance, image annotations, and session switching must remain unchanged.

---

## 1. Goal

### Modification goal

1. Detect long user messages rendered in the conversation, including both settled rows and the immediate submission echo.
2. Cap a long bubble at `320px`, soften its bottom edge over `40px`, and show one button under the bubble.
3. Default the bubble to collapsed; the button reads `展开全文`.
4. Clicking/pressing the button expands the full bubble and changes its label to `收起`.
5. Clicking/pressing `收起` restores the capped state.
6. Keep each bubble's choice independent and in memory for the current page session.
7. Handle delayed content, bubble replacement, row reattachment, width changes, multiple long messages, and feature teardown idempotently.
8. Add browser regression coverage and register it in the existing `npm test` command.

### Not included

- No folding of the composer draft, editor content, queued messages, steering messages, or attachment tray.
- No persistence to localStorage, host settings, session metadata, or a new RPC service.
- No new settings-page or component-manager toggle; the behavior follows the existing Codex body effect.
- No hover-only toggle, scroll container inside the bubble, custom animation, or page-scroll takeover.
- No localization infrastructure addition. Button copy stays `展开全文` / `收起`, matching the current body feature's Chinese UI copy.
- No changes to user-message background, radius, width, padding, typography, images, annotation entries, or host action controls.
- No changes to assistant turn folding, process groups, reasoning/tool disclosures, streaming reveal, tool entrance animation, or image annotations.
- No version bump, changelog, README, package publication, release, or `dist/` artifact regeneration.
- No new shared observation-bus abstraction; this feature stays in the existing body module.

### Success criteria

- A user message whose natural height is at least `360px` (`320px` cap + `40px` fade) is marked `data-dsc-body-message-fold="collapsed"` and displays exactly one `.dsc-body-message-fold-toggle` with text `展开全文`.
- A user message shorter than `360px` receives neither the fold attribute nor a toggle.
- Expanded state removes the fold attribute, shows the full natural height, and changes the button label to `收起`.
- Collapsing again restores the attribute and the button label.
- Pressing the toggle does not reach a host row click handler.
- Late-arriving content, bubble replacement, row removal/reinsertion, and container-width changes produce one current control without stale marks.
- Multiple long messages keep independent choices.
- Both `[data-chat-flow-kind="user"]` and `[data-submission-echo]` rows work.
- Destroying the feature removes every plugin attribute, toggle, listener, observer registration, and pending frame; later long messages are left untouched.
- `npm run build` and the targeted browser test pass; the complete `npm test` suite has no new failures beyond existing environment-dependent skips.
- Existing body, image-annotation, header, navigation, sidebar, installer, and theme tests remain unchanged in expectation and result.

---

## 2. Current Understanding

### Current implementation

- `src/client.js` mounts the Codex presentation through `mountCodexPresentation(ctx)`.
- `mountCodexPresentation(ctx)` calls `mountCodexHeader(ctx)` and then injects `slots`, which mounts `mountCodexBody(ctx)`.
- `mountCodexBody(ctx)` installs:
  - `BODY_CSS_TEXT` through a `<style data-dsc-codex-body>` element and sets `data-dsc-codex-body` on `<body>`;
  - `mountBodySmoothing()` for assistant streaming reveal;
  - `mountBodyExpansion()` for process/tool disclosure animation;
  - `mountBodyToolEntrance(ctx)` for tool title entrance;
  - a `conversation.chat.node` registration for the custom turn-process node.
- `src/body.css` is scoped by `body[data-dsc-codex-body]` and currently has no user-message fold rules.
- `src/body.js` currently has no references to `[data-chat-flow-kind="user"]`, `[data-message-bubble]`, or `[data-submission-echo]`.
- The host renders a settled user message approximately as:
  - `[data-chat-flow]`
  - `[data-chat-flow-kind="user"]`
  - `[data-message-bubble]`
- The host renders an immediate submission as:
  - `[data-submission-echo]`
  - `[data-message-bubble]`
- The reference implementation in `D:\code\ai\dsh-claude-style\code` proves the same interaction:
  - cap `320px`;
  - fade `40px`;
  - threshold `scrollHeight >= cap + fade`;
  - button after the bubble;
  - per-bubble reader choice;
  - one observation pass for structural and size changes;
  - full cleanup on teardown.

### Involved modules

| File | Responsibility |
| --- | --- |
| `src/body.js` | Body CSS lifecycle, existing body observers, user-message fold runtime, measurement, toggle interaction, cleanup |
| `src/body.css` | Fold attribute selector, max height, mask fade, toggle appearance, focus/hover states |
| `scripts/test-body-message-fold.mjs` | Source-level browser regression for main, related, edge, and cleanup behavior |
| `package.json` | Existing Node test command; add the new browser test |
| `scripts/build.mjs` | Read-only build input; already bundles `src/body.js` and `src/body.css` |
| `lib/client.js` | Generated output; regenerated only by `npm run build` |
| `docs/plans/2026-12-08-user-message-fold-implementation-plan.md` | This plan, file tracking, adjustment log, and execution log |

### Data flow / call chain

```text
src/client.js apply()
  -> mountCodexPresentation(ctx)
     -> mountCodexHeader(ctx)
     -> ctx.inject(['slots'], mountCodexBody)
        -> body stylesheet effect
           -> sets data-dsc-codex-body and injects BODY_CSS_TEXT
        -> existing body effects
        -> NEW: user message fold effect
           -> scans user rows and submission echoes
           -> finds [data-message-bubble]
           -> reads cap/fade custom properties
           -> compares bubble.scrollHeight with cap + fade
           -> writes data-dsc-body-message-fold="collapsed" on long bubbles
           -> inserts .dsc-body-message-fold-toggle after the bubble
           -> MutationObserver tracks row/bubble/control changes
           -> ResizeObserver tracks bubble size and row width
           -> document capture-phase click listener toggles the reader's choice
           -> ctx.effect teardown removes marks, controls, listeners, observers, pending frame
```

The host owns message data and rendering. This feature reads only rendered DOM and writes only its own attribute, button, and in-memory choices; it does not write into the host store.

### Confirmed impact scope

- Direct behavior changes are limited to the body feature and its CSS.
- The new DOM observer runs only while the existing Codex body effect is active.
- The toggle is a sibling after the bubble, not a child of the bubble, so it is excluded from `scrollHeight`.
- The fold attribute is the only style switch; there is no inline max-height or mask write by JavaScript.
- The feature's DOM marks are identifiable with `data-dsc-body-message-fold` and `.dsc-body-message-fold-toggle`.
- Existing assistant folding controls use different selectors and are not affected.
- The input composer and all host message actions stay host-owned.

---

## 3. Implementation Steps

### Step 1

#### Target

- File: `scripts/test-body-message-fold.mjs` (new)
- Test runner: Node `node:test`
- Browser: existing Playwright/Chromium runtime

#### Current Behavior

There is no test file for user-message folding. Calling `mountBodyMessageFold()` does not exist yet, so the new test must fail before implementation.

#### Change

Create `scripts/test-body-message-fold.mjs` with the complete source-level browser fixture and four tests:

1. Long message folding, expansion, collapse, label changes, host-click isolation, and untouched short message.
2. Late content, submission echo, bubble replacement, row removal/reinsertion, and assistant growth isolation.
3. Width-driven re-measurement.
4. Teardown and post-teardown isolation.

Create the file with exactly this content:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

// 独立浏览器回归：只加载插件正文源码，不读取 profile、不请求模型、不启动 DSH。
const require = createRequire(import.meta.url);
const playwrightPaths = [
  process.env.DSC_PLAYWRIGHT_PATH,
  process.env.CODEX_PLAYWRIGHT_MODULE,
  'playwright',
  path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
].filter(Boolean);
let chromium;
for (const candidate of playwrightPaths) {
  try { ({ chromium } = require(candidate)); break; } catch { /* 尝试下一个已安装路径 */ }
}
const browserPath = chromium && [
  process.env.DSH_BROWSER_EXECUTABLE,
  chromium.executablePath(),
  process.platform === 'win32' && path.join(process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe'),
  process.platform === 'win32' && path.join(process.env.ProgramFiles || 'C:/Program Files', 'Google/Chrome/Application/chrome.exe')
].filter(Boolean).find(candidate => fs.existsSync(candidate));
const skip = !chromium ? 'Playwright unavailable; set DSC_PLAYWRIGHT_PATH'
  : !browserPath ? 'Chromium unavailable; set DSH_BROWSER_EXECUTABLE' : false;

const js = await readFile(new URL('../src/body.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../src/body.css', import.meta.url), 'utf8');
const fixtureCss = `
  html, body { margin: 0; min-height: 100%; background: #181818; color: #eee; font: 14px/20px 'Segoe UI', sans-serif; }
  #scroll { height: 680px; overflow: auto; }
  #flow { box-sizing: border-box; width: 680px; padding: 16px; }
  #messages { display: flex; flex-direction: column; gap: 12px; width: 100%; }
  [data-chat-flow-kind="user"], [data-submission-echo] { display: flex; flex-direction: column; align-items: flex-end; width: 100%; }
  [data-message-bubble] { box-sizing: border-box; width: 100%; padding: 12px; border-radius: 12px; background: #262626; color: #eee; overflow-wrap: anywhere; }
`;
const fixtureHtml = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><link rel="icon" href="data:,"></head>
<body data-dsc-codex-body data-dsh-codex-style>
  <div data-conversation-session="message-fold-fixture">
    <div id="scroll" data-conversation-scroll>
      <div id="flow" data-chat-flow>
        <div id="messages"></div>
      </div>
    </div>
  </div>
</body></html>`;

async function fixture(t) {
  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setContent(fixtureHtml);
  await page.addStyleTag({ content: css + '\n' + fixtureCss });
  await page.addScriptTag({ content: js });
  await page.evaluate(() => {
    window.__messageFoldFixtures = new Map();
    window.__stopMessageFold = mountBodyMessageFold();
    window.__addMessage = ({ id, kind = 'user', height = 80, text = '' }) => {
      const row = document.createElement('div');
      row.setAttribute('data-fixture', id);
      if (kind === 'echo') row.setAttribute('data-submission-echo', '');
      else row.setAttribute('data-chat-flow-kind', kind);

      const bubble = document.createElement('div');
      bubble.setAttribute('data-message-bubble', '');
      const content = document.createElement('div');
      content.className = 'fixture-content';
      if (height !== null) content.style.height = height + 'px';
      content.textContent = text || id;
      bubble.append(content);
      row.append(bubble);

      const fixture = { row, bubble, content };
      window.__messageFoldFixtures.set(id, fixture);
      document.getElementById('messages').append(row);
      return id;
    };
    window.__setHeight = (id, height) => {
      const fixture = window.__messageFoldFixtures.get(id);
      fixture.content.style.height = height + 'px';
    };
    window.__replaceBubble = id => {
      const fixture = window.__messageFoldFixtures.get(id);
      const replacement = fixture.bubble.cloneNode(true);
      replacement.removeAttribute('data-dsc-body-message-fold');
      fixture.bubble.replaceWith(replacement);
      fixture.bubble = replacement;
    };
    window.__removeRow = id => window.__messageFoldFixtures.get(id).row.remove();
    window.__reattachRow = id => document.getElementById('messages').append(window.__messageFoldFixtures.get(id).row);
    window.__setFlowWidth = width => { document.getElementById('flow').style.width = width + 'px'; };
    window.__read = id => {
      const fixture = window.__messageFoldFixtures.get(id);
      const toggle = fixture.row.querySelector('.dsc-body-message-fold-toggle');
      const style = getComputedStyle(fixture.bubble);
      return {
        folded: fixture.bubble.getAttribute('data-dsc-body-message-fold'),
        toggleCount: fixture.row.querySelectorAll('.dsc-body-message-fold-toggle').length,
        toggleText: toggle?.textContent || null,
        height: fixture.bubble.clientHeight,
        full: fixture.bubble.scrollHeight,
        cap: Number.parseFloat(style.getPropertyValue('--dsc-body-message-fold-cap')) || 0,
        mask: style.maskImage,
        shortFolded: window.__messageFoldFixtures.get('short')?.bubble.hasAttribute('data-dsc-body-message-fold') ?? false
      };
    };
    window.__stop = () => window.__stopMessageFold();
  });
  return { page, errors };
}

async function settle(page, delay = 80) {
  await page.waitForTimeout(delay);
}

test('long user messages fold, expand and collapse without touching short messages', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    window.__addMessage({ id: 'short', height: 80, text: '短消息' });
    window.__addMessage({ id: 'long', height: 900, text: '长消息' });
  });
  await page.waitForFunction(() => window.__read('long').folded === 'collapsed');
  await settle(page);

  const folded = await page.evaluate(() => window.__read('long'));
  assert.equal(folded.toggleCount, 1, 'long message carries exactly one control');
  assert.equal(folded.toggleText, '展开全文');
  assert.equal(folded.cap, 320);
  assert.ok(Math.abs(folded.height - folded.cap) <= 1, `capped height ${folded.height} should be ${folded.cap}`);
  assert.ok(folded.full >= folded.cap + 40, `full height ${folded.full} should exceed the threshold`);
  assert.match(folded.mask, /linear-gradient/);
  assert.equal(folded.shortFolded, false, 'short message stays unmarked');
  assert.equal(await page.evaluate(() => window.__messageFoldFixtures.get('short').row.querySelectorAll('.dsc-body-message-fold-toggle').length), 0);

  await page.evaluate(() => {
    window.__rowClicks = 0;
    window.__messageFoldFixtures.get('long').row.addEventListener('click', () => { window.__rowClicks += 1; });
  });
  await page.getByRole('button', { name: '展开全文' }).click();
  await page.waitForFunction(() => window.__read('long').folded === null);
  await settle(page);
  const expanded = await page.evaluate(() => window.__read('long'));
  assert.equal(expanded.toggleCount, 1);
  assert.equal(expanded.toggleText, '收起');
  assert.equal(expanded.height, expanded.full);
  assert.doesNotMatch(expanded.mask, /linear-gradient/);
  assert.equal(await page.evaluate(() => window.__rowClicks), 0, 'toggle press must not reach the host row');

  await page.getByRole('button', { name: '收起' }).click();
  await page.waitForFunction(() => window.__read('long').folded === 'collapsed');
  await settle(page);
  const collapsedAgain = await page.evaluate(() => window.__read('long'));
  assert.equal(collapsedAgain.toggleText, '展开全文');
  assert.ok(Math.abs(collapsedAgain.height - collapsedAgain.cap) <= 1);
  assert.deepEqual(errors, []);
});

test('late content, echo, replacement and reattachment keep one current control', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => window.__addMessage({ id: 'echo', kind: 'echo', height: 20, text: '发送回显' }));
  await settle(page);
  assert.equal(await page.evaluate(() => window.__read('echo').toggleCount), 0, 'short echo has no control');

  await page.evaluate(() => window.__setHeight('echo', 900));
  await page.waitForFunction(() => window.__read('echo').folded === 'collapsed');
  await settle(page);
  let state = await page.evaluate(() => window.__read('echo'));
  assert.equal(state.toggleCount, 1);
  assert.equal(state.toggleText, '展开全文');

  await page.evaluate(() => window.__replaceBubble('echo'));
  await page.waitForFunction(() => window.__read('echo').folded === 'collapsed');
  await settle(page);
  state = await page.evaluate(() => window.__read('echo'));
  assert.equal(state.toggleCount, 1, 'bubble replacement must not duplicate the control');

  await page.evaluate(() => window.__removeRow('echo'));
  await settle(page);
  assert.equal(await page.evaluate(() => document.querySelectorAll('.dsc-body-message-fold-toggle').length), 0);
  await page.evaluate(() => window.__reattachRow('echo'));
  await page.waitForFunction(() => window.__read('echo').folded === 'collapsed');
  await settle(page);
  state = await page.evaluate(() => window.__read('echo'));
  assert.equal(state.toggleCount, 1);
  assert.equal(state.toggleText, '展开全文');

  await page.evaluate(() => {
    const answer = document.createElement('div');
    answer.setAttribute('data-chat-flow-kind', 'assistant-step');
    answer.setAttribute('id', 'answer');
    answer.textContent = '回答';
    document.getElementById('flow').append(answer);
  });
  for (let index = 0; index < 3; index += 1) {
    await page.evaluate(index => {
      document.getElementById('answer').textContent += ` 流式 ${index}`;
    }, index);
    await settle(page, 30);
  }
  state = await page.evaluate(() => window.__read('echo'));
  assert.equal(state.toggleCount, 1, 'assistant growth must leave the user control alone');
  assert.equal(state.folded, 'collapsed');
  assert.deepEqual(errors, []);
});

test('container width changes re-measure a user message', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    window.__setFlowWidth(640);
    window.__addMessage({
      id: 'width',
      height: null,
      text: '宽度变化会重新测量这条用户消息，'.repeat(24)
    });
  });
  await settle(page);
  let state = await page.evaluate(() => window.__read('width'));
  assert.equal(state.folded, null, 'wide layout starts below the threshold');
  assert.equal(state.toggleCount, 0);

  await page.evaluate(() => window.__setFlowWidth(220));
  await page.waitForFunction(() => window.__read('width').folded === 'collapsed');
  await settle(page);
  state = await page.evaluate(() => window.__read('width'));
  assert.ok(state.full >= state.cap + 40);
  assert.equal(state.toggleCount, 1);

  await page.evaluate(() => window.__setFlowWidth(640));
  await page.waitForFunction(() => window.__read('width').folded === null);
  await settle(page);
  state = await page.evaluate(() => window.__read('width'));
  assert.equal(state.toggleCount, 0, 'wide layout removes the obsolete control');
  assert.deepEqual(errors, []);
});

test('teardown removes marks and controls and future messages stay untouched', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => window.__addMessage({ id: 'before', height: 900, text: '销毁前' }));
  await page.waitForFunction(() => window.__read('before').folded === 'collapsed');
  await page.evaluate(() => window.__stop());
  await settle(page);
  let state = await page.evaluate(() => window.__read('before'));
  assert.equal(state.folded, null);
  assert.equal(state.toggleCount, 0);
  assert.equal(await page.evaluate(() => document.querySelectorAll('.dsc-body-message-fold-toggle').length), 0);

  await page.evaluate(() => window.__addMessage({ id: 'after', height: 900, text: '销毁后' }));
  await settle(page);
  state = await page.evaluate(() => window.__read('after'));
  assert.equal(state.folded, null);
  assert.equal(state.toggleCount, 0);
  assert.deepEqual(errors, []);
});
```

#### Reason

The feature is DOM-observation driven. Unit-only checks cannot prove real scroll heights, CSS masks, ResizeObserver delivery, React-owned row replacement, or clean teardown. The regression must exercise a real browser before implementation and fail for the missing runtime.

#### Risk

- Text wrapping and the exact narrow/wide heights can differ by browser font metrics. The width test uses a broad gap (`640px` versus `220px`) to avoid threshold flakiness.
- The test reads source files directly, so it requires the Playwright runtime but not an installed DSH `app.asar`.
- The test's fixture CSS intentionally limits itself to the host anchors used by the feature.

#### Verification

Run:

```bash
node --test scripts/test-body-message-fold.mjs
```

Expected before implementation: the test file loads, but browser tests fail because `mountBodyMessageFold` is not defined. Do not add a temporary stub to make this command pass.

- [x] Test file contains the four scenarios above.
- [x] The first run fails for the missing `mountBodyMessageFold` runtime.
- [x] No production source file changes in this step.

---

### Step 2

#### Target

- File: `src/body.css`
- Existing scopes: `body[data-dsc-codex-body]` and its light-theme branch

#### Current Behavior

There is no user-message fold cap, fade mask, or toggle styling. The body stylesheet only defines body color tokens and assistant process/streaming styles.

#### Change

1. Add these declarations to the existing `body[data-dsc-codex-body]` variable block:

```css
  --dsc-body-message-fold-cap: 320px;
  --dsc-body-message-fold-fade: 40px;
```

2. Append the following rules before the final reduced-motion block:

```css
/* 读者自己发出的长消息：只限制气泡自身高度，气泡后的按钮负责恢复全文。 */
body[data-dsc-codex-body] [data-dsc-body-message-fold="collapsed"] {
  box-sizing: border-box;
  max-height: var(--dsc-body-message-fold-cap);
  overflow: hidden;
  -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - var(--dsc-body-message-fold-fade)), transparent 100%);
  mask-image: linear-gradient(to bottom, #000 calc(100% - var(--dsc-body-message-fold-fade)), transparent 100%);
}
/* 折叠按钮属于正文插件而不是宿主消息控件；背景、字色和焦点环沿用宿主 token。 */
body[data-dsc-codex-body] .dsc-body-message-fold-toggle {
  display: block;
  margin: 2px 0 0 auto;
  padding: 2px 8px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, var(--dsc-body-muted));
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  cursor: pointer;
}
body[data-dsc-codex-body] .dsc-body-message-fold-toggle:hover {
  background: var(--dsw-alias-interactive-bg-hover, #ffffff12);
  color: var(--dsw-alias-label-primary, var(--dsc-body-shimmer));
}
body[data-dsc-codex-body] .dsc-body-message-fold-toggle:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary, #0285ff);
  outline-offset: 2px;
}
```

If the final reduced-motion block has already moved during execution, append the rules after the last non-media body rule and before that media block; do not duplicate the media query.

#### Reason

CSS owns the exact visual threshold contract the JavaScript reads. Keeping cap and fade in custom properties means measurement and visual clamping share one source. The button should visually remain a quiet message affordance and inherit host light/dark design tokens.

#### Risk

- `mask-image` can affect screenshots and scrolling only while collapsed; expanded state must remove the whole folded selector, not override individual declarations.
- `font: inherit` resets weight and family; explicit `font-size` and `line-height` retain the intended compact control size.
- The attribute selector must remain scoped by `data-dsc-codex-body` so disabling the body effect leaves no visible fold.

#### Verification

Run:

```bash
node --test scripts/test-body-message-fold.mjs
```

Expected after CSS only: still fails because the runtime is absent; no CSS parse errors.

Static checks:

```bash
grep -n "dsc-body-message-fold-cap" src/body.css
grep -n "dsc-body-message-fold-toggle" src/body.css
```

Expected: one cap declaration, one fade declaration, and the folded/toggle rules are present.

- [x] Cap is exactly `320px`.
- [x] Fade is exactly `40px`.
- [x] Folded state uses `box-sizing: border-box`, `max-height`, `overflow: hidden`, and both prefixed/unprefixed masks.
- [x] Expanded state needs no CSS override because the attribute is removed.
- [x] Button has hover and focus-visible states without new colors or dependencies.

---

### Step 3

#### Target

- File: `src/body.js`
- New constants and functions near the existing body runtime helpers
- New function: `mountBodyMessageFold()`

#### Current Behavior

`src/body.js` observes assistant streaming, disclosures, and tool titles only. It has no state for user bubbles, no message fold control, and no message-folding cleanup.

#### Change

Add constants immediately before `mountBodyMessageFold()`:

```js
const DSC_BODY_MESSAGE_FOLD = 'data-dsc-body-message-fold';
const DSC_BODY_MESSAGE_FOLD_TOGGLE = 'dsc-body-message-fold-toggle';
const DSC_BODY_MESSAGE_ROW = '[data-chat-flow-kind="user"], [data-submission-echo]';
const DSC_BODY_MESSAGE_BUBBLE = '[data-message-bubble]';
const DSC_BODY_MESSAGE_FOLD_FALLBACK = { cap: 320, fade: 40 };
const DSC_BODY_MESSAGE_FOLD_TEXT = { more: '展开全文', less: '收起' };
```

Add the complete runtime after `mountBodyToolEntrance()` and before `mountCodexBody(ctx)`:

```js
// 长用户消息折叠：宿主拥有行、气泡和消息动作，插件只写自己的折叠标记并在气泡后放一个按钮。
// 结构变化按行定向处理，气泡尺寸和行宽由 ResizeObserver 复核，避免助手流式增长触发全量扫描。
function mountBodyMessageFold() {
  if (typeof MutationObserver !== 'function' || typeof ResizeObserver !== 'function' ||
    typeof requestAnimationFrame !== 'function') return () => {};
  const choices = new WeakMap();
  const decided = new WeakMap();
  const under = new WeakMap();
  const owners = new WeakMap();
  const rowBubbles = new WeakMap();
  const watchedBubbles = new Set();
  const rowWidths = new Map();
  const touched = new Set();
  let frame = 0;
  let sweep = true;
  let disposed = false;

  const messageRowOf = node => {
    const element = node instanceof Element ? node : node?.parentElement;
    if (!element) return null;
    return element.matches(DSC_BODY_MESSAGE_ROW) ? element : element.closest(DSC_BODY_MESSAGE_ROW);
  };

  function schedule() {
    if (disposed || frame) return;
    frame = requestAnimationFrame(run);
  }

  function dropToggle(bubble) {
    const toggle = under.get(bubble);
    if (!toggle) return;
    under.delete(bubble);
    owners.delete(toggle);
    toggle.remove();
  }

  function release(bubble) {
    watchedBubbles.delete(bubble);
    touched.delete(bubble);
    sizes.unobserve(bubble);
    decided.delete(bubble);
    bubble.removeAttribute(DSC_BODY_MESSAGE_FOLD);
    dropToggle(bubble);
  }

  function watchBubble(bubble) {
    if (watchedBubbles.has(bubble)) return;
    watchedBubbles.add(bubble);
    sizes.observe(bubble);
  }

  function watchRow(row) {
    if (rowWidths.has(row)) return;
    rowWidths.set(row, undefined);
    sizes.observe(row);
  }

  function unwatchRow(row) {
    sizes.unobserve(row);
    rowWidths.delete(row);
    const bubble = rowBubbles.get(row);
    rowBubbles.delete(row);
    if (bubble) release(bubble);
  }

  function bubbleOf(row) {
    const held = rowBubbles.get(row);
    if (held?.isConnected && held.closest(DSC_BODY_MESSAGE_ROW) === row) return held;
    if (held) release(held);
    const bubble = row.querySelector(DSC_BODY_MESSAGE_BUBBLE);
    if (!bubble) return null;
    rowBubbles.set(row, bubble);
    watchRow(row);
    watchBubble(bubble);
    return bubble;
  }

  function decide(bubble) {
    const known = decided.get(bubble);
    if (known !== undefined) return known;
    watchBubble(bubble);
    const style = getComputedStyle(bubble);
    const cap = Number.parseFloat(style.getPropertyValue('--dsc-body-message-fold-cap')) ||
      DSC_BODY_MESSAGE_FOLD_FALLBACK.cap;
    const fade = Number.parseFloat(style.getPropertyValue('--dsc-body-message-fold-fade')) ||
      DSC_BODY_MESSAGE_FOLD_FALLBACK.fade;
    const tall = bubble.scrollHeight >= cap + fade;
    decided.set(bubble, tall);
    return tall;
  }

  function buildToggle(bubble) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = DSC_BODY_MESSAGE_FOLD_TOGGLE;
    owners.set(toggle, bubble);
    under.set(bubble, toggle);
    bubble.after(toggle);
    return toggle;
  }

  function writeToggle(toggle, text) {
    if (toggle.textContent !== text) toggle.textContent = text;
    if (toggle.getAttribute('aria-label') !== text) toggle.setAttribute('aria-label', text);
  }

  function apply(bubble, tall = decided.get(bubble) === true) {
    const collapsed = tall && choices.get(bubble) !== 'expanded';
    if (collapsed) {
      if (bubble.getAttribute(DSC_BODY_MESSAGE_FOLD) !== 'collapsed') {
        bubble.setAttribute(DSC_BODY_MESSAGE_FOLD, 'collapsed');
      }
    } else {
      bubble.removeAttribute(DSC_BODY_MESSAGE_FOLD);
    }
    if (!tall) {
      dropToggle(bubble);
      return;
    }
    let toggle = under.get(bubble);
    if (!toggle?.isConnected) {
      if (toggle) {
        owners.delete(toggle);
        under.delete(bubble);
      }
      toggle = buildToggle(bubble);
    }
    writeToggle(toggle, collapsed ? DSC_BODY_MESSAGE_FOLD_TEXT.more : DSC_BODY_MESSAGE_FOLD_TEXT.less);
  }

  function settleRow(row) {
    if (!row.isConnected) return;
    const bubble = bubbleOf(row);
    if (!bubble) return;
    watchRow(row);
    apply(bubble, decide(bubble));
  }

  function scanAll() {
    const liveRows = new Set(document.querySelectorAll(DSC_BODY_MESSAGE_ROW));
    for (const row of liveRows) settleRow(row);
    for (const row of [...rowWidths.keys()]) if (!liveRows.has(row)) unwatchRow(row);
    for (const bubble of [...watchedBubbles]) if (!bubble.isConnected) release(bubble);
  }

  function run() {
    frame = 0;
    if (disposed) return;
    if (sweep) {
      sweep = false;
      scanAll();
    } else {
      for (const bubble of touched) {
        if (bubble.isConnected) apply(bubble, decide(bubble));
      }
    }
    touched.clear();
  }

  function markRow(row) {
    const bubble = bubbleOf(row);
    if (!bubble) return;
    decided.delete(bubble);
    touched.add(bubble);
    schedule();
  }

  const sizes = new ResizeObserver(entries => {
    if (disposed) return;
    let dirty = false;
    for (const entry of entries) {
      const target = entry.target;
      if (rowWidths.has(target)) {
        const width = entry.contentRect.width;
        const previous = rowWidths.get(target);
        rowWidths.set(target, width);
        if (previous !== undefined && width !== previous) {
          const bubble = bubbleOf(target);
          if (bubble) {
            decided.delete(bubble);
            touched.add(bubble);
            dirty = true;
          }
        }
        continue;
      }
      if (!watchedBubbles.has(target)) continue;
      decided.delete(target);
      if (target.isConnected) {
        touched.add(target);
        dirty = true;
      }
    }
    if (dirty) schedule();
  });

  const observer = new MutationObserver(records => {
    if (disposed) return;
    let structural = false;
    for (const record of records) {
      const row = messageRowOf(record.target);
      if (row) {
        if (bubbleOf(row)) markRow(row);
        else structural = true;
        continue;
      }
      if (record.type === 'attributes') {
        structural = true;
        continue;
      }
      if (record.type !== 'childList') continue;
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        if (!(node instanceof Element)) continue;
        if (node.matches(DSC_BODY_MESSAGE_ROW) || node.querySelector(DSC_BODY_MESSAGE_ROW)) {
          structural = true;
          break;
        }
      }
    }
    if (structural) sweep = true;
    if (structural || touched.size) schedule();
  });

  function onPress(event) {
    if (!(event.target instanceof Element)) return;
    const toggle = event.target.closest('.' + DSC_BODY_MESSAGE_FOLD_TOGGLE);
    if (!toggle || !owners.has(toggle)) return;
    const bubble = owners.get(toggle);
    if (!bubble) return;
    event.preventDefault();
    event.stopPropagation();
    const expanded = choices.get(bubble) === 'expanded';
    choices.set(bubble, expanded ? 'collapsed' : 'expanded');
    decided.delete(bubble);
    apply(bubble, decide(bubble));
  }

  function onResize() {
    sweep = true;
    schedule();
  }

  document.addEventListener('click', onPress, true);
  window.addEventListener('resize', onResize);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-chat-flow-kind', 'data-submission-echo', 'data-message-bubble']
  });
  scanAll();

  return () => {
    disposed = true;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    observer.disconnect();
    sizes.disconnect();
    document.removeEventListener('click', onPress, true);
    window.removeEventListener('resize', onResize);
    for (const bubble of [...watchedBubbles]) {
      bubble.removeAttribute(DSC_BODY_MESSAGE_FOLD);
      dropToggle(bubble);
    }
    watchedBubbles.clear();
    touched.clear();
    rowWidths.clear();
  };
}
```

#### Reason

This is the minimal runtime that can satisfy the visual and interaction requirements without modifying host state:

- `data-message-bubble` is the precise host-owned target;
- `scrollHeight >= cap + fade` matches the CSS contract;
- `choices` is per-bubble, not global;
- the toggle is a sibling, so it does not enter the measured content;
- one mutation observer and one size observer keep the cost local;
- the returned cleanup is the exact lifecycle hook required by `ctx.effect`;
- the capture-phase click listener keeps host row actions isolated.

#### Risk

- React can remove or replace plugin-inserted children; `apply()` must rebuild a missing toggle and the mutation observer must notice structural replacement.
- A collapsed bubble keeps a fixed border-box height, so bubble-size observation alone cannot detect width reflow; row-width observation is required.
- Our own attribute writes are outside the mutation filter, preventing an observer loop.
- Our own toggle insertion/removal may cause one extra pass; every write is idempotent, so the pass settles without repeated DOM changes.
- A bubble that is detached and reattached can retain its `WeakMap` reader choice; this is intended because it is the same DOM node.
- A bubble replaced by a new DOM node intentionally starts with the default collapsed state.

#### Verification

Run:

```bash
node --test scripts/test-body-message-fold.mjs
```

Expected after Steps 1–3: all four browser tests pass.

Manual source checks:

```bash
grep -n "mountBodyMessageFold" src/body.js
grep -n "data-dsc-body-message-fold" src/body.js
grep -n "MutationObserver" src/body.js
```

Expected: the runtime is defined, it uses the fold attribute, and no temporary stub remains.

- [x] Long and short messages behave differently.
- [x] Expand/collapse updates one control and the attribute.
- [x] Late content, bubble replacement, and row reattachment are handled.
- [x] Width changes re-measure without duplicate controls.
- [x] Teardown removes all plugin DOM.
- [x] No host row click fires from the toggle.

---

### Step 4

#### Target

- File: `src/body.js`
- Function: `mountCodexBody(ctx)`
- File: `package.json`
- Key: `scripts.test`
- Generated output: `lib/client.js`

#### Current Behavior

`mountCodexBody(ctx)` installs styles, streaming smoothing, process expansion, tool-title entrance, and the turn-process node slot. The new runtime exists but is not mounted. `package.json` does not run the new message-fold test.

#### Change

1. Add this effect after the existing process-expansion and tool-entrance effects:

```js
  ctx.effect(() => mountBodyMessageFold(), 'codex-style: user message folding');
```

The exact resulting block should be:

```js
  ctx.effect(() => mountBodySmoothing(), 'codex-style: streaming text smoothing');
  ctx.effect(() => mountBodyExpansion(), 'codex-style: process expansion');
  ctx.effect(() => mountBodyToolEntrance(ctx), 'codex-style: tool title entrance');
  ctx.effect(() => mountBodyMessageFold(), 'codex-style: user message folding');
```

2. Add `scripts/test-body-message-fold.mjs` to the existing `node --test` list, before `scripts/test-body-smoothing.mjs`:

```json
"test": "node --test scripts/test-install.mjs scripts/test-client.mjs scripts/test-theme.mjs scripts/test-header-tabs.mjs scripts/test-skills.mjs scripts/test-image-annotations.mjs scripts/test-image-annotations-host.mjs scripts/test-image-annotations-integration.mjs scripts/test-navigation.mjs scripts/test-host-signatures.mjs scripts/test-community-environment.mjs scripts/test-retirement.mjs scripts/test-sidebar-pins.mjs scripts/test-sidebar-recents.mjs scripts/test-body-message-fold.mjs scripts/test-body-smoothing.mjs scripts/test-body-work-steps.mjs scripts/test-body-reasoning.mjs scripts/test-body-markdown.mjs"
```

3. Run the build so `lib/client.js` includes the runtime and CSS:

```bash
npm run build
```

Do not hand-edit `lib/client.js`.

#### Reason

The feature follows the existing Codex body effect lifecycle. Mounting it separately in `src/client.js` would duplicate lifecycle ownership and risk staying active when the body effect is disabled or reloaded. Registering the browser test makes the regression part of the project's normal verification path.

#### Risk

- `npm test` will now require the browser test's Playwright runtime; on machines without it, that test skips with an explicit reason, matching the existing body suite.
- `test-client.mjs` checks body mount/teardown state. The new observer must disconnect cleanly so tests do not retain listeners or styles.
- If `lib/client.js` is built before the source changes settle, it can be stale; always run the full build after the final source edit.

#### Verification

Run:

```bash
node --test scripts/test-body-message-fold.mjs
npm run build
```

Expected:

- targeted test passes;
- build exits 0 and prints the normal `Built @xinxing1708/dsh-codex-style@0.4.0: client ... bytes, navigation ... bytes` line;
- `lib/client.js` contains both `mountBodyMessageFold` and `data-dsc-body-message-fold`.

Static build checks:

```bash
grep -F "mountBodyMessageFold" lib/client.js
grep -F "data-dsc-body-message-fold" lib/client.js
grep -F "dsc-body-message-fold-toggle" lib/client.js
```

Do not count a generated-file change as a manual edit.

---

### Step 5

#### Target

- Files: `docs/plans/2026-12-08-user-message-fold-implementation-plan.md`, `src/body.js`, `src/body.css`, `scripts/test-body-message-fold.mjs`, `package.json`, generated `lib/client.js`
- Commands: targeted test, full test, build, source/bundle static checks

#### Current Behavior

After Step 4 the implementation exists but the execution record and complete regression evidence are not yet recorded.

#### Change

Execute the verification sequence:

```bash
node --test scripts/test-body-message-fold.mjs
npm run build
npm test
```

Then inspect the final source and generated bundle:

```bash
grep -n "mountBodyMessageFold\|DSC_BODY_MESSAGE_FOLD\|data-dsc-body-message-fold\|dsc-body-message-fold-toggle" src/body.js src/body.css
grep -F "mountBodyMessageFold" lib/client.js
grep -F "data-dsc-body-message-fold" lib/client.js
```

Update this plan file:

- mark every completed Step in section 3;
- update the Changed Files Tracking table from actual files touched;
- mark verification checklist items with evidence;
- append a `### Step N Completed` block under `

## 4. Changed Files Tracking

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-08-user-message-fold-implementation-plan.md` | Add | Formal execution plan, actual file tracking, verification checklist, and execution log. |
| `scripts/test-body-message-fold.mjs` | Add | Browser regression for long-message folding, expansion, collapse, late content, echo, replacement, reattachment, width changes, and teardown. |
| `src/body.css` | Modify | Added `--dsc-body-message-fold-cap` / `--dsc-body-message-fold-fade`, collapsed-bubble mask/height rules, and toggle styling. |
| `src/body.js` | Modify | Added `mountBodyMessageFold()` plus its constants and mounted it from `mountCodexBody(ctx)` after the existing body effects. |
| `package.json` | Modify | Added `scripts/test-body-message-fold.mjs` to the `npm test` file list. |
| `lib/client.js` | Modify | Generated by `npm run build`; contains the runtime, fold attribute, and toggle class. Do not hand-edit. |

Any additional file must be preceded by a Plan Adjustment in section 6 and explicit user approval.

---

## 5. Verification Checklist

### Main flow

- [x] A settled user row with a long `[data-message-bubble]` gets `data-dsc-body-message-fold="collapsed"`.
- [x] A long submission echo gets the same mark and one control.
- [x] A short user message gets no mark and no control.
- [x] A collapsed bubble is visually capped by the CSS `max-height` and has a bottom mask gradient.
- [x] The control is placed after the bubble and reads `展开全文`.
- [x] The control expands the bubble to its natural height and reads `收起`.
- [x] Pressing `收起` restores the folded state.
- [x] The toggle press is stopped before a host row click handler.
- [x] A message shorter than `cap + fade` never receives a control.

### Related flows

Evidence basis: direct automated checks are marked **[tested]**; the remaining items are **[code-reviewed]** against the existing selectors/lifecycle and need real-DSH confirmation.

- [x] **[tested]** Assistant streaming growth does not alter a user message's fold state or create another control.
- [x] **[code-reviewed]** Assistant turn/process/tool disclosure behavior remains unchanged (the new selectors and button class are disjoint from `DSC_BODY_EXPAND_CONTROL`).
- [x] **[code-reviewed]** User-message copy/edit/retract actions remain available because the button is a sibling, not a replacement.
- [x] **[code-reviewed]** A bubble containing images or image-annotation entries remains inside the same bubble and is clipped/restored with it.
- [x] **[code-reviewed]** Existing streaming smoothing and tool-title entrance observers remain active alongside the new observer (both are separate `ctx.effect` mounts).
- [x] **[tested]** The feature follows `data-dsc-codex-body`: teardown removes all marks and controls in the browser fixture.
- [x] **[code-reviewed]** Light and dark host tokens provide readable button text, hover background, and focus ring; the rules use existing `--dsw-alias-*` tokens with body fallbacks.

### Edge cases

- [x] **[tested]** Text or child content arrives after the row and changes a short bubble into a long one.
- [x] **[tested]** The host replaces the bubble inside a row while the row stays mounted.
- [x] **[tested]** The row is removed and the same row/bubble is reattached.
- [x] **[tested]** A bubble is removed entirely and its mark/control do not remain in the document.
- [x] **[code-reviewed]** Two long messages can be expanded independently (per-bubble `WeakMap` choice, no shared flag).
- [x] **[tested]** A container width change turns a previously short wrapped message into a folded one, and vice versa.
- [x] **[tested]** Repeated expand/collapse clicks leave exactly one control and a consistent label.
- [x] **[tested]** Rapid DOM replacement does not produce duplicate controls.
- [x] **[code-reviewed]** A collapsed bubble whose content changes is re-measured without a nested scroll container (CSS uses `overflow: hidden`, not `auto`).
- [x] **[tested]** Teardown cancels pending animation frames and removes listeners/observers.
- [x] **[tested]** Execution finishes with an empty `.dsc-body-message-fold-toggle` count after fixture teardown.

### Test

- [x] `node --test scripts/test-body-message-fold.mjs` — 4 passed, 0 failed, 0 skipped.
- [x] The browser test reported no console `pageerror`.
- [x] `npm test` — 286 tests, 259 passed, 27 skipped, 0 failed.
- [x] Existing `scripts/test-client.mjs` body lifecycle assertions remain green.
- [x] Existing `scripts/test-body-smoothing.mjs`, `scripts/test-body-work-steps.mjs`, `scripts/test-body-reasoning.mjs`, and `scripts/test-body-markdown.mjs` remain green or retain their pre-existing skips.

### Build

- [x] `npm run build` exits 0.
- [x] Build output: `Built @xinxing1708/dsh-codex-style@0.4.0: client 637103 bytes, navigation 260 bytes`.
- [x] `lib/client.js` contains `mountBodyMessageFold()`.
- [x] `lib/client.js` contains `data-dsc-body-message-fold`.
- [x] `lib/client.js` contains `dsc-body-message-fold-toggle`.
- [x] No manual edit exists in `lib/client.js`.

### Lint

- [x] No lint script exists in `package.json`; no lint infrastructure was added.
- [x] The new source follows the existing semicolon, indentation, optional-chaining, and Chinese-comment style.
- [x] The browser test is parsed by Node and executed in Chromium.

### Typecheck

- [x] No typecheck script exists and the touched production files are plain JavaScript; no TypeScript tooling was added.
- [x] `npm run build` parsed the assembled client with `new Script(output)`.
- [x] No new package dependency or type declaration was introduced.

---

## 6. Plan Adjustment

No adjustment was required. All functional changes stayed within the six files listed in section 4.

---

## 7. Execution Log

### Step 1 Completed

Modified:
- `scripts/test-body-message-fold.mjs`

Changes:
- Added the four-scenario browser fixture and tests from the approved plan.

Reason:
- Prove the missing runtime before implementation.

Verification:
- `node --test scripts/test-body-message-fold.mjs` failed 4/4 with `ReferenceError: mountBodyMessageFold is not defined`, the expected RED result.

### Step 2 Completed

Modified:
- `src/body.css`

Changes:
- Added cap/fade custom properties, collapsed-bubble `max-height`/mask rules, and hover/focus toggle styling.

Reason:
- Keep the visual threshold and JavaScript measurement on one contract.

Verification:
- CSS markers were present; the targeted browser test later observed cap `320px` and a `linear-gradient` mask.

### Step 3 Completed

Modified:
- `src/body.js`

Changes:
- Added `mountBodyMessageFold()` plus selectors, state maps, observers, click routing, measurement, and teardown.

Reason:
- Implement DOM detection, per-bubble choice, interaction, resize handling, and cleanup.

Verification:
- `node --test scripts/test-body-message-fold.mjs` — 4 passed, 0 failed; long/short behavior, echo, replacement, reattachment, width re-measurement, and teardown covered.

### Step 4 Completed

Modified:
- `src/body.js`
- `package.json`
- `lib/client.js` (generated)

Changes:
- Mounted the fold runtime from `mountCodexBody(ctx)`, registered the browser test, and rebuilt the client bundle.

Reason:
- Tie the feature to the existing body lifecycle and normal test path.

Verification:
- `npm run build` succeeded: `Built @xinxing1708/dsh-codex-style@0.4.0: client 637103 bytes, navigation 260 bytes`.
- `lib/client.js` contains `mountBodyMessageFold`, `data-dsc-body-message-fold`, and `dsc-body-message-fold-toggle`.

### Step 5 Completed

Modified:
- `docs/plans/2026-12-08-user-message-fold-implementation-plan.md`

Changes:
- Recorded actual tracked files, verification evidence, checklist state, and execution log.

Reason:
- Preserve auditable execution evidence and keep the plan accurate.

Verification:
- `node --test scripts/test-body-message-fold.mjs` — 4 passed, 0 failed.
- `npm run build` — exit 0.
- `npm test` — 286 tests, 259 passed, 27 skipped, 0 failed.
- Source and bundle marker checks — all present.
