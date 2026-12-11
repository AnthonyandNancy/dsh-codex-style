import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const raw = await readFile(new URL('../assets/icons.json', import.meta.url), 'utf8');
const icons = JSON.parse(raw);
const sources = {
  chrome: await readFile(new URL('../src/chrome.js', import.meta.url), 'utf8'),
  todo: await readFile(new URL('../src/todo.js', import.meta.url), 'utf8'),
  queue: await readFile(new URL('../src/queue.js', import.meta.url), 'utf8'),
  client: await readFile(new URL('../src/client.js', import.meta.url), 'utf8'),
  summary: await readFile(new URL('../src/session-summary.js', import.meta.url), 'utf8'),
};

const SITE_VIEWBOX = {
  siteHome: '0 0 20 20',
  siteHomeFill: '0 0 20 20',
  siteTasks: '0 0 20 20',
  siteTasksFill: '0 0 20 20',
  sitePlugins: '0 0 20 20',
  siteMore: '0 0 20 20',
  siteFolder: '0 0 20 20',
  sitePin: '0 0 16 16',
  sitePinFill: '0 0 16 16',
  siteArchive: '0 0 16 16',
  siteSidebar: '0 0 20 20',
  siteSort: '0 0 16 16',
  siteChevronRight: '0 0 12 12',
  siteDesktop: '0 0 16 16',
  siteNewChat: '0 0 16 16',
};

// paths 是本文件下方逐一解析的对象键；只用于校验引用，不重复渲染逻辑。
const localPaths = new Set([...sources.client.matchAll(/^  ([a-zA-Z]+): '/gm)].map(match => match[1]));

test('icon manifest has unique keys and parses', () => {
  const rawKeys = [...raw.matchAll(/^\s*"([^"]+)"\s*:/gm)].map(match => match[1]);
  assert.equal(new Set(rawKeys).size, rawKeys.length, 'duplicate JSON property names');
  assert.equal(rawKeys.length, 31);
  assert.deepEqual(Object.keys(icons).sort(), rawKeys.sort());
  assert.deepEqual(rawKeys, [
    ...Object.keys(SITE_VIEWBOX),
    'home', 'tasks', 'plugins', 'settings', 'newChat', 'more',
    'siteSessionSummary', 'todoPending', 'todoInProgress', 'todoCompleted',
    'siteArchiveDialogClose', 'queueLead', 'queueSteer', 'notificationBell',
    'projectFolderClosed', 'projectFolderOpen'
  ].sort());
});

test('sprite-backed site icons keep their source grid and fill mode', () => {
  for (const [key, viewBox] of Object.entries(SITE_VIEWBOX)) {
    const svg = icons[key];
    assert.ok(svg, `${key} missing`);
    assert.match(svg, /^<svg\b/, `${key} must start with svg`);
    assert.match(svg, new RegExp(`viewBox="${viewBox.replace(/ /g, ' ')}"`), `${key} viewBox`);
    assert.match(svg, /fill="currentColor"/, `${key} fill`);
    assert.doesNotMatch(svg, /\bstroke=/, `${key} must not declare stroke`);
    assert.doesNotMatch(svg, /class=/, `${key} must not carry classes`);
    assert.match(svg, /aria-hidden="true"/, `${key} aria-hidden`);
  }
});

test('project folders use two distinct local 16px outline assets', () => {
  for (const name of ['projectFolderClosed', 'projectFolderOpen']) {
    assert.match(icons[name], /viewBox="0 0 16 16"/);
    assert.match(icons[name], /fill="none" stroke="currentColor" stroke-width="1"/);
    assert.match(icons[name], /aria-hidden="true"/);
  }
  assert.notEqual(icons.projectFolderClosed, icons.projectFolderOpen);
  assert.match(sources.client, /open \? 'projectFolderOpen' : 'projectFolderClosed'/);
});

test('summary uses a local two-dot glyph on the 12px reference grid', () => {
  const svg = icons.siteSessionSummary;
  assert.ok(svg, 'summary asset missing');
  assert.match(svg, /viewBox="0 0 12 12"/);
  assert.match(svg, /fill="currentColor"/);
  assert.match(svg, /aria-hidden="true"/);
  assert.equal([...svg.matchAll(/<circle\b/g)].length, 2);
  assert.equal([...svg.matchAll(/<rect\b/g)].length, 2);
  assert.match(sources.summary, /PrototypeIcon, \{ name: 'siteSessionSummary'/);
});

test('archive confirmation uses a local cross glyph on the 21px grid', () => {
  const svg = icons.siteArchiveDialogClose;
  assert.ok(svg, 'archive confirmation close asset missing');
  assert.match(svg, /viewBox="0 0 21 21"/);
  assert.match(svg, /fill="currentColor"/);
  assert.match(svg, /aria-hidden="true"/);
  assert.doesNotMatch(svg, /\bstroke=/);
  assert.equal([...svg.matchAll(/<rect\b/g)].length, 2);
  assert.match(sources.client, /PrototypeIcon, \{ name: 'siteArchiveDialogClose'/);
});

test('site icons preserve fill rules where the source has holes', () => {
  for (const key of ['siteTasks', 'siteArchive', 'siteDesktop', 'siteNewChat']) {
    assert.match(icons[key], /fill-rule="evenodd"/, `${key} fill-rule`);
  }
  assert.match(icons.siteArchive, /clip-rule="evenodd"/);
  assert.match(icons.siteDesktop, /clip-rule="evenodd"/);
  assert.match(icons.siteNewChat, /clip-rule="evenodd"/);
});

test('icon manifest rejects active or external content', () => {
  for (const [key, svg] of Object.entries(icons)) {
    assert.doesNotMatch(svg, /<script/i, `${key} script`);
    assert.doesNotMatch(svg, /<foreignObject/i, `${key} foreignObject`);
    assert.doesNotMatch(svg, /\son[a-z]+=/i, `${key} event handler`);
    assert.doesNotMatch(svg, /\bhref=/i, `${key} href`);
    assert.doesNotMatch(svg, /<image/i, `${key} image`);
    assert.doesNotMatch(svg, /\burl\(/i, `${key} url()`);
  }
});

test('every literal PrototypeIcon consumer resolves to a manifest key', () => {
  const names = new Set();
  for (const source of Object.values(sources)) {
    for (const match of source.matchAll(/PrototypeIcon, \{ name: '([^']+)'/g)) names.add(match[1]);
    for (const match of source.matchAll(/name: '([a-zA-Z]+)', className: 'dsc-site-icon'/g)) names.add(match[1]);
  }
  // rail item() passes the artwork name through variables; the literal table is covered below.
  for (const name of names) assert.ok(icons[name], `missing icon asset: ${name}`);
});

test('every literal local Icon consumer resolves to a path', () => {
  const names = new Set();
  for (const source of Object.values(sources)) {
    for (const match of source.matchAll(/(?<![A-Za-z])Icon, \{ name: '([^']+)'/g)) names.add(match[1]);
  }
  for (const name of names) assert.ok(localPaths.has(name), `missing local icon path: ${name}`);
});

test('session pin and archive consumers use sprite assets', () => {
  assert.match(sources.client, /filled \? 'sitePinFill' : 'sitePin'/);
  assert.match(sources.client, /PrototypeIcon, \{ name: 'siteArchive'/);
  assert.doesNotMatch(sources.client, /PinMark[\s\S]{0,160}<svg/);
});

test('plugins and more have no invented filled variants', () => {
  assert.equal(icons.sitePluginsFill, undefined);
  assert.equal(icons.siteMoreFill, undefined);
  assert.match(sources.chrome, /'sitePlugins', 'sitePlugins'/);
  assert.match(sources.chrome, /'siteMore', 'siteMore'/);
});

test('Todo status icons use local currentColor artwork on the 16px grid', () => {
  for (const name of ['todoPending', 'todoInProgress', 'todoCompleted']) {
    assert.ok(icons[name], `${name} missing`);
    assert.match(icons[name], /viewBox="0 0 16 16"/);
    assert.match(icons[name], /stroke="currentColor"/);
    assert.match(icons[name], /aria-hidden="true"/);
  }
});

test('notification bell uses the canonical Codex 20px artwork', () => {
  const svg = icons.notificationBell;
  assert.ok(svg, 'notificationBell missing');
  assert.match(svg, /viewBox="0 0 20 20"/);
  assert.match(svg, /width="20" height="20"/);
  assert.match(svg, /fill="currentColor"/);
  assert.match(svg, /aria-hidden="true"/);
  assert.match(svg, /M10\.0004 2\.04327/);
  assert.doesNotMatch(svg, /\bstroke=|\bclass=|\bdata-src=/);
  assert.equal((svg.match(/<path\b/g) || []).length, 1);
  assert.match(sources.chrome, /PrototypeIcon, \{ name: 'notificationBell'/);
});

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

test('Codex queue icons match their local reference grid', () => {
  for (const name of ['queueLead', 'queueSteer']) {
    const svg = icons[name];
    assert.ok(svg, `${name} missing`);
    assert.match(svg, /viewBox="0 0 20 20"/);
    assert.match(svg, /stroke="currentColor"/);
    assert.match(svg, /aria-hidden="true"/);
    assert.ok(sources.queue.includes("PrototypeIcon, { name: '" + name + "'"), `${name} is used by the queue`);
  }
});
