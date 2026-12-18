import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readFile } from 'node:fs/promises';
import { lab } from './fixtures/local-rendering.mjs';

const env = process.env;
const skip = !env.DSH_ASAR || !fs.existsSync(env.DSH_ASAR)
  ? 'set DSH_ASAR to an installed DSH 0.3.0-rc.2 app.asar'
  : !env.DSC_PLAYWRIGHT_PATH ? 'set DSC_PLAYWRIGHT_PATH'
    : !/^[a-f0-9]{40}$/.test(env.DSC_BASE || '') ? 'set DSC_BASE to the baseline commit'
      : !env.DSH_BROWSER_EXECUTABLE || !fs.existsSync(env.DSH_BROWSER_EXECUTABLE)
        ? 'set DSH_BROWSER_EXECUTABLE' : false;

const STYLE_PROPS = Object.freeze([
  'display', 'visibility', 'opacity', 'color', 'background-color', 'background-image',
  'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width',
  'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
  'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style',
  'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
  'corner-shape', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing',
  'text-align', 'text-overflow', 'white-space', 'overflow', 'overflow-x', 'overflow-y',
  'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'row-gap', 'column-gap', 'align-items', 'justify-content', 'flex-direction', 'flex-grow', 'flex-shrink', 'flex-basis',
  'position', 'top', 'right', 'bottom', 'left', 'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
  'transform', 'transform-origin', 'translate', 'scale', 'rotate',
  'transition-property', 'transition-duration', 'transition-timing-function', 'transition-delay',
  'animation-name', 'animation-duration', 'animation-timing-function', 'animation-delay', 'animation-iteration-count',
  'content', 'outline-width', 'outline-color', 'outline-style', 'outline-offset',
  'pointer-events', 'z-index', 'cursor', 'box-shadow', 'filter', 'clip-path', 'mask-image',
  'contain', 'content-visibility', 'contain-intrinsic-size', 'grid-template-columns', 'grid-template-rows',
  'text-decoration-line', 'appearance', 'user-select', 'scrollbar-width', 'scrollbar-color', 'inset'
]);

const CSS_VARS = Object.freeze([
  '--dsc-view-row-width', '--dsc-view-max-width', '--dsc-view-left', '--dsc-view-width',
  '--dsc-view-count', '--dsc-view-index', '--dsc-view-active', '--dsc-composer-visual-width',
  '--dsc-title-shift', '--dsc-title-duration', '--dsc-context-ring-ready', '--dsc-app-footer-bottom',
  '--dsc-app-footer-max-height', '--dsc-app-footer-left', '--dsc-app-footer-clear-top'
]);

const PSEUDO_PROPS = Object.freeze([
  'content', 'display', 'visibility', 'opacity', 'position', 'inset', 'top', 'right', 'bottom', 'left',
  'width', 'height', 'padding', 'margin', 'background-color', 'background-image', 'color', 'border',
  'border-radius', 'box-shadow', 'transform', 'pointer-events', 'z-index'
]);

const SNAPSHOT_SELECTORS = Object.freeze([
  'body', 'header', 'header *', '[data-dsc-frame]', '[data-dsc-frame] > *', '[data-dsc-center-column]',
  '[data-conversation-content]', '#history', '#history [data-chat-flow]', '#history [data-chat-flow] > *',
  '.dsc-sidebar .dsc-thread', '.dsc-sidebar .dsc-thread *', '.dsc-sidebar .dsc-project', '.dsc-sidebar .dsc-project *',
  '.dsc-notification-entry', '.dsc-notification-entry *', '.dsc-gear-launcher', '.dsc-desktop-update',
  '.dsc-desktop-update *', '.dsc-desktop-update-launcher', '.dsc-archive-notice', '[role="alert"]',
  '[role="tooltip"]', '[role="tooltip"] *', '.dsc-menu', '.dsc-option',
  '[data-conversation-region="composer"]', '[data-conversation-region="composer"] *',
  '[data-dsc-hero-workspace-row]', '[data-dsc-hero-workspace-row] > *', '[data-dsc-hero-workspace-row] *',
  '[data-session-panel]', '[data-session-panel] *', '[data-session-panel-row]', '[data-session-panel-row] > button',
  '#dsc-style-stage', '#dsc-style-stage *', '[data-dsc-style-tooltip]', '[data-dsc-style-tooltip] *'
]);

function round(value) {
  if (!Number.isFinite(value)) return String(value);
  return Math.round(value * 1000) / 1000;
}

function firstDiff(expected, actual, path = '$') {
  if (Object.is(expected, actual)) return null;
  if (typeof expected !== 'object' || expected === null || typeof actual !== 'object' || actual === null) {
    return { path, expected, actual };
  }
  if (Array.isArray(expected) !== Array.isArray(actual)) {
    return { path, expected: Array.isArray(expected) ? 'array' : typeof expected, actual: Array.isArray(actual) ? 'array' : typeof actual };
  }
  const keys = new Set([...Object.keys(expected), ...Object.keys(actual)]);
  for (const key of keys) {
    if (!(key in expected) || !(key in actual)) return { path: path + '.' + key, expected: expected[key], actual: actual[key] };
    const found = firstDiff(expected[key], actual[key], path + '.' + key);
    if (found) return found;
  }
  return null;
}

async function settle(page) {
  await page.evaluate(async () => {
    if (window.lr?.frames) await lr.frames(4);
    else await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await Promise.resolve();
  });
}

async function snapshot(page) {
  return page.evaluate(({ selectors, styleProps, cssVars, pseudoProps }) => {
    const pathOf = element => {
      const parts = [];
      let node = element;
      while (node && node !== document.documentElement) {
        const parent = node.parentElement;
        if (!parent) break;
        parts.unshift(`${node.tagName.toLowerCase()}:${Array.prototype.indexOf.call(parent.children, node)}`);
        node = parent;
      }
      return parts.join('/');
    };
    const nodes = new Set();
    for (const selector of selectors) {
      try {
        for (const node of document.querySelectorAll(selector)) nodes.add(node);
      } catch { /* ignore selectors absent in the current host */ }
    }
    const round = value => Number.isFinite(value) ? Math.round(value * 1000) / 1000 : String(value);
    const readStyle = (style, properties) => Object.fromEntries(properties.map(property => [property, style.getPropertyValue(property)]));
    const text = element => (element.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24);
    return [...nodes].map(element => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const pseudo = {};
      for (const name of ['::before', '::after']) {
        const computed = getComputedStyle(element, name);
        if (computed.content === 'none' || computed.content === 'normal') continue;
        pseudo[name] = readStyle(computed, pseudoProps);
      }
      const animations = typeof element.getAnimations === 'function'
        ? element.getAnimations().map(animation => {
          const timing = animation.effect?.getTiming?.() || {};
          return {
            name: animation.animationName || animation.transitionProperty || '',
            duration: timing.duration ?? null,
            delay: timing.delay ?? null,
            easing: timing.easing ?? null,
            iterations: timing.iterations ?? null,
            direction: timing.direction ?? null,
            fill: timing.fill ?? null
          };
        }).sort((a, b) => String(a.name).localeCompare(String(b.name)) || String(a.duration).localeCompare(String(b.duration)))
        : [];
      return {
        path: pathOf(element),
        tag: element.tagName.toLowerCase(),
        classes: typeof element.className === 'string' ? element.className : '',
        text: text(element),
        styles: readStyle(style, styleProps),
        cssVars: Object.fromEntries(cssVars.map(name => [name, style.getPropertyValue(name)])),
        pseudo,
        rect: [rect.x, rect.y, rect.width, rect.height].map(round),
        scroll: [
          element.scrollWidth, element.scrollHeight, element.clientWidth, element.clientHeight,
          element.scrollTop, element.scrollLeft
        ].map(round),
        animations
      };
    }).sort((a, b) => a.path.localeCompare(b.path));
  }, { selectors: [...SNAPSHOT_SELECTORS], styleProps: [...STYLE_PROPS], cssVars: [...CSS_VARS], pseudoProps: [...PSEUDO_PROPS] });
}

async function collectStates(code, label) {
  const instance = await lab();
  instance._label = label;
  const page = await instance.open(code, { long: true, sessionSwitch: true });
  const states = [];
  try {
    await page.page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.page.evaluate(async () => {
      if (lr.ctx.theme?.setTheme) {
        await lr.ctx.theme.setTheme('dark');
        await lr.frames(4);
      }
    });
    await settle(page.page);
    assert.equal(await page.page.evaluate(() => !!lr.switchSession), true, 'sessionSwitch fixture must expose switchSession');
    states.push({ name: 'initial', snapshot: await snapshot(page.page) });

    await page.page.evaluate(async () => {
      if (lr.ctx.theme?.setTheme) {
        await lr.ctx.theme.setTheme('light');
        await lr.frames(4);
      }
    });
    await settle(page.page);
    states.push({ name: 'light-theme', snapshot: await snapshot(page.page) });
    await page.page.evaluate(async () => {
      if (lr.ctx.theme?.setTheme) {
        await lr.ctx.theme.setTheme('dark');
        await lr.frames(4);
      }
    });
    await settle(page.page);

    await page.page.evaluate(async () => { lr.switchSession('session-1'); await lr.frames(4); });
    await settle(page.page);
    states.push({ name: 'session-1', snapshot: await snapshot(page.page) });
    await page.page.evaluate(async () => { lr.switchSession('session-0'); await lr.frames(4); });
    await settle(page.page);
    states.push({ name: 'session-0', snapshot: await snapshot(page.page) });

    await page.page.evaluate(async () => { lr.ctx.layout.selectPanel('other'); await lr.frames(4); });
    await settle(page.page);
    states.push({ name: 'panel-other', snapshot: await snapshot(page.page) });
    await page.page.evaluate(async () => { lr.ctx.layout.selectPanel(null); await lr.frames(4); });
    await settle(page.page);

    await page.page.evaluate(() => {
      const stage = document.createElement('div');
      stage.id = 'dsc-style-stage';
      stage.setAttribute('data-conversation-content', '');
      stage.setAttribute('data-content-phase', 'active');
      stage.style.cssText = 'position:fixed;left:16px;top:16px;width:560px;opacity:0.01;pointer-events:none;z-index:-1;';
      stage.innerHTML = [
        '<div data-chat-flow="">',
        '  <div class="md-code-block"><div><div data-code-block-banner="">Banner</div></div><div data-code-block-content=""><pre>const x = 1;</pre></div></div>',
        '  <div data-process-activity="thinking" data-state="running"><div data-shimmer=""><span aria-hidden="true"></span></div><div><span data-dsc-body-thinking-detail="">Thinking</span></div></div>',
        '  <div data-process-activity="tool" data-tool="bash" data-variant="tool" data-state="running"><div data-shimmer=""></div></div>',
        '  <div data-compaction-flow=""><button type="button"><span data-compaction-icon="context"></span>Compact</button></div>',
        '  <div data-disclosure-row="" data-expandable=""><button type="button" id="dsc-style-disclosure">Disclosure</button></div>',
        '  <div class="dsc-body-turn" data-dsc-body-running="" data-chat-turn="stage-turn">running turn</div>',
        '  <div data-chat-flow-kind="assistant-step" data-chat-group-part="response" data-chat-turn="stage-turn">answer</div>',
        '  <div data-chat-running="">running</div>',
        '</div>',
        '<div data-session-panel=""><div data-session-panel-row=""><button type="button" data-row-part="body" id="dsc-style-session-body">Session body</button></div></div>',
        '<div data-dsc-hero-workspace-row=""><span><span data-slot="conversation.hero.brand.mark"></span></span><span>duplicate mark</span></div>'
      ].join('\n');
      document.body.appendChild(stage);
    });
    await settle(page.page);
    states.push({ name: 'injected-host-states', snapshot: await snapshot(page.page) });

    await page.page.keyboard.press('Tab');
    await page.page.locator('#dsc-style-session-body').focus();
    await settle(page.page);
    states.push({ name: 'native-session-panel-focus', snapshot: await snapshot(page.page) });

    await page.page.evaluate(() => {
      const card = document.querySelector('[data-conversation-region="composer"] [data-composer-card]');
      if (!card) return;
      if (!card.querySelector('[data-composer-input][aria-haspopup="listbox"]')) {
        const button = document.createElement('button');
        button.type = 'button';
        button.id = 'dsc-style-listbox';
        button.setAttribute('aria-haspopup', 'listbox');
        button.textContent = 'Model';
        card.appendChild(button);
      }
      if (!document.querySelector('[data-dsc-style-tooltip]')) {
        const tooltip = document.createElement('div');
        tooltip.id = 'dsc-style-tooltip';
        tooltip.setAttribute('data-dsc-style-tooltip', '');
        tooltip.setAttribute('role', 'tooltip');
        tooltip.textContent = 'Model tooltip';
        tooltip.style.cssText = 'position:fixed;left:120px;top:180px;padding:4px 8px;';
        document.body.appendChild(tooltip);
      }
    });
    await settle(page.page);
    await page.page.locator('#dsc-style-listbox').hover();
    await settle(page.page);
    states.push({ name: 'tooltip-hover', snapshot: await snapshot(page.page) });

    await page.page.mouse.move(4, 4);
    await page.page.evaluate(() => {
      document.getElementById('dsc-style-stage')?.remove();
      document.getElementById('dsc-style-tooltip')?.remove();
      document.getElementById('dsc-style-listbox')?.remove();
      document.activeElement?.blur?.();
    });
    await settle(page.page);
    states.push({ name: 'cleaned', snapshot: await snapshot(page.page) });
  } finally {
    await page.close();
    await instance.close();
  }
  return states;
}

test('session switch style equivalence preserves computed styles, geometry and animations', { skip }, async t => {
  const baselineOverride = env.DSC_STYLE_BASELINE_BUNDLE
    ? (await readFile(env.DSC_STYLE_BASELINE_BUNDLE, 'utf8')).replaceAll('\r\n', '\n')
    : null;
  const probe = await lab();
  t.after(() => probe.close());
  const baseline = baselineOverride ?? probe.base;
  const candidate = probe.candidate;
  const expected = await collectStates(baseline, 'baseline');
  const actual = await collectStates(candidate, 'candidate');
  for (let index = 0; index < expected.length; index += 1) {
    assert.equal(actual[index].name, expected[index].name);
    const difference = firstDiff(expected[index].snapshot, actual[index].snapshot);
    assert.equal(difference, null, `${expected[index].name}: ${JSON.stringify(difference)}`);
  }
});

test('sessionSwitch fixture updates retainedBy and remounts the keyed transcript', { skip }, async t => {
  const l = await lab();
  t.after(() => l.close());
  const p = await l.open(l.candidate, { long: false, sessionSwitch: true });
  try {
    const result = await p.page.evaluate(async () => {
      const initialState = {
        active: lr.activeSessionId,
        retained: Object.fromEntries(['session-0', 'session-1'].map(id => [id, lr.ctx.sessions.list.getSnapshot().byId[id].retainedBy])),
        turns: document.querySelectorAll('#history [data-chat-flow-kind="user"]').length,
        flow: document.querySelector('#history [data-chat-flow]')?.getAttribute('data-fixture-session')
      };
      lr.switchSession('session-1');
      await lr.frames(4);
      const nextState = {
        active: lr.activeSessionId,
        retained: Object.fromEntries(['session-0', 'session-1'].map(id => [id, lr.ctx.sessions.list.getSnapshot().byId[id].retainedBy])),
        turns: document.querySelectorAll('#history [data-chat-flow-kind="user"]').length,
        flow: document.querySelector('#history [data-chat-flow]')?.getAttribute('data-fixture-session'),
        session: document.querySelector('[data-conversation-session]')?.getAttribute('data-conversation-session')
      };
      lr.switchSession('session-0');
      await lr.frames(4);
      const backState = {
        active: lr.activeSessionId,
        turns: document.querySelectorAll('#history [data-chat-flow-kind="user"]').length,
        flow: document.querySelector('#history [data-chat-flow]')?.getAttribute('data-fixture-session')
      };
      return { initialState, nextState, backState };
    });
    assert.deepEqual(result.initialState, {
      active: 'session-0',
      retained: { 'session-0': { mainView: 1 }, 'session-1': {} },
      turns: 40,
      flow: 'session-0'
    });
    assert.deepEqual(result.nextState.retained, { 'session-0': {}, 'session-1': { mainView: 1 } });
    assert.equal(result.nextState.active, 'session-1');
    assert.equal(result.nextState.turns, 18);
    assert.equal(result.nextState.flow, 'session-1');
    assert.equal(result.nextState.session, 'session-1');
    assert.deepEqual(result.backState, { active: 'session-0', turns: 40, flow: 'session-0' });
  } finally {
    await p.close();
  }
});

test('session switch projections follow live composer, body, turn and focus states', { skip }, async t => {
  const l = await lab();
  t.after(() => l.close());
  const p = await l.open(l.candidate, { long: false, sessionSwitch: true });
  try {
    await p.page.evaluate(async () => {
      const stage = document.createElement('div');
      stage.id = 'projection-audit';
      stage.style.cssText = 'position:fixed;left:10px;top:10px;width:620px;opacity:0.01;z-index:-1;';
      stage.innerHTML = [
        '<div data-conversation-region="composer"><div data-slot="conversation.composer.bar"><div id="audit-bar-wrap">',
        '<div id="audit-card" data-composer-card><div id="audit-row"><div data-slot="conversation.input.right"><button data-dsc-composer-context-trigger></button></div><div data-slot="conversation.input.model"><div class="dsc-model"><button class="dsc-model-trigger"></button></div></div></div><div data-composer-input contenteditable="true"></div><span data-composer-placeholder></span></div>',
        '<div data-composer-dock data-dsc-context-empty></div></div></div></div>',
        '<div data-slot="main.conversation"><div data-phase="active"><div data-conversation-content data-content-phase="active"><div data-conversation-scroll><div data-slot="conversation.session"><div data-slot="conversation.view"><div data-chat-flow>',
        '<div class="md-code-block"><div><div data-code-block-banner></div></div><div data-code-block-content></div></div>',
        '<div data-chat-flow-kind="compaction"><button><span data-compaction-icon="context"></span>Compact</button></div>',
        '<div data-process-activity="thinking" data-state="running"><div data-shimmer></div></div>',
        '<div data-chat-flow-kind="turn-process" data-chat-turn="audit-turn"><div class="dsc-body-turn" data-dsc-turn-has-answer><button class="dsc-body-turn__label" aria-expanded="false">Process</button></div></div>',
        '<div data-chat-turn="audit-turn" data-chat-flow-kind="assistant-step" data-chat-group-part="response">one</div>',
        '<div data-chat-turn="audit-turn" data-chat-flow-kind="assistant-step" data-chat-group-part="response">two</div>',
        '</div><div id="audit-back"></div></div></div></div></div></div></div>',
        '<div id="audit-frame" data-dsc-frame><div id="audit-center" data-dsc-center-column><div><div data-slot="main.conversation"><div data-phase="active"></div></div></div></div></div>',
        '<div data-conversation-content data-content-phase="hero"><div data-dsc-hero-workspace-row><span><span data-slot="conversation.hero.brand.mark"></span></span><span id="audit-brand-dup">duplicate</span><div><div data-slot="conversation.hero.options"><span data-dsc-hero-forge></span></div></div><div data-dsc-composer-context></div></div></div>',
        '<div data-session-panel><div data-session-panel-row><button type="button" data-row-part="body" id="audit-panel-body">Body</button></div></div>'
      ].join('');
      document.body.append(stage);
      const back = stage.querySelector('#audit-back');
      const backButton = document.createElement('button');
      backButton.setAttribute('aria-label', '回到底部');
      back.append(backButton);
      await lr.frames(4);
    });
    const markers = await p.page.evaluate(() => {
      const root = document.getElementById('projection-audit');
      const q = selector => root.querySelector(selector);
      const has = (selector, name) => !!q(selector)?.hasAttribute(name);
      const data = {
        composerSlot: has('#audit-bar-wrap', 'data-dsc-composer-slot'),
        composerTuck: has('#audit-bar-wrap', 'data-dsc-composer-tuck'),
        dockEmpty: has('[data-composer-dock]', 'data-dsc-dock-empty'),
        cardEditable: has('#audit-card', 'data-dsc-composer-editable'),
        placeholderFree: has('#audit-card', 'data-dsc-composer-placeholder-free'),
        compact: has('#audit-row', 'data-dsc-composer-compact'),
        codeContent: has('.md-code-block', 'data-dsc-code-block-content'),
        codeBanner: has('.md-code-block', 'data-dsc-code-block-banner'),
        compaction: has('[data-chat-flow-kind="compaction"] button', 'data-dsc-compaction-context'),
        thinkingShimmer: has('[data-process-activity="thinking"]', 'data-dsc-shimmer-present'),
        turnEarlier: has('[data-chat-turn="audit-turn"][data-chat-flow-kind="assistant-step"]', 'data-dsc-turn-reply-earlier'),
        turnLastVisible: !has('[data-chat-turn="audit-turn"][data-chat-flow-kind="assistant-step"]:last-of-type', 'data-dsc-turn-reply-hidden'),
        contentFlow: has('[data-conversation-content]', 'data-dsc-content-has-flow'),
        frameActive: has('#audit-frame', 'data-dsc-conversation-active'),
        centerActive: has('#audit-center', 'data-dsc-conversation-active'),
        backSlot: has('#audit-back', 'data-dsc-back-to-bottom-slot'),
        heroHasContext: has('[data-dsc-hero-workspace-row]', 'data-dsc-hero-has-context'),
        heroOptionsOnly: has('[data-dsc-hero-workspace-row] > div:not([data-dsc-composer-context])', 'data-dsc-hero-options-only'),
        heroBrandDup: has('#audit-brand-dup', 'data-dsc-hero-brand-dup')
      };
      const input = q('#audit-card [data-composer-input]');
      input.setAttribute('aria-haspopup', 'menu');
      return data;
    });
    for (const [name, value] of Object.entries(markers)) assert.equal(value, true, 'initial projection: ' + name);
    await settle(p.page);
    assert.equal(await p.page.locator('#audit-card').getAttribute('data-dsc-composer-menu-input'), '');
    assert.equal(await p.page.locator('#audit-card').getAttribute('data-dsc-composer-editable'), null);
    await p.page.evaluate(() => document.querySelector('#audit-card [data-composer-input]').removeAttribute('aria-haspopup'));
    await settle(p.page);
    assert.equal(await p.page.locator('#audit-card').getAttribute('data-dsc-composer-editable'), '');
    await p.page.evaluate(() => {
      document.querySelector('.dsc-body-turn__label').setAttribute('aria-expanded', 'true');
      document.body.setAttribute('data-dsh-codex-style', document.body.getAttribute('data-dsh-codex-style') || 'fixture');
    });
    await settle(p.page);
    assert.equal(await p.page.locator('[data-chat-turn="audit-turn"][data-chat-flow-kind="assistant-step"]').first().getAttribute('data-dsc-turn-reply-hidden'), null);
    await p.page.keyboard.press('Tab');
    await p.page.locator('#audit-panel-body').focus();
    await settle(p.page);
    assert.equal(await p.page.locator('[data-session-panel-row]').getAttribute('data-dsc-keyboard-focus'), '');
    await p.page.evaluate(async () => {
      document.querySelector('#audit-frame').setAttribute('data-sidebar-collapsed', '');
      await lr.frames(3);
    });
    assert.equal(await p.page.locator('body').getAttribute('data-dsc-sidebar-collapsed'), '');
    const tooltip = p.page.locator('style[data-dsc-composer-tooltip-tint]');
    assert.equal(await tooltip.evaluate(node => node.sheet.disabled), true);
    await p.page.evaluate(() => {
      const card = document.querySelector('[data-conversation-region="composer"] [data-composer-card]');
      const button = document.createElement('button');
      button.type = 'button';
      button.id = 'audit-listbox-button';
      button.setAttribute('aria-haspopup', 'listbox');
      button.textContent = 'Model';
      card.append(button);
    });
    await p.page.locator('#audit-listbox-button').hover();
    await settle(p.page);
    assert.equal(await tooltip.evaluate(node => node.sheet.disabled), false);
    await p.page.mouse.move(4, 4);
    await settle(p.page);
    assert.equal(await tooltip.evaluate(node => node.sheet.disabled), true);
  } finally {
    await p.close();
  }
});
