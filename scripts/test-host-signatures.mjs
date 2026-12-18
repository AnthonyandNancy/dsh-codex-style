import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { homedir, tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { Script } from 'node:vm';
import { mkdtemp, open, readFile, rm } from 'node:fs/promises';
import { apply as applySkillsHost } from '../src/skills-host.mjs';
import { applyEnvironmentService } from '../src/community-environment.mjs';
import { applyNotificationsHost } from '../src/notifications-host.mjs';

const require = createRequire(import.meta.url);
let chromium;
for (const candidate of [process.env.DSC_PLAYWRIGHT_PATH, process.env.CODEX_PLAYWRIGHT_MODULE, 'playwright',
  join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')].filter(Boolean)) {
  try { ({ chromium } = require(candidate)); break; } catch {}
}
const browserPath = chromium && [process.env.DSH_BROWSER_EXECUTABLE, chromium.executablePath(),
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe']
  .filter(Boolean).find(existsSync);
const browserOnly = { skip: !browserPath && 'Playwright/Chromium unavailable; set DSC_PLAYWRIGHT_PATH and DSH_BROWSER_EXECUTABLE' };

async function fixturePage(t) {
  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  t.after(() => browser.close());
  return browser.newPage();
}

// 与宿主 dsh-api-gateway methodParameterNames 同规则：参数表只能是不重复的标识符，
// 不允许默认值、解构或 rest，否则 Host 端调用时抛 gateway/signature-invalid。
function gatewayParameterNames(fn) {
  const source = Function.prototype.toString.call(fn);
  const open = source.indexOf('(');
  const close = source.indexOf(')', open + 1);
  const body = source.slice(open + 1, close).trim();
  if (body === '') return [];
  const names = body.split(',').map(part => part.trim());
  for (const name of names) assert.match(name, /^[$A-Z_a-z][$\w]*$/u, `invalid SRC parameter "${name}"`);
  assert.equal(new Set(names).size, names.length);
  return names;
}

test('skills host Remote methods use gateway-valid parameter lists', () => {
  const marked = [];
  class TypertRemoteService { constructor(ctx) { this.ctx = ctx; } }
  const Remote = (fn, context) => { marked.push([context.name, fn]); };
  applySkillsHost({ plugin() {} }, { Remote, TypertRemoteService });
  assert.deepEqual(marked.map(([name]) => name), ['catalog', 'content']);
  for (const [name, fn] of marked) assert.deepEqual(gatewayParameterNames(fn), ['request', 'signal'], name);
});
test('environment host Remote registers a gateway-valid zero-argument status method', () => {
  const marked = [];
  const registered = [];
  class TypertRemoteService {}
  const Remote = (fn, context) => { marked.push([context.name, fn]); };
  const ctx = { profileContext: { home: join(tmpdir(), 'dsh-codex-signature-fixture'), installAnchor: 'ignored-anchor' }, plugin: plugin => registered.push(plugin) };
  applyEnvironmentService(ctx, { Remote, TypertRemoteService });
  assert.deepEqual(marked.map(([name]) => name), ['status']);
  for (const [name, fn] of marked) assert.deepEqual(gatewayParameterNames(fn), [], name);
  assert.equal(registered.length, 1, 'environment service must be mounted as a plugin');
  // 缺标记时 fail closed：绝不把未知环境当社区。
  assert.deepEqual(new registered[0]({}).status(), { community: false });
});

test('notifications host registers one cancelable stream and three mutations', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'dsc-notification-signatures-'));
  const marked = [];
  let dispose;
  t.after(async () => { await dispose?.(); await rm(dir, { recursive: true, force: true }); });
  class TypertRemoteService {}
  const capture = mode => (method, context) => marked.push([context.name, mode, gatewayParameterNames(method)]);
  const Remote = (method, context) => context ? capture(undefined)(method, context) : capture(method.mode);
  applyNotificationsHost({
    profileContext: { dir },
    effect(setup) { dispose = setup(); },
    on: () => () => {},
    plugin() {}
  }, { Remote, TypertRemoteService });
  assert.deepEqual(marked, [
    ['watch', 'stream', ['signal']],
    ['markRead', undefined, ['request']],
    ['markAllRead', undefined, []],
    ['recordInteraction', undefined, ['request']],
  ]);
});

test('host window signatures: generated CSS exposes the complete scoped override separately', async () => {
  const css = await readFile(new URL('../src/host-windows.css', import.meta.url), 'utf8');
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const prefix = '    const HOST_WINDOWS_CSS_TEXT = ';
  const line = bundle.split(String.fromCharCode(10)).find(line => line.startsWith(prefix));
  assert.ok(line && line.trimEnd().endsWith(';'), 'the generated bundle includes HOST_WINDOWS_CSS_TEXT');
  assert.equal(
    JSON.parse(line.trimEnd().slice(prefix.length, -1)).replace(/\r\n/g, '\n'),
    css.replace(/\r\n/g, '\n')
  );
  const mainPrefix = '    const CSS_TEXT = ';
  const mainLine = bundle.split(String.fromCharCode(10)).find(line => line.startsWith(mainPrefix));
  assert.ok(mainLine && mainLine.trimEnd().endsWith(';'), 'the generated bundle includes CSS_TEXT');
  assert.ok(!JSON.parse(mainLine.trimEnd().slice(mainPrefix.length, -1)).includes('data-dsc-host-windows="0.3.0-rc.2"'),
    'host-windows.css must not be bundled into the main CSS_TEXT');
});

async function openInstalledHost(t, archivePath) {
  const fd = await open(archivePath, 'r');
  t.after(() => fd.close());
  const read = async (bytes, offset) => {
    const buffer = Buffer.alloc(bytes);
    assert.equal((await fd.read(buffer, 0, bytes, offset)).bytesRead, bytes, 'read complete ASAR entry');
    return buffer;
  };
  const size = (await read(8, 0)).readUInt32LE(4);
  const raw = await read(size, 8);
  const index = JSON.parse(raw.subarray(8, 8 + raw.readUInt32LE(4)));
  const prefix = 'dsh/node_modules/@deepseek-ai/';
  const find = path => (prefix + path).split('/').reduce((node, part) => {
    assert.ok(node.files?.[part], 'installed host entry: ' + path);
    return node.files[part];
  }, index);
  const entry = async path => {
    const { size: bytes, offset } = find(path);
    return (await read(bytes, 8 + size + Number(offset))).toString('utf8');
  };
  const webAsset = async regex => {
    const dir = 'dsh-web-frontend/dist/assets';
    const name = Object.keys(find(dir).files).find(key => regex.test(key));
    assert.ok(name, 'installed web entry: ' + regex);
    return entry(dir + '/' + name);
  };
  const client = name => entry('dsh-client-ui-' + name + '/lib/client.js');
  return { entry, webAsset, client };
}

const VERIFIED_RELEASE = '0.3.0-rc.2';
const installedAsar = process.env.DSH_ASAR;
const installedOnly = { skip: !installedAsar && 'set DSH_ASAR to an installed DSH app.asar' };

const styleSignatures = [
  ['primitives', 'src/client/Modal.module.css', 'YND1Ca_root YND1Ca_mask YND1Ca_dialog YND1Ca_content YND1Ca_header YND1Ca_body YND1Ca_description YND1Ca_footer'],
  ['primitives', 'src/client/RiskConfirmation.module.css', '_1SBZMG_confirmation _1SBZMG_confirmationContent'],
  ['primitives', 'src/client/ImageLightbox.module.css', 'Zz70EW_backdrop Zz70EW_stage Zz70EW_mask Zz70EW_image Zz70EW_close'],
  ['workspace', 'src/client/rows/WorkspaceBrowser.module.css', 'GAkraW_renameInput'],
  ['workspace', 'src/client/rows/Rows.module.css', 'wnFoaW_renameInput'],
  ['directory-picker-browse', 'src/client/DirectoryBrowser.module.css', '_3zXc5G_dialog _3zXc5G_editorScope _3zXc5G_content _3zXc5G_footerBar _3zXc5G_createDialog _3zXc5G_createBody _3zXc5G_createInput _3zXc5G_createActions _3zXc5G_millerRow _3zXc5G_header _3zXc5G_crumbBar'],
  ['plugin-manager', 'src/client/PluginManagerPage.module.css', 'V7pFBG_installDialog V7pFBG_wizard V7pFBG_wizardScroll V7pFBG_wizardFoot V7pFBG_wizardActions'],
  ['agent-preset', 'src/client/PresetGuideDialog.module.css', 'Fi3Lcq_guideDialog Fi3Lcq_guideLayout Fi3Lcq_guidePanel'],
  ['settings-models', 'src/client/OnboardingModal.module.css', 'TLFO4W_dialog TLFO4W_content'],
  ['settings-account', 'src/client/SignInDialog.module.css', 'J8V0KW_dialog J8V0KW_content J8V0KW_actions'],
  ['settings-account', 'src/client/DesktopOnboarding.module.css', 'GAdqeW_confirmation GAdqeW_confirmationActions'],
  ['settings-account', 'src/client/OnboardingSurface.module.css', 'kBGKfW_onboardingOverlay kBGKfW_onboardingStage'],
  ['settings-account', 'src/client/PlatformOverlay.module.css', 'MKE-pW_overlay MKE-pW_header MKE-pW_viewport MKE-pW_back MKE-pW_controls'],
  ['settings-general', 'src/client/SettingsRoot.module.css', 'AnXs9G_overlay AnXs9G_mask AnXs9G_panel AnXs9G_nav AnXs9G_navList AnXs9G_navCell AnXs9G_options AnXs9G_header AnXs9G_close AnXs9G_navTitle'],
  ['shortcuts', 'src/client/Reference.module.css', 'St8tea_dialog St8tea_searchRow St8tea_searchField St8tea_contents St8tea_list St8tea_footer']
];

function sourceSection(source, start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first + start.length);
  assert.ok(first >= 0 && last > first, 'installed source section: ' + start);
  return source.slice(first, last);
}

function packageRecord(source, name) {
  const records = [];
  // Capture registration and metadata only; do not execute the host factory.
  new Script(source).runInNewContext({ window: { __ModuleLoader__: { load: record => records.push(record) } } });
  const record = records.find(record => record.id === '@deepseek-ai/dsh-client-ui-' + name && !record.chunk);
  assert.ok(record, 'installed package owner: ' + name);
  return record;
}

function assertStyleOwner(record, owner, path, classes) {
  assert.equal(record.id, '@deepseek-ai/dsh-client-ui-' + owner, 'stylesheet owner');
  const descriptor = record.meta?.().stylesheets?.[path];
  assert.equal(typeof descriptor?.text, 'function', 'installed stylesheet path: ' + owner + '/' + path);
  const css = descriptor.text({ asset: reference => reference });
  for (const name of classes.split(' ')) assert.ok(css.includes('.' + name), 'installed owner/path/class: ' + owner + '/' + path + '/' + name);
}

test('host window signatures: source gates opt in only the verified rc.2 release', async () => {
  const client = await readFile(new URL('../src/client.js', import.meta.url), 'utf8');
  const chrome = await readFile(new URL('../src/chrome.js', import.meta.url), 'utf8');
  assert.equal(client.match(/^const HOST_WINDOWS_RELEASE = '([^']+)';/m)?.[1], VERIFIED_RELEASE,
    'source gate must match the verified rc.2 structural verification');
  assert.match(chrome, /body\.getAttribute\('data-dsc-host-windows'\) === '0\.3\.0-rc\.2'/);
});

function lightboxBackdrop(parts) {
  return { role: 'dialog', ariaModal: 'true', children: parts.map(stage => ({ className: 'Zz70EW_stage', children: stage })) };
}
function hasClass(node, className) { return node.className === className; }
function hasSameStageLightboxParts(backdrop) {
  return backdrop.role === 'dialog' && backdrop.ariaModal === 'true' && backdrop.children.some(stage => {
    const mask = stage.children.find(node => hasClass(node, 'Zz70EW_mask') && node.ariaHidden === 'true');
    const image = stage.children.find(node => hasClass(node, 'Zz70EW_image'));
    const close = stage.children.find(node => hasClass(node, 'Zz70EW_close') && node.ariaLabel);
    return mask && image && close;
  });
}

test('host window signatures: browser CSS rejects splitStages and applies only to a complete lightbox stage', browserOnly, async t => {
  const page = await fixturePage(t);
  const css = await readFile(new URL('../src/host-windows.css', import.meta.url), 'utf8');
  const selector = css.split('\n').find(line => line.startsWith('body[') && line.includes('.Zz70EW_backdrop')).trim().slice(0, -1).trim();
  await page.setContent(`<body data-dsh-codex-style data-dsc-host-windows="0.3.0-rc.2">
    <div id="complete" class="Zz70EW_backdrop" role="dialog" aria-modal="true"><div class="Zz70EW_stage">
      <div class="Zz70EW_mask" aria-hidden="true"></div><img class="Zz70EW_image"><button class="Zz70EW_close" aria-label="关闭"></button>
    </div></div>
    <div id="splitStages" class="Zz70EW_backdrop" role="dialog" aria-modal="true"><div class="Zz70EW_stage">
      <div class="Zz70EW_mask" aria-hidden="true"></div></div><div class="Zz70EW_stage">
      <img class="Zz70EW_image"><button class="Zz70EW_close" aria-label="关闭"></button>
    </div></div></body>`);
  const result = await page.evaluate(({ selector, css }) => {
    const supported = CSS.supports(`selector(${selector})`);
    const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
    return {
      supported,
      complete: supported ? document.querySelectorAll('#complete').length && document.querySelector('#complete .Zz70EW_stage').matches(selector) : false,
      splitStages: supported ? Array.from(document.querySelectorAll('#splitStages .Zz70EW_stage')).some(node => node.matches(selector)) : false,
      mask: getComputedStyle(document.querySelector('#complete .Zz70EW_mask')).backgroundColor,
      splitMask: getComputedStyle(document.querySelector('#splitStages .Zz70EW_mask')).backgroundColor,
    };
  }, { selector, css });
  assert.equal(result.supported, true, 'CSS must be accepted by Chromium; nested :has() is invalid');
  assert.equal(result.complete, true);
  assert.equal(result.splitStages, false, 'parts split across stages must not match the actual selector');
  assert.equal(result.mask, 'rgba(0, 0, 0, 0.65)');
  assert.equal(result.splitMask, 'rgba(0, 0, 0, 0)');
  await page.evaluate(() => document.body.setAttribute('data-dsc-color-scheme', 'light'));
  assert.equal(await page.locator('#complete .Zz70EW_mask').evaluate(node => getComputedStyle(node).backgroundColor), 'rgba(242, 243, 245, 0.94)');
  assert.equal(await page.locator('#splitStages .Zz70EW_mask').evaluate(node => getComputedStyle(node).backgroundColor), 'rgba(0, 0, 0, 0)');
});

test('host window signatures: split-stage lightbox structures fail closed', () => {
  const splitStages = lightboxBackdrop([
    [{ className: 'Zz70EW_mask', ariaHidden: 'true' }],
    [{ className: 'Zz70EW_image' }, { className: 'Zz70EW_close', ariaLabel: '关闭' }]
  ]);
  const sameStage = lightboxBackdrop([[
    { className: 'Zz70EW_mask', ariaHidden: 'true' },
    { className: 'Zz70EW_image' },
    { className: 'Zz70EW_close', ariaLabel: '关闭' }
  ]]);
  assert.equal(hasSameStageLightboxParts(splitStages), false, 'mask/image/close split across stages must not match');
  assert.equal(hasSameStageLightboxParts(sameStage), true, 'one stage must contain mask/image/close');
});

test('host window signatures: CSS keeps exact verified structures and consumer selectors', async () => {
  const css = await readFile(new URL('../src/host-windows.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /0\.2\.2-rc\.5|_root_1ytzq_|_dialog_1ytzq_|_backdrop_19zw2_|_confirmation_1cz0t_/);
  const modal = '.YND1Ca_root[role="presentation"]:has(> .YND1Ca_mask[aria-hidden="true"])';
  assert.ok(css.includes(modal + ' > .YND1Ca_dialog[role="dialog"][aria-modal="true"]'));
  const lightbox = '.Zz70EW_backdrop[role="dialog"][aria-modal="true"] > .Zz70EW_stage:has(> .Zz70EW_mask[aria-hidden="true"]):has(> img.Zz70EW_image):has(> button.Zz70EW_close[aria-label])';
  assert.ok(css.includes(lightbox), 'lightbox must bind mask/image/close to one stage');
  assert.doesNotMatch(css, /\.Zz70EW_backdrop[^{}]*:has\(> \.Zz70EW_stage > \.Zz70EW_mask[^{}]*\)\s*:has\(> \.Zz70EW_stage > img/);
  assert.ok(css.includes('& > button.Zz70EW_close[aria-label]'));
  assert.match(css, /--dsc-host-modal-inset: max\(24px, var\(--dsh-frame-overlay-top, 24px\)\)/);
  assert.match(css, /block-size: 36px/);
  for (const [owner, , classes] of styleSignatures) {
    if (owner === 'primitives') continue;
    for (const name of classes.split(' ')) assert.ok(css.includes('.' + name), 'preserved exact consumer selector: ' + name);
  }
});

test('host window signatures: hero menu retains direct relationships and restore path', async () => {
  const chrome = (await readFile(new URL('../src/chrome.js', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  const menu = sourceSection(chrome, 'function findHeroWorkspaceMenu(', '\nfunction makeHeroWorkspace(');
  for (const signature of [
    'Array.from(body.children)', "node.hasAttribute('data-menu-material')", "node.getAttribute('role') === 'menu'",
    'node.style.positionAnchor === name', 'menus.length === 1', 'Array.from(menu.children)',
    'sections.length < 1 || sections.length > 2', 'button[role="menuitem"]',
    'svg[data-icon="dsw-icon-folder-close-regular"]', 'span[aria-hidden="true"]',
    'parent.parentElement === button', 'button.parentElement?.parentElement === list',
    'icon.parentElement.parentElement !== add', 'add.parentElement?.parentElement !== footer',
    'previous.restore.reverse().forEach(restore => restore())', 'release();\n      if (!next) return;'
  ]) assert.ok(menu.includes(signature), 'retained runtime menu contract: ' + signature);
});

test('host window signatures: real rc.2 search menu contract is explicitly supported and unrelated portals fail closed', installedOnly, async t => {
  const chrome = await readFile(new URL('../src/chrome.js', import.meta.url), 'utf8');
  const source = await readFile(new URL('../src/client.js', import.meta.url), 'utf8');
  const { client } = await openInstalledHost(t, installedAsar);
  const workspace = sourceSection(await client('workspace'), 'function WorkspacePickFlow(', 'function surfaceFlow(');
  assert.ok(workspace.includes('const showSearch=!addOnly&&workspaces.length>1'), 'two or more workspaces enable search');
  assert.match(workspace, /\.Menu,\{open:[\s\S]+search:[\s\S]+portal:true,anchorRef:/);
  const primitives = await client('primitives');
  const nativeMenu = sourceSection(primitives, 'function Menu(', 'const DOCUMENT_ZOOM=');
  assert.ok(nativeMenu.includes('"data-menu-popup":visible&&hasSearch?``:void 0,role:visible&&!hasSearch?`menu`:void 0'));
  assert.ok(nativeMenu.includes('className:Menu_module_css_default.searchRows,role:searchRowsRole,children:rows'));
  assert.ok(nativeMenu.includes('role:`searchbox`,"aria-label":search.label'));
  const menu = sourceSection(chrome, 'function findHeroWorkspaceMenu(', '\nfunction makeHeroWorkspace(');
  assert.ok(menu.includes("node.hasAttribute('data-menu-material')"));
  assert.ok(menu.includes("node.getAttribute('role') === 'menu'"));
  assert.ok(menu.includes("node.hasAttribute('data-menu-popup')"), 'search popup marker is required for the alternate role shape');
  assert.ok(menu.includes("node.querySelectorAll(':scope > [data-search-field]').length === 1"));
  assert.ok(menu.includes("node.querySelectorAll(':scope > [role=\"menu\"]').length === 1"));
  assert.ok(menu.includes('svg[data-icon="dsw-icon-folder-close-regular"]'));
  assert.ok(source.includes("HOST_WINDOWS_RELEASE = '0.3.0-rc.2'"));
});

test('host window signatures: search popup fixture is owned while lookalike portals are rejected', async () => {
  const chrome = await readFile(new URL('../src/chrome.js', import.meta.url), 'utf8');
  const helper = sourceSection(chrome, 'function findHeroWorkspaceMenu(', '\nfunction HeroWorkspaceMenuPresentation(');
  const scope = { document: { body: {} } };
  new Script(helper + '\nthis.findHeroWorkspaceMenu = findHeroWorkspaceMenu;').runInNewContext(scope);
  const makeNode = (attributes = {}, children = []) => ({
    children,
    style: { anchorName: attributes.anchorName || '', positionAnchor: attributes.positionAnchor || '' },
    hasAttribute(name) { return Object.hasOwn(attributes, name); },
    getAttribute(name) { return attributes[name] ?? null; },
    querySelectorAll(selector) {
      if (selector === ':scope > [data-search-field]') return children.filter(child => child.hasAttribute('data-search-field'));
      if (selector === ':scope > [role="menu"]') return children.filter(child => child.getAttribute('role') === 'menu');
      return [];
    }
  });
  const anchor = { style: { anchorName: '--dsh-menu-trigger-search' } };
  const list = makeNode({ role: 'menu' });
  const searchField = makeNode({ 'data-search-field': '' });
  const searchSurface = makeNode({ 'data-menu-material': 'translucent', 'data-menu-popup': '', anchorName: '', positionAnchor: anchor.style.anchorName }, [searchField, list]);
  const body = { children: [searchSurface] };
  assert.equal(scope.findHeroWorkspaceMenu(anchor, body), searchSurface, 'rc.2 search popup should be owned');
  const unrelated = makeNode({ 'data-menu-material': 'translucent', 'data-menu-popup': '', positionAnchor: anchor.style.anchorName }, [makeNode({ 'data-search-field': '' }), makeNode({ role: 'listbox' })]);
  body.children = [unrelated];
  assert.equal(scope.findHeroWorkspaceMenu(anchor, body), null, 'lookalike popup with wrong nested role must fail closed');
});

test('host window signatures: browser search popup presentation preserves direct sections and restores on signature withdrawal', browserOnly, async t => {
  const page = await fixturePage(t);
  const chrome = await readFile(new URL('../src/chrome.js', import.meta.url), 'utf8');
  const helpers = sourceSection(chrome, 'function setHeroAttribute(', '\nfunction expandedHeroForgeTrigger(') + '\n' +
    sourceSection(chrome, 'function findHeroWorkspaceMenu(', '\nfunction heroWorkspaceMainSession(');
  const material = '<div aria-hidden="true"></div>';
  const row = icon => `<div><button role="menuitem"><span aria-hidden="true"><svg data-icon="${icon}"></svg></span></button></div>`;
  const sections = `<div role="presentation">${row('dsw-icon-folder-close-regular')}${row('dsw-icon-folder-close-regular')}</div><div role="presentation">${row('dsw-icon-plus-outline-regular')}</div>`;
  await page.setContent(`<body data-dsc-host-windows="0.3.0-rc.2"><button id="anchor" style="anchor-name:--dsh-menu-trigger-search"></button>
    <div id="popup" data-menu-material="translucent" data-menu-popup style="position-anchor:--dsh-menu-trigger-search" aria-label="original" data-anchor-side="bottom">
      ${material}<div data-search-field><input role="searchbox" aria-label="搜索"></div><div role="menu">${sections}</div>
    </div></body>`);
  await page.addScriptTag({ content: `window.cleanup=[]; window.states=[];
    const useState = () => [[], next => window.states.push(next.length)];
    const useLayoutEffect = fn => { const off=fn(); if(off)window.cleanup.push(off); };
    const createPortal = () => null; const h=() => null; const PrototypeIcon=()=>null;
    ${helpers}
    window.mount=()=>HeroWorkspaceMenuPresentation({anchor:{current:document.querySelector('#anchor')},open:true});
    window.mount();` });
  const popup = page.locator('#popup');
  assert.equal(await popup.getAttribute('data-dsc-hero-workspace-menu'), '', 'actual search signature owns the popup');
  assert.equal(await popup.locator('[data-dsc-hero-project-glyph-seat]').count(), 2);
  assert.equal(await popup.locator('[data-dsc-hero-workspace-footer] > div > [data-dsc-hero-workspace-add]').count(), 1);
  await popup.evaluate(node => node.removeAttribute('data-menu-popup'));
  await page.waitForFunction(() => !document.querySelector('#popup').hasAttribute('data-dsc-hero-workspace-menu'));
  assert.equal(await popup.getAttribute('aria-label'), 'original');
  assert.equal(await popup.getAttribute('data-anchor-side'), 'bottom');
  assert.equal(await popup.locator('[data-dsc-hero-project-glyph-seat]').count(), 0);
  await popup.evaluate(node => node.setAttribute('data-menu-popup', ''));
  await page.waitForFunction(() => document.querySelector('#popup').hasAttribute('data-dsc-hero-workspace-menu'));
  await popup.locator('[data-search-field]').evaluate(node => node.removeAttribute('data-search-field'));
  await page.waitForFunction(() => !document.querySelector('#popup').hasAttribute('data-dsc-hero-workspace-menu'));
  assert.equal(await popup.getAttribute('aria-label'), 'original');
  assert.equal(await popup.locator('[data-dsc-hero-project-glyph-seat]').count(), 0);
  await popup.locator('input[role="searchbox"]').evaluate(node => node.parentElement.setAttribute('data-search-field', ''));
  await page.waitForFunction(() => document.querySelector('#popup').hasAttribute('data-dsc-hero-workspace-menu'));
  await popup.evaluate(node => {
    const duplicate = node.cloneNode(true); duplicate.id = 'duplicate'; document.body.appendChild(duplicate);
  });
  await page.waitForFunction(() => !document.querySelector('#popup').hasAttribute('data-dsc-hero-workspace-menu'));
  assert.equal(await popup.getAttribute('aria-label'), 'original', 'ambiguous direct portals restore ownership');
  await page.locator('#duplicate').evaluate(node => node.remove());
  await page.waitForFunction(() => document.querySelector('#popup').hasAttribute('data-dsc-hero-workspace-menu'));
  await page.evaluate(() => window.cleanup.reverse().forEach(off => off()));
  assert.equal(await popup.getAttribute('data-dsc-hero-workspace-menu'), null);
  assert.equal(await popup.getAttribute('aria-label'), 'original');
});

test('host window signatures: local metadata fixture rejects wrong owner, path and hash-only evidence', () => {
  const record = { id: '@deepseek-ai/dsh-client-ui-primitives', meta: () => ({ stylesheets: {
    'src/client/Modal.module.css': { text: () => '.YND1Ca_root{} .YND1Ca_mask{}' }
  } }) };
  assertStyleOwner(record, 'primitives', 'src/client/Modal.module.css', 'YND1Ca_root YND1Ca_mask');
  assert.throws(() => assertStyleOwner(record, 'workspace', 'src/client/Modal.module.css', 'YND1Ca_root'), /stylesheet owner/);
  assert.throws(() => assertStyleOwner(record, 'primitives', 'src/client/ImageLightbox.module.css', 'YND1Ca_root'), /stylesheet path/);
  assert.throws(() => assertStyleOwner(record, 'primitives', 'src/client/Modal.module.css', '_root_1ytzq_6'), /owner\/path\/class/);
});

test('host window signatures: installed release identity matches source gates', installedOnly, async t => {
  const { entry } = await openInstalledHost(t, installedAsar);
  const modules = 'dsh-client-modules/';
  const version = JSON.parse(await entry(modules + 'package.json')).version;
  assert.equal(version, VERIFIED_RELEASE, 'review structure before opting in any other release, including stable 0.3.0');
  const source = await readFile(new URL('../src/client.js', import.meta.url), 'utf8');
  assert.equal(source.match(/^const HOST_WINDOWS_RELEASE = '([^']+)';/m)?.[1], version, 'release gate matches verified ASAR');
  const registry = await entry(modules + 'src/index.ts');
  assert.match(registry, /const \{ version \} = createRequire\(import\.meta\.url\)\('\.\.\/package\.json'\)/);
  assert.match(registry, /release: this\.release/);
  assert.match(await entry(modules + 'src/client/manifest.ts'), /decodeRelease\(graph\.release\)/);
  const bootClient = await entry(modules + 'src/client/index.ts');
  assert.match(bootClient, /manifest: parseBootManifest\(options\.boot\)/);
  assert.match(bootClient, /\.provide\('modules', modules\)/);
});

test('host window signatures: installed renderer exposes semantic anchors and DocumentStyles ownership', installedOnly, async t => {
  const { client } = await openInstalledHost(t, installedAsar);
  const source = await client('renderer');
  for (const attribute of ['data-slot', 'data-slot-factory', 'data-slot-factory-children', 'data-slot-children', 'data-slot-item']) {
    assert.match(source, new RegExp('"data-plugin":[^,}]+,"' + attribute + '":'), 'plugin-owned anchor: ' + attribute);
  }
  assert.match(source, /ANCHOR_STYLE=\{display:`contents`\}/);
  const styles = sourceSection(source, 'var DocumentStyles=class', 'function BootHandoff(');
  assert.ok(styles.includes('record.meta().stylesheets'));
  assert.ok(styles.includes('element.setAttribute(`data-plugin`,owner);element.setAttribute(`data-path`,path)'));
  assert.ok(styles.includes('record.element.remove()'), 'DocumentStyles dispose removes owned styles');
});

test('host window signatures: installed Modal and ImageLightbox keep role ARIA children and focus restoration', installedOnly, async t => {
  const { client } = await openInstalledHost(t, installedAsar);
  const source = await client('primitives');
  const modal = sourceSection(source, 'function Modal(', 'var RiskConfirmation_module_css_default=');
  assert.match(modal, /useModalLayer\(dialog,open,onClose\)/);
  assert.match(modal, /className:Modal_module_css_default\.root,role:`presentation`,onKeyDownCapture,children:\[\(0,react_jsx_runtime\.jsx\)\(`div`,\{className:Modal_module_css_default\.mask,/);
  assert.match(modal, /"aria-hidden":`true`,onClick:onClose\}\),\(0,react_jsx_runtime\.jsx\)\(`div`,\{ref:dialog,/);
  assert.match(modal, /className:clsx\(Modal_module_css_default\.dialog,[^)]*\),role:`dialog`,"aria-modal":`true`,"aria-label":title/);
  assert.ok(modal.endsWith('),document.body)}'), 'Modal body portal');
  const layer = sourceSection(source, 'function useModalLayer(', 'function menuHoverAllowed(');
  for (const contract of ['const previous=document.activeElement', 'stack.at(-1)!==layer', 'event.key===`Escape`', 'document.removeEventListener(`keydown`,keydown)', 'pendingRestore.current=target;focusWithoutRing(target)']) {
    assert.ok(layer.includes(contract), 'Modal layer close/restore: ' + contract);
  }
  const lightbox = sourceSection(source, 'function ImageLightbox(', 'var ImagePreview_module_css_default=');
  assert.match(lightbox, /className:ImageLightbox_module_css_default\.backdrop,role:`dialog`,"aria-modal":`true`,"aria-label":labels\.dialog,children:\(0,react_jsx_runtime\.jsxs\)\(`div`,\{className:ImageLightbox_module_css_default\.stage,children:\[/);
  assert.match(lightbox, /className:ImageLightbox_module_css_default\.mask,"aria-hidden":`true`,onMouseDown:onClose\}\),\(0,react_jsx_runtime\.jsx\)\(`img`,\{className:ImageLightbox_module_css_default\.image,src,alt,/);
  assert.match(lightbox, /\(`button`,\{ref:closeRef,type:`button`,className:ImageLightbox_module_css_default\.close,"aria-label":labels\.close,onClick:onClose/);
  for (const contract of ['event.key===`Escape`', 'event.stopPropagation();onClose()', 'window.removeEventListener(`keydown`,onKeyDown,true)', 'restoreRef.current?.focus()']) {
    assert.ok(lightbox.includes(contract), 'ImageLightbox close/restore: ' + contract);
  }
});

test('host window signatures: installed workspace and primitives jointly prove native menu structure', installedOnly, async t => {
  const { client } = await openInstalledHost(t, installedAsar);
  const workspace = sourceSection(await client('workspace'), 'function WorkspacePickFlow(', 'function surfaceFlow(');
  assert.match(workspace, /\.IconFolderCloseRegular,\{size:16\}/);
  assert.match(workspace, /\.Menu,\{open:[\s\S]+items,\.\.\.pinAdd\?\{footer:addEntries\}:\{\},search:[\s\S]+selectedId,onSelect:handleSelect,onClose,side,portal:true,anchorRef:/);
  const source = await client('primitives');
  const surface = sourceSection(source, 'function MenuSurface(', 'function anchors(');
  assert.match(surface, /"data-menu-material":`translucent`/);
  assert.match(surface, /"data-menu-backing":``[\s\S]+document\.body/);
  assert.match(surface, /id\.replace\(\/\[\^\\w-\]\//);
  const menu = sourceSection(source, 'function Menu(', 'const DOCUMENT_ZOOM=');
  assert.ok(menu.includes('positionAnchor:portal?anchorName:void 0'));
  assert.ok(menu.includes('element.style.setProperty(`anchor-name`,anchorName)'), 'anchor assignment is performed by host trigger binding');
  assert.ok(menu.includes('role:visible&&!hasSearch?`menu`:void 0'));
  assert.ok(menu.includes('(0,react_dom.createPortal)(list,document.body)'));
  assert.match(menu, /role:`presentation`,children:[\s\S]+role:`presentation`,children:/);
  const row = sourceSection(source, 'function MenuRow(', 'function menuIconColumns(');
  assert.match(row, /\(`button`,\{\.\.\.button,type:`button`,role:`menuitem`/);
  assert.match(row, /\(`span`,\{"aria-hidden":decorativeIcon\|\|void 0,className:Menu_module_css_default\.itemIcon,children:icon\}/);
  assert.ok(source.includes('IconFolderCloseRegular=productIcon(`folder-close`,`regular`)'));
  const product = sourceSection(source, 'function productIcon(', 'const IconLayersOutlineRegular=');
  assert.match(product, /\(`svg`,\{[\s\S]+"data-icon":id,"aria-hidden":`true`/);
});

test('host window signatures: installed exact CSS classes are bound to package owner and metadata path', installedOnly, async t => {
  const { client } = await openInstalledHost(t, installedAsar);
  const records = new Map();
  for (const [owner, path, classes] of styleSignatures) {
    if (!records.has(owner)) records.set(owner, packageRecord(await client(owner), owner));
    assertStyleOwner(records.get(owner), owner, path, classes);
  }
});

test('host Config projects streamingHighlightReveal as volatile boolean default true', async () => {
  const source = await readFile(new URL('../src/host.mjs', import.meta.url), 'utf8');
  assert.match(source, /streamingHighlightReveal\s*=\s*schema\?\.boolean\?\.\(\)\.default\(true\)/);
  assert.match(source, /streamingHighlightReveal\s*:\s*streamingHighlightReveal\.volatile\(\)/);
});
