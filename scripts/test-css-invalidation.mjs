import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const normalize = text => text.replace(/\r\n/g, '\n');

function bundleConst(bundle, name) {
  const prefix = '    const ' + name + ' = ';
  const line = bundle.split(/\r?\n/).find(row => row.startsWith(prefix));
  assert.ok(line && line.trimEnd().endsWith(';'), 'generated bundle must define ' + name);
  return JSON.parse(line.trimEnd().slice(prefix.length, -1));
}

function hasLines(source) {
  return normalize(source).split('\n').map((line, index) => ({ line: line.trim(), number: index + 1 }))
    .filter(entry => entry.line.includes(':has('));
}

test('hot-path styles do not use body/html :has or unreviewed relation selectors', async () => {
  const [style, bodyCss, headerCss] = await Promise.all(['src/style.css', 'src/body.css', 'src/header.css'].map(read));
  for (const [name, source] of [['style.css', style], ['body.css', bodyCss], ['header.css', headerCss]]) {
    assert.doesNotMatch(source, /(?:^|\})\s*(?:html|body)(?:\[[^\]]*\]|:[a-z-]+(?:\([^)]*\))?)*:has\(/m,
      name + ' must not put :has on an html/body subject');
  }
  assert.equal(hasLines(bodyCss).length, 0, 'body.css hot-path :has rules must stay removed');
  assert.equal(hasLines(headerCss).length, 0, 'header.css relation :has rules must stay removed');
  const styleHas = hasLines(style);
  const allowlist = [
    /\[data-changes-hover-preview\] > div:has\(/,
    /\[data-goal-bar\] > div:has\(/,
    /\[data-approval-key\] > div:has\(/,
    /\[data-dsc-hero-more-panel\] > label:has\(/,
    /\[data-dsc-hero-more-panel\] > :is\([^)]*:has\(/
  ];
  assert.equal(styleHas.length, allowlist.length, 'style.css :has allowlist changed unexpectedly: ' +
    JSON.stringify(styleHas.map(entry => entry.number)));
  const remaining = new Set(styleHas.map(entry => entry.line));
  for (const pattern of allowlist) {
    const matches = styleHas.filter(entry => pattern.test(entry.line));
    assert.equal(matches.length, 1, 'allowlisted cold rule count for ' + pattern);
    remaining.delete(matches[0].line);
  }
  assert.equal(remaining.size, 0, 'unreviewed :has rules remain: ' + JSON.stringify([...remaining]));
});

test('tooltip rules stay on demand and host-windows CSS stays out of main CSS_TEXT', async () => {
  const [bundle, tooltip, hostWindows, clientSource] = await Promise.all([
    read('lib/client.js'), read('src/tooltip-tint.css'), read('src/host-windows.css'), read('src/client.js')
  ]);
  const mainCss = bundleConst(bundle, 'CSS_TEXT');
  const tooltipCss = bundleConst(bundle, 'TOOLTIP_TINT_CSS_TEXT');
  const hostCss = bundleConst(bundle, 'HOST_WINDOWS_CSS_TEXT');
  assert.equal(normalize(tooltipCss), normalize(tooltip));
  assert.equal(normalize(hostCss), normalize(hostWindows));
  assert.equal(hasLines(tooltip).length, 2, 'both original tooltip body:has rules must stay in the on-demand stylesheet');
  assert.match(tooltip, /button\[aria-haspopup="listbox"\]:is\(:hover,:focus-visible\):not\(:disabled\)/);
  assert.doesNotMatch(mainCss, /data-dsc-host-windows="0\.3\.0-rc\.2"/,
    'host-windows.css must not be bundled into the main stylesheet');
  assert.doesNotMatch(mainCss, /button\[aria-haspopup="listbox"\]:is\(:hover,:focus-visible\):not\(:disabled\)\) \[role="tooltip"\]/,
    'tooltip body:has rules must not stay in the main stylesheet');
  assert.match(clientSource, /dataset\.dscComposerTooltipTint/);
  assert.match(clientSource, /tooltipStyle\.sheet\.disabled\s*=\s*true/);
  assert.match(clientSource, /release\?\.version === HOST_WINDOWS_RELEASE/);
  assert.match(clientSource, /hostWindowsStyle\.textContent = HOST_WINDOWS_CSS_TEXT/);
  const bodySource = await read('src/body.js');
  assert.match(bodySource, /button\[aria-haspopup="listbox"\]:is\(:hover, :focus-visible\):not\(:disabled\)/,
    'tooltip tint rules must only be enabled during the interactive listbox-button state');
});

test('body projection markers are paired with static CSS and per-turn style injection is gone', async () => {
  const [bodyJs, bodyCss, styleCss, headerCss, composerJs, clientJs, notificationsJs, updateJs, chromeJs, buildJs] =
    await Promise.all([
      'src/body.js', 'src/body.css', 'src/style.css', 'src/header.css', 'src/composer-context.js',
      'src/client.js', 'src/notifications.js', 'src/update.js', 'src/chrome.js', 'scripts/build.mjs'
    ].map(read));
  assert.doesNotMatch(bodyJs, /bodyCollapsedReplyCss/, 'per-turn dynamic style rule generator must be removed');
  assert.doesNotMatch(bodyJs, /DSC_BODY_THINKING_HEADER/, 'thinking header must use the owner marker');
  const turnProcess = bodyJs.slice(bodyJs.indexOf('function CodexTurnProcess'), bodyJs.indexOf('const DSC_BODY_EXPAND_CONTROL'));
  assert.ok(turnProcess.length > 0);
  assert.doesNotMatch(turnProcess, /<style>|h\('style'/, 'turn process must not inject a style element');
  assert.match(bodyCss, /\[data-dsc-turn-reply-hidden\]\[data-dsc-turn-reply-hidden\]/);
  assert.match(bodyCss, /\[data-dsc-turn-reply-earlier\]/);
  const allJs = [bodyJs, composerJs, clientJs, notificationsJs, updateJs, chromeJs].join('\n');
  const allCss = [bodyCss, styleCss, headerCss].join('\n');
  const paired = [
    'data-dsc-shimmer-present', 'data-dsc-body-flow-running', 'data-dsc-compaction-context',
    'data-dsc-code-block-content', 'data-dsc-code-block-banner', 'data-dsc-body-thinking-decorated',
    'data-dsc-turn-reply-hidden', 'data-dsc-turn-reply-earlier', 'data-dsc-keyboard-focus',
    'data-dsc-composer-slot', 'data-dsc-composer-menu-input', 'data-dsc-composer-editable',
    'data-dsc-composer-placeholder-free', 'data-dsc-dock-empty', 'data-dsc-composer-tuck',
    'data-dsc-composer-host-stats', 'data-dsc-composer-compact', 'data-dsc-composer-bar-parent',
    'data-dsc-hero-has-context', 'data-dsc-hero-options-only', 'data-dsc-hero-brand-dup',
    'data-dsc-back-to-bottom-slot', 'data-dsc-content-has-flow', 'data-dsc-conversation-active',
    'data-dsc-sidebar-collapsed', 'data-dsc-desktop-update', 'data-dsc-archive-notice',
    'data-dsc-archive-failure-alert', 'data-dsc-notification-actions', 'data-dsc-notification-single-action',
    'data-dsc-option-trailing', 'data-dsc-header-has-leading'
  ];
  for (const marker of paired) {
    assert.ok(allJs.includes(marker), 'missing JS owner for ' + marker);
    assert.ok(allCss.includes(marker), 'missing CSS consumer for ' + marker);
  }
  assert.ok(bodyJs.includes('data-dsc-turn-has-answer'), 'turn answer source marker must remain in JS');
  assert.match(buildJs, /writeFile\(resolve\(root, 'lib\/session-summary\.js'\), summaryHost\)/,
    'retired session-summary compatibility host output must remain generated');
  assert.ok(existsSync(new URL('../lib/session-summary.js', import.meta.url)));
});
