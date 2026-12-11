import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp, open, readFile, rm } from 'node:fs/promises';
import { apply as applySkillsHost } from '../src/skills-host.mjs';
import { applyEnvironmentService } from '../src/community-environment.mjs';
import { applyNotificationsHost } from '../src/notifications-host.mjs';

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

test('host window signatures: generated CSS includes the complete scoped override', async () => {
  const css = await readFile(new URL('../src/host-windows.css', import.meta.url), 'utf8');
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const prefix = '    const CSS_TEXT = ';
  const line = bundle.split(String.fromCharCode(10)).find(line => line.startsWith(prefix));
  assert.ok(line && line.trimEnd().endsWith(';'), 'the generated bundle includes CSS_TEXT');
  assert.ok(JSON.parse(line.trimEnd().slice(prefix.length, -1)).replace(/\r\n/g, '\n').endsWith('\n' + css.replace(/\r\n/g, '\n')));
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

const installedAsar = process.env.DSH_ASAR;
test('host window signatures: release identity and supported shared window consumers match the installed host',
  { skip: !installedAsar && 'set DSH_ASAR to an installed DSH app.asar' }, async t => {
    const { entry, webAsset, client } = await openInstalledHost(t, installedAsar);
    const modules = 'dsh-client-modules/';
    const version = JSON.parse(await entry(modules + 'package.json')).version;
    assert.equal(version, '0.2.2-rc.5', 'review new host signatures before opting in another version');
    const registry = await entry(modules + 'src/index.ts');
    assert.match(registry, /const \{ version \} = createRequire\(import\.meta\.url\)\('\.\.\/package\.json'\)/);
    assert.match(registry, /release: this\.release/);
    assert.match(await entry(modules + 'src/client/manifest.ts'), /decodeRelease\(graph\.release\)/);
    const bootClient = await entry(modules + 'src/client/index.ts');
    assert.match(bootClient, /manifest: parseBootManifest\(options\.boot\)/);
    assert.match(bootClient, /\.provide\('modules', modules\)/);
    const signatures = [
      [await webAsset(/^index-.*\.css$/), '_root_1ytzq_6 _mask_1ytzq_18 _dialog_1ytzq_33 _content_1ytzq_63 _header_1ytzq_71 _body_1ytzq_99 _footer_1ytzq_141 _confirmation_1cz0t_1 _confirmationContent_1cz0t_7'],
      [await client('workspace'), 'GAkraW_renameInput wnFoaW_renameInput'],
      [await client('directory-picker-browse'), '_3zXc5G_dialog _3zXc5G_editorScope _3zXc5G_content _3zXc5G_footerBar _3zXc5G_createDialog _3zXc5G_createBody _3zXc5G_createInput'],
      [await client('plugin-manager'), 'V7pFBG_installDialog V7pFBG_wizard V7pFBG_wizardScroll'],
      [await client('agent-preset'), 'Fi3Lcq_guideDialog Fi3Lcq_guideLayout'],
      [await client('settings-models'), 'TLFO4W_dialog TLFO4W_content'],
      [await client('settings-account'), 'J8V0KW_dialog J8V0KW_content GAdqeW_confirmation'],
      [await client('settings-general'), 'AnXs9G_overlay AnXs9G_mask AnXs9G_panel AnXs9G_nav AnXs9G_navList AnXs9G_options'],
      [await client('shortcuts'), 'St8tea_dialog St8tea_searchField St8tea_contents St8tea_list'],
      [await client('settings-account'), 'kBGKfW_onboardingOverlay kBGKfW_onboardingStage MKE-pW_overlay MKE-pW_header MKE-pW_viewport MKE-pW_back'],
      [await webAsset(/^index-.*\.css$/), '_backdrop_19zw2_2 _stage_19zw2_9 _mask_19zw2_19 _close_19zw2_37']
    ];
    for (const [asset, classes] of signatures) {
      for (const name of classes.split(' ')) assert.ok(asset.includes('.' + name), 'installed style: ' + name);
    }
  });
