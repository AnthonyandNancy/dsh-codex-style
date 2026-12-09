import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, mkdir, writeFile, readFile, realpath, lstat, rm, symlink } from 'node:fs/promises';
import { closeSync, existsSync, openSync, readSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, dirname, basename, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { load as parseYaml } from 'js-yaml';
const source = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(await readFile(join(source, 'package.json'), 'utf8'));
const installer = join(source, 'scripts/install.mjs');
const anthonyPackage = '@anthony/dsh-codex-style';
const legacyScopedPackage = '@xinxing1708/dsh-codex-style';
const summaryFiles = ['lib/session-summary.js', 'locale/session-summary/en.json', 'locale/session-summary/zh.json'];
const notificationFiles = ['lib/notifications-host.js', 'lib/notifications/toast.ps1'];
const lock = "lockfileVersion: '9.0'\n\nimporters:\n\n  .:\n    dependencies:\n      fixture:\n        specifier: 1.0.0\n        version: 1.0.0\n";
async function fixture(t, { layout = 'legacy', withLock = true, version = '0.2.1-rc.3', dependencies = true, patchText = '[]\n', writeRuntime = true } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'dsh-codex-install-test-'));
  t.after(async () => { assert.ok(root.startsWith(join(tmpdir(), 'dsh-codex-install-test-'))); await rm(root, { recursive: true, force: true }); });
  const home = join(root, 'home'), profile = join(home, 'profiles/desktop'), appData = join(root, 'local');
  const installDir = join(root, 'custom/DeepSeek-Harness');
  const runtimeFile = layout === 'legacy' ? join(home, 'dsh-runtimes/dsh-primary-runtime/runtime.json') : layout === 'custom' ? join(installDir, 'resources/runtime/primary-runtime/runtime.json') : join(appData, 'Programs/DeepSeek Harness/resources/runtime/primary-runtime/runtime.json');
  await mkdir(profile, { recursive: true });
  if (writeRuntime) { await mkdir(dirname(runtimeFile), { recursive: true }); await writeFile(runtimeFile, JSON.stringify({ desktopVersion: version })); }
  const markerPath = join(home, 'dsh-codex-style', 'install-environment.json');
  const environment = async () => JSON.parse(await readFile(markerPath, 'utf8'));
  const config = { name: 'fixture', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base'] } } };
  if (dependencies) config.dependencies = { fixture: '1.0.0' };
  const original = { 'package.json': JSON.stringify(config, null, 2), 'cordis.patch.yml': patchText };
  if (withLock) original['pnpm-lock.yaml'] = lock;
  for (const [file, bytes] of Object.entries(original)) await writeFile(join(profile, file), bytes);
  // 固定 DSH_INSTALL_DIR，避免测试读到本机注册表中的真实 DSH 安装；模拟注册表时用 undefined 移除该变量。
  const env = { ...process.env, DSH_HOME: home, DSH_RUNTIME_FILE: '', DSH_INSTALL_DIR: join(root, 'no-registered-install'), DSH_CODEX_STYLE_TEST_HOSTS: '', DSH_CODEX_STYLE_ALLOW_THIRD_PARTY: '', LOCALAPPDATA: appData, ProgramFiles: join(root, 'programs') };
  const run = (script = installer, extraEnv = {}) => {
    const environmentVariables = { ...env, ...extraEnv };
    for (const key of Object.keys(environmentVariables)) if (environmentVariables[key] === undefined) delete environmentVariables[key];
    return spawnSync(process.execPath, [script], { env: environmentVariables, encoding: 'utf8' });
  };
  // 社区安装会在 JSON 回执前输出可读警告；调用方仍可用 JSON.parse 解析回执，rollback 等纯文本输出原样返回。
  const success = (script, extraEnv) => {
    const result = run(script, extraEnv);
    assert.equal(result.status, 0, result.stderr);
    const start = result.stdout.indexOf('{');
    return start === -1 ? result.stdout : result.stdout.slice(start);
  };
  const restored = async () => {
    for (const [file, bytes] of Object.entries(original)) assert.equal(await readFile(join(profile, file), 'utf8'), bytes);
    if (!withLock) await assert.rejects(lstat(join(profile, 'pnpm-lock.yaml')), { code: 'ENOENT' });
  };
  return { root, home, profile, installDir, runtimeFile, markerPath, environment, run, success, restored };
}
// 推荐版本不作为门禁；旧版、当前版和未来版本均允许安装（不等于实机兼容验收）。
for (const version of ['0.2.1-rc.2', '0.2.1-rc.3', '0.2.1-rc.4', '0.2.1-rc.5', '0.2.1-rc.6', '0.2.1', '0.2.2-rc.1', '0.2.2-rc.2', '0.2.2-rc.3', '0.2.2', '0.2.3', '0.3.0-rc.1', '0.3.0', '1.0.0']) for (const withLock of [true, false]) {
  test(`install, same-version upgrade and two rollbacks; runtime=${version}, lock=${withLock}`, async t => {
    const f = await fixture(t, { version, withLock, dependencies: withLock });
    const a = JSON.parse(f.success()); const link = join(f.profile, 'node_modules', manifest.name);
    assert.equal(a.runtimeVersion, version);
    assert.equal(await realpath(link), await realpath(a.target));
    const patch = parseYaml(await readFile(join(f.profile, 'cordis.patch.yml'), 'utf8'));
    assert.equal(patch.find(row => row.id === 'ui-skin-codex-style')?.name, manifest.name);
    const b = JSON.parse(f.success()); assert.notEqual(a.target, b.target);
    f.success(b.rollback); assert.equal(await realpath(link), await realpath(a.target));
    f.success(a.rollback); await f.restored(); await assert.rejects(lstat(link), { code: 'ENOENT' });
  });
}
for (const patchText of ['  [ ]\r\n', '# keep [] in comment\r\n[] # empty overrides\r\n', '- id: unrelated\n  disabled: true\n']) {
  test(`initial installation produces a readable patch: ${JSON.stringify(patchText)}`, async t => {
    const f = await fixture(t, { patchText, withLock: false });
    const a = JSON.parse(f.success());
    const text = await readFile(join(f.profile, 'cordis.patch.yml'), 'utf8');
    const rows = parseYaml(text);
    assert.ok(Array.isArray(rows));
    assert.equal(rows.filter(row => row.id === 'ui-skin-codex-style').length, 1);
    for (const row of parseYaml(patchText)) assert.deepEqual(rows.find(item => item.id === row.id), row);
    if (patchText.includes('# keep')) assert.ok(text.includes('# keep [] in comment'));
    f.success(a.rollback); await f.restored();
  });
}
test('Windows official installation directory discovery without lock', { skip: process.platform !== 'win32' }, async t => {
  const f = await fixture(t, { layout: 'official', withLock: false }); const a = JSON.parse(f.success());
  assert.equal(resolve(a.runtimePath), resolve(f.runtimeFile)); f.success(a.rollback); await f.restored();
});
test('Windows official runtime takes priority over a leftover legacy runtime', { skip: process.platform !== 'win32' }, async t => {
  const f = await fixture(t, { layout: 'official', withLock: false });
  const legacy = join(f.home, 'dsh-runtimes/dsh-primary-runtime/runtime.json');
  await mkdir(dirname(legacy), { recursive: true }); await writeFile(legacy, JSON.stringify({ desktopVersion: '0.2.1-rc.2' }));
  const a = JSON.parse(f.success()); assert.equal(resolve(a.runtimePath), resolve(f.runtimeFile)); assert.equal(a.runtimeVersion, '0.2.1-rc.3');
  f.success(a.rollback); await f.restored();
});
test('installation directory on another drive is found before default locations', { skip: process.platform !== 'win32' }, async t => {
  const f = await fixture(t, { layout: 'custom', withLock: false });
  const official = join(f.root, 'local/Programs/DeepSeek Harness/resources/runtime/primary-runtime/runtime.json');
  await mkdir(dirname(official), { recursive: true }); await writeFile(official, JSON.stringify({ desktopVersion: '0.2.1-rc.2' }));
  const a = JSON.parse(f.success(undefined, { DSH_INSTALL_DIR: f.installDir }));
  assert.equal(resolve(a.runtimePath), resolve(f.runtimeFile)); assert.equal(a.runtimeVersion, '0.2.1-rc.3');
  f.success(a.rollback); await f.restored();
});
test('missing runtime lists searched locations and the DSH_INSTALL_DIR hint', async t => {
  const f = await fixture(t, { layout: 'custom' }); const r = f.run();
  assert.notEqual(r.status, 0); assert.match(r.stderr, /未找到 DSH runtime\.json/); assert.match(r.stderr, /DSH_INSTALL_DIR/);
  assert.ok(r.stderr.includes(join(f.home, 'dsh-runtimes')), r.stderr); await f.restored();
});
const desktop = { name: 'DSH Desktop', version: '1.0.6', location: 'X:\\DSH Desktop', official: false };
// 模拟注册表模式：移除夹具默认的显式安装目录，让注入的注册表主机参与候选。
const registryMode = { DSH_INSTALL_DIR: undefined };

test('community DSH Desktop with a valid runtime installs after a warning and records its target', async t => {
  const f = await fixture(t, { layout: 'custom' });
  const hosts = JSON.stringify([{ ...desktop, location: f.installDir }]);
  const r = f.run(undefined, { ...registryMode, DSH_CODEX_STYLE_TEST_HOSTS: hosts });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /检测到的不是 DeepSeek 官方版/);
  assert.match(r.stdout, /社区版 DSH Desktop 1\.0\.6/);
  assert.match(r.stdout, /效果可能一般/);
  const a = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  assert.equal(resolve(a.runtimePath), resolve(f.runtimeFile));
  assert.equal(await realpath(join(f.profile, 'node_modules', manifest.name)), await realpath(a.target));
  const marker = await f.environment();
  assert.equal(marker.schemaVersion, 1);
  assert.equal(marker.target.official, false);
  assert.equal(resolve(marker.target.installRoot), resolve(f.installDir));
  assert.equal(resolve(marker.target.runtimePath), resolve(f.runtimeFile));
  assert.deepEqual(marker.communityHosts.map(host => resolve(host.installRoot)), [resolve(f.installDir)]);
  f.success(a.rollback); await f.restored();
});

test('community DSH Desktop without a readable runtime is refused, never guessed from the registry version', async t => {
  const f = await fixture(t, { layout: 'custom', writeRuntime: false });
  const hosts = JSON.stringify([{ ...desktop, location: f.installDir }]);
  const r = f.run(undefined, { ...registryMode, DSH_CODEX_STYLE_TEST_HOSTS: hosts });
  assert.notEqual(r.status, 0); assert.match(r.stderr, /未找到 DSH runtime\.json/); assert.doesNotMatch(r.stderr, /版本不匹配/);
  assert.doesNotMatch(r.stderr, /at file:/); await f.restored();
  await assert.rejects(lstat(f.markerPath), { code: 'ENOENT' });
});

test('newer community runtime is allowed with the existing community notice', async t => {
  const f = await fixture(t, { layout: 'custom', version: '0.3.0-rc.1' });
  const hosts = JSON.stringify([{ ...desktop, location: f.installDir }]);
  const r = f.run(undefined, { ...registryMode, DSH_CODEX_STYLE_TEST_HOSTS: hosts });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /不是 DeepSeek 官方版/);
  const installed = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  f.success(installed.rollback); await f.restored();
});

test('official installation leaves no community warning and marks the official target', async t => {
  const f = await fixture(t);
  const r = f.run();
  assert.equal(r.status, 0, r.stderr); assert.doesNotMatch(r.stdout, /不是 DeepSeek 官方版/);
  const marker = await f.environment();
  assert.equal(marker.target.official, true);
  assert.equal(resolve(marker.target.runtimePath), resolve(f.runtimeFile));
  assert.deepEqual(marker.communityHosts, []);
  const a = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  f.success(a.rollback); await f.restored();
});

test('official Harness alongside DSH Desktop requires confirmation and records the official target', async t => {
  const f = await fixture(t, { withLock: false }); const hosts = JSON.stringify([desktop]);
  const r = f.run(undefined, { DSH_CODEX_STYLE_TEST_HOSTS: hosts });
  assert.notEqual(r.status, 0); assert.match(r.stderr, /还装有 DSH Desktop 1\.0\.6/); await f.restored();
  const confirmed = f.run(undefined, { DSH_CODEX_STYLE_TEST_HOSTS: hosts, DSH_CODEX_STYLE_ALLOW_THIRD_PARTY: '1' });
  assert.equal(confirmed.status, 0, confirmed.stderr);
  assert.doesNotMatch(confirmed.stdout, /不是 DeepSeek 官方版/);
  const a = JSON.parse(confirmed.stdout.slice(confirmed.stdout.indexOf('{')));
  const marker = await f.environment();
  assert.equal(marker.target.official, true);
  assert.notEqual(resolve(marker.target.installRoot), resolve(desktop.location));
  assert.ok(marker.communityHosts.some(host => resolve(host.installRoot) === resolve(desktop.location)));
  f.success(a.rollback); await f.restored();
});
test('explicit runtime file supports a custom installation without blaming a nearby community host', async t => {
  const f = await fixture(t, { layout: 'official', withLock: false });
  const extra = { DSH_RUNTIME_FILE: f.runtimeFile, DSH_CODEX_STYLE_TEST_HOSTS: JSON.stringify([desktop]), DSH_CODEX_STYLE_ALLOW_THIRD_PARTY: '1' };
  const r = f.run(undefined, extra);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /不是 DeepSeek 官方版/);
  const a = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  assert.equal(resolve(a.runtimePath), resolve(f.runtimeFile));
  const marker = await f.environment();
  assert.equal(marker.target.official, null);
  assert.equal(resolve(marker.target.installRoot), resolve(dirname(dirname(dirname(dirname(f.runtimeFile))))));
  assert.ok(marker.communityHosts.some(host => host.name === 'DSH Desktop'));
  f.success(a.rollback); await f.restored();
});

test('explicit DSH_INSTALL_DIR stays official even when a community host is present', async t => {
  const f = await fixture(t, { layout: 'custom' });
  const extra = { DSH_INSTALL_DIR: f.installDir, DSH_CODEX_STYLE_TEST_HOSTS: JSON.stringify([desktop]), DSH_CODEX_STYLE_ALLOW_THIRD_PARTY: '1' };
  const r = f.run(undefined, extra);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /不是 DeepSeek 官方版/);
  const marker = await f.environment();
  assert.equal(marker.target.official, true);
  assert.equal(resolve(marker.target.installRoot), resolve(f.installDir));
  const a = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  f.success(a.rollback); await f.restored();
});
// 不再因低于旧下界或高于旧上界而拒绝安装。
for (const version of ['0.2.1-rc.1', '0.3.0-rc.1', '0.3.0', '2.0.19-next']) test(`unbounded runtime ${version} installs and rolls back`, async t => {
  const f = await fixture(t, { version });
  const installed = JSON.parse(f.success());
  assert.equal(installed.runtimeVersion, version);
  f.success(installed.rollback); await f.restored();
});

test('invalid explicit runtime does not silently use another installation', async t => {
  const f = await fixture(t); const r = f.run(undefined, { DSH_RUNTIME_FILE: join(f.root, 'missing.json') }); assert.notEqual(r.status, 0); assert.match(r.stderr, /未找到 DSH/); await f.restored();
});
test('rollback preserves subsequent user edits', async t => {
  const f = await fixture(t, { withLock: false }); const a = JSON.parse(f.success());
  const file = join(f.profile, 'cordis.patch.yml');
  const edited = await readFile(file, 'utf8') + '- id: codex-style-session-summary\n  disabled: true\n';
  await writeFile(file, edited);
  assert.notEqual(f.run(a.rollback).status, 0);
  assert.equal(await readFile(file, 'utf8'), edited);
});

for (const disabled of [true, false]) test(`upgrade preserves optional switches and inert legacy overrides; disabled=${disabled}`, async t => {
  const f = await fixture(t);
  const patch = join(f.profile, 'cordis.patch.yml');
  const saved = `- id: codex-style-work-guidelines\n  disabled: ${!disabled}\n- id: codex-style-body\n  disabled: ${disabled}\n- id: codex-style-header\n  disabled: ${!disabled}\n- id: codex-style-navigation\n  disabled: ${!disabled}\n- id: codex-style-image-annotations\n  disabled: ${disabled}\n- id: codex-style-session-summary\n  disabled: ${disabled}\n`;
  await writeFile(patch, saved);
  const a = JSON.parse(f.success());
  for (const file of ['lib/behavior.js', 'prompts/work-guidelines.md', 'locale/behavior/en.json', 'locale/behavior/zh.json', 'lib/body.js', 'locale/body/en.json', 'locale/body/zh.json', 'lib/header.js', 'locale/header/en.json', 'locale/header/zh.json', 'lib/navigation.js', 'locale/navigation/en.json', 'locale/navigation/zh.json', 'lib/skills-host.js', 'lib/image-annotations.js', 'lib/image-annotations-host.js', 'locale/image-annotations/en.json', 'locale/image-annotations/zh.json', ...summaryFiles]) {
    assert.deepEqual(await readFile(join(a.target, file)), await readFile(join(source, file)));
  }
  assert.ok((await readFile(patch, 'utf8')).startsWith(saved));
  const b = JSON.parse(f.success());
  for (const file of summaryFiles) assert.deepEqual(await readFile(join(b.target, file)), await readFile(join(source, file)));
  assert.equal(parseYaml(await readFile(patch, 'utf8')).find(row => row.id === 'codex-style-session-summary')?.disabled, disabled);
  assert.equal(await readFile(patch, 'utf8'), await readFile(join(b.backup, 'cordis.patch.yml'), 'utf8'));
  f.success(b.rollback); f.success(a.rollback);
  assert.equal(await readFile(patch, 'utf8'), saved);
});

test('anthony package identity agrees across manifest, lock, skin and components', async () => {
  assert.equal(manifest.name, anthonyPackage);
  assert.equal(manifest.author, 'anthony');
  const [lockfile, skin] = await Promise.all(['package-lock.json', 'skin.json'].map(async file =>
    JSON.parse(await readFile(join(source, file), 'utf8'))));
  assert.equal(lockfile.name, anthonyPackage);
  assert.equal(lockfile.packages[''].name, anthonyPackage);
  assert.equal(lockfile.packages[''].version, manifest.version);
  assert.equal(skin.package, anthonyPackage);
  const [{ insert }] = parseYaml(await readFile(join(source, 'cordis.patch.yml'), 'utf8'));
  const names = new Map(insert.map(({ id, name }) => [id, name]));
  assert.equal(names.get('ui-skin-codex-style'), anthonyPackage);
  assert.equal(names.get('codex-style-work-guidelines'), anthonyPackage + '/behavior');
  for (const suffix of ['navigation', 'image-annotations', 'session-summary']) {
    assert.equal(names.get('codex-style-' + suffix), anthonyPackage + '/' + suffix);
  }
});

for (const withLock of [true, false]) test(`managed legacy scope upgrades to anthony and rolls back; lock=${withLock}`, async t => {
  const eol = withLock ? '\r\n' : '\n';
  const profilePatch = identity => [
    '# retain profile formatting',
    '- id: ui-skin-codex-style # the installed skin',
    `  name: "${identity}" # main row`,
    '  disabled: false',
    '- id: codex-style-session-summary',
    '# retain comments between id and name',
    `  name: '${identity}/session-summary' # keep the preferred state`,
    '  disabled: true',
    '- id: codex-style-work-guidelines',
    `  name: "${identity}/behavior"`,
    '  disabled: false',
    '- id: codex-style-navigation',
    `  name: '${identity}/navigation'`,
    '  disabled: true',
    '- id: codex-style-image-annotations',
    '  disabled: true',
    '- id: codex-style-body',
    `  name: "${identity}/body"`,
    '  disabled: true',
    '- id: unrelated-override',
    `  name: '${legacyScopedPackage}/behavior'`,
    '  disabled: true',
    ''
  ].join(eol);
  const f = await fixture(t, { withLock, patchText: profilePatch(legacyScopedPackage) });
  const configPath = join(f.profile, 'package.json');
  const patchPath = join(f.profile, 'cordis.patch.yml');
  const lockPath = join(f.profile, 'pnpm-lock.yaml');
  const oldTarget = join(f.home, 'dsh-codex-style', 'managed-previous');
  const oldLink = join(f.profile, 'node_modules', legacyScopedPackage);
  const newLink = join(f.profile, 'node_modules', anthonyPackage);
  const oldSpecifier = 'link:../../dsh-codex-style/managed-previous';
  const config = JSON.parse(await readFile(configPath, 'utf8'));
  config.dependencies[legacyScopedPackage] = oldSpecifier;
  config.dsh.profile.bundles.push(legacyScopedPackage);
  await writeFile(configPath, JSON.stringify(config, null, 2) + '\n');
  await mkdir(oldTarget, { recursive: true });
  await writeFile(join(oldTarget, 'package.json'), JSON.stringify({ name: legacyScopedPackage, version: '0.5.5' }));
  await mkdir(dirname(oldLink), { recursive: true });
  await symlink(oldTarget, oldLink, process.platform === 'win32' ? 'junction' : 'dir');
  if (withLock) {
    await writeFile(lockPath, lock.replaceAll('\n', eol) + [
      `      '${legacyScopedPackage}':`,
      `        specifier: ${oldSpecifier}`,
      `        version: ${oldSpecifier}`,
      ''
    ].join(eol));
  }
  const profilePaths = [configPath, patchPath, ...(withLock ? [lockPath] : [])];
  const before = await Promise.all(profilePaths.map(path => readFile(path)));

  const installed = JSON.parse(f.success());
  assert.equal(installed.name, anthonyPackage);
  assert.equal(await realpath(newLink), await realpath(installed.target));
  await assert.rejects(lstat(oldLink), { code: 'ENOENT' });
  const updated = JSON.parse(await readFile(configPath, 'utf8'));
  assert.deepEqual(updated.dsh.profile.bundles, ['@deepseek-ai/dsh-base', anthonyPackage]);
  assert.equal(updated.dependencies.fixture, '1.0.0');
  assert.equal(updated.dependencies[legacyScopedPackage], undefined);
  assert.match(updated.dependencies[anthonyPackage], /^link:/);
  assert.equal(await readFile(patchPath, 'utf8'), profilePatch(anthonyPackage));
  if (withLock) {
    const dependencies = parseYaml(await readFile(lockPath, 'utf8')).importers['.'].dependencies;
    assert.equal(dependencies[legacyScopedPackage], undefined);
    assert.deepEqual(dependencies[anthonyPackage], {
      specifier: updated.dependencies[anthonyPackage], version: updated.dependencies[anthonyPackage]
    });
    assert.deepEqual(dependencies.fixture, { specifier: '1.0.0', version: '1.0.0' });
  } else await assert.rejects(lstat(lockPath), { code: 'ENOENT' });

  f.success(installed.rollback);
  assert.equal(await realpath(oldLink), await realpath(oldTarget));
  await assert.rejects(lstat(newLink), { code: 'ENOENT' });
  assert.deepEqual(await Promise.all(profilePaths.map(path => readFile(path))), before);
  if (!withLock) await assert.rejects(lstat(lockPath), { code: 'ENOENT' });
});

test('legacy registry scope is refused without changing the profile', async t => {
  const f = await fixture(t);
  const paths = ['package.json', 'cordis.patch.yml', 'pnpm-lock.yaml'].map(file => join(f.profile, file));
  const config = JSON.parse(await readFile(paths[0], 'utf8'));
  config.dependencies[legacyScopedPackage] = '0.5.5';
  config.dsh.profile.bundles.push(legacyScopedPackage);
  await writeFile(paths[0], JSON.stringify(config, null, 2) + '\n');
  const before = await Promise.all(paths.map(path => readFile(path)));

  const result = f.run();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /同名安装不是本插件的本地链接/);
  assert.deepEqual(await Promise.all(paths.map(path => readFile(path))), before);
  for (const path of [join(f.profile, 'node_modules'), join(f.home, 'dsh-codex-style'), join(f.home, 'codex-style-backups')]) {
    await assert.rejects(lstat(path), { code: 'ENOENT' }, path);
  }
});

for (const missing of notificationFiles) {
  test('notifications install rejects missing ' + missing + ' before writing anything', async t => {
    const f = await fixture(t);
    const copied = join(f.root, 'package-copy');
    await mkdir(copied);
    const missingSource = join(source, missing);
    for (const file of ['package.json', ...manifest.files]) {
      await cp(join(source, file), join(copied, file), {
        recursive: true,
        filter: candidate => candidate !== missingSource
      });
    }
    const r = f.run(join(copied, 'scripts/install.mjs'));
    assert.notEqual(r.status, 0, 'missing notification artifacts must prevent installation');
    assert.ok(r.stderr.includes(join(copied, missing)), r.stderr);
    await f.restored();
    for (const path of [join(f.profile, 'node_modules'), join(f.home, 'dsh-codex-style'), join(f.home, 'codex-style-backups')]) {
      await assert.rejects(lstat(path), { code: 'ENOENT' }, path);
    }
  });
}

test('notifications install copies both artifacts and keeps the deployed Toast path relative', async t => {
  const f = await fixture(t);
  const installed = JSON.parse(f.success());
  for (const file of notificationFiles) {
    assert.deepEqual(await readFile(join(installed.target, file)), await readFile(join(source, file)));
  }
  const hostPath = join(installed.target, notificationFiles[0]);
  const host = await readFile(hostPath, 'utf8');
  const script = host.match(/new URL\(['"](\.\/[^'"]+)['"],\s*import\.meta\.url\)/)?.[1];
  assert.equal(script, './notifications/toast.ps1');
  assert.equal(fileURLToPath(new URL(script, pathToFileURL(hostPath))), join(installed.target, notificationFiles[1]));
  f.success(installed.rollback);
  await f.restored();
});

test('npm pack includes both notification artifacts and no source or test copies', () => {
  const args = ['pack', '--dry-run', '--ignore-scripts', '--json'];
  const npm = process.env.npm_execpath;
  const cli = npm && basename(npm) === 'npm-cli.js' ? npm
    : process.platform === 'win32' ? join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js') : null;
  const r = cli
    ? spawnSync(process.execPath, [cli, ...args], { cwd: source, encoding: 'utf8', timeout: 30000 })
    : spawnSync('npm', args, { cwd: source, encoding: 'utf8', timeout: 30000 });
  assert.ifError(r.error);
  assert.equal(r.status, 0, r.stderr);
  const [packed] = JSON.parse(r.stdout);
  assert.equal(packed.name, anthonyPackage);
  assert.equal(packed.filename, 'anthony-dsh-codex-style-' + manifest.version + '.tgz');
  const files = new Set(packed.files.map(row => row.path.split(sep).join('/')));
  for (const file of notificationFiles) assert.ok(files.has(file), file);
  for (const file of ['src/notifications-host.mjs', 'src/notifications/toast.ps1', 'scripts/test-notifications-host.mjs']) {
    assert.equal(files.has(file), false, file);
  }
});

test('bundle exposes no header/body switches, keeps compatibility entries and optional defaults', async () => {
  const [{ insert }] = parseYaml(await readFile(join(source, 'cordis.patch.yml'), 'utf8'));
  const defaults = new Map(insert.map(row => [row.id, row]));
  assert.notEqual(defaults.get('ui-skin-codex-style').disabled, true);
  assert.equal(defaults.has('codex-style-body'), false);
  assert.equal(defaults.has('codex-style-header'), false);
  assert.equal(defaults.get('codex-style-navigation').disabled, false);
  assert.equal(defaults.get('codex-style-image-annotations').disabled, false);
  assert.equal(defaults.get('codex-style-work-guidelines').disabled, true);
  assert.equal(manifest.exports['./body'], './lib/body.js');
  assert.equal(manifest.exports['./header'], './lib/header.js');
  assert.equal(manifest.exports['./header/locale/*.json'], './locale/header/*.json');
  assert.equal(defaults.get('codex-style-navigation').name, manifest.name + '/navigation');
  assert.equal(manifest.exports['./navigation'], './lib/navigation.js');
  assert.equal(manifest.exports['./navigation/locale/*.json'], './locale/navigation/*.json');
  assert.equal(defaults.get('codex-style-image-annotations').name, manifest.name + '/image-annotations');
  assert.equal(manifest.exports['./image-annotations'], './lib/image-annotations.js');
  assert.equal(manifest.exports['./image-annotations/locale/*.json'], './locale/image-annotations/*.json');
  assert.equal(defaults.get('codex-style-session-summary').disabled, false);
  assert.equal(defaults.get('codex-style-session-summary').name, manifest.name + '/session-summary');
  assert.equal(manifest.exports['./session-summary'], './lib/session-summary.js');
  assert.equal(manifest.exports['./session-summary/locale/*.json'], './locale/session-summary/*.json');
});

/* ------------------- engines.dsh 范围门禁（与宿主语义对齐） ------------------- */

// 只复制安装脚本与 package.json 的门禁夹具：安装器按自身 package.json 的 engines.dsh 判定，
// 这样不必改动正式包就能覆盖各种声明写法。门禁通过后安装器会继续读 profile 并复制插件文件，
// 停在缺失的 lib/client.js 上；据此区分“被版本门禁拒绝”和“通过门禁后继续安装”。
async function gateFixture(t, { engines, version }) {
  const root = await mkdtemp(join(tmpdir(), 'dsh-codex-install-gate-'));
  t.after(async () => { assert.ok(root.startsWith(join(tmpdir(), 'dsh-codex-install-gate-'))); await rm(root, { recursive: true, force: true }); });
  await mkdir(join(root, 'scripts'), { recursive: true });
  await writeFile(join(root, 'scripts/install.mjs'), await readFile(installer));
  await writeFile(join(root, 'package.json'), JSON.stringify({ name: manifest.name, version: manifest.version, engines: { dsh: engines ?? manifest.engines.dsh } }, null, 2));
  await mkdir(join(root, 'home/profiles/desktop'), { recursive: true });
  await writeFile(join(root, 'home/profiles/desktop/package.json'), JSON.stringify({ name: 'fixture', private: true, dsh: { profile: { bundles: [] } } }, null, 2));
  await writeFile(join(root, 'home/profiles/desktop/cordis.patch.yml'), '[]\n');
  const runtimeFile = join(root, 'runtime.json');
  await writeFile(runtimeFile, JSON.stringify({ desktopVersion: version }));
  const env = { ...process.env, DSH_HOME: join(root, 'home'), DSH_RUNTIME_FILE: runtimeFile, DSH_INSTALL_DIR: join(root, 'no-registered-install'), DSH_CODEX_STYLE_TEST_HOSTS: '', DSH_CODEX_STYLE_ALLOW_THIRD_PARTY: '', LOCALAPPDATA: join(root, 'local'), ProgramFiles: join(root, 'programs') };
  const result = spawnSync(process.execPath, [join(root, 'scripts/install.mjs')], { env, encoding: 'utf8' });
  return {
    status: result.status,
    stderr: result.stderr,
    // 版本门禁拒绝时的固定文案：「版本不匹配：检测到 …」。
    refused: result.status !== 0 && /版本不匹配：检测到/.test(result.stderr),
    // 通过门禁：安装器继续执行，停在缺失的 lib/client.js。
    passedGate: result.status !== 0 && /lib[\\/]client\.js/.test(result.stderr)
  };
}

test('shipped manifest declares unbounded DSH support and a release version', () => {
  assert.match(manifest.version, /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/);
  assert.equal(manifest.engines.dsh, '*');
});

// 当前推荐版与跨旧上下界版本均放行，包括预发布。
const compatibilityWindow = [
  ['0.2.1-rc.2', false], ['0.2.1-rc.5', false], ['0.2.2-rc.1', false], ['0.2.3', false],
  ['0.2.1-rc.6', false], ['0.2.1', false], ['0.2.2-rc.2', false], ['0.2.2', false],
  ['0.2.2-rc.3', false], ['0.3.0-rc.1', false], ['0.3.0', false], ['0.2.1-rc.1', false], ['2.0.19-next', false]
];
test('installer wildcard accepts recommended, older and future DSH versions', async t => {
  const wrong = [];
  for (const [version, refused] of compatibilityWindow) {
    const gate = await gateFixture(t, { version });
    assert.ok(gate.refused || gate.passedGate, `unexpected gate outcome for ${version}: ${gate.stderr}`);
    if (gate.refused !== refused) wrong.push(`${version}: expected refused=${refused}, got refused=${gate.refused}`);
  }
  assert.deepEqual(wrong, []);
});

test('installer gate still enforces the legacy exact version list', async t => {
  const engines = '0.2.1-rc.2 || 0.2.1-rc.5';
  assert.equal((await gateFixture(t, { engines, version: '0.2.1-rc.2' })).refused, false);
  assert.equal((await gateFixture(t, { engines, version: '0.2.1-rc.5' })).refused, false);
  assert.equal((await gateFixture(t, { engines, version: '0.2.3' })).refused, true);
});

test('installer gate fails loudly on engines.dsh syntax it does not implement', async t => {
  for (const engines of ['^0.2.0', '~0.2.1', '<=0.2.3', '>0.2.1', '>=0.2.1-rc.2 || ^0.2.2']) {
    const gate = await gateFixture(t, { engines, version: '0.2.3' });
    assert.equal(gate.refused, false, engines);
    assert.equal(gate.passedGate, false, engines);
    assert.match(gate.stderr, /无法解析 engines\.dsh/, engines);
  }
});

/* ------------------- 与真实宿主 semver 的判定一致性 ------------------- */

// 只读 ASAR 读取器与 scripts/test-image-annotations-host.mjs 的 openAsarReader 相同。
function openAsarReader(asarPath) {
  const fd = openSync(asarPath, 'r');
  const sizeBuffer = Buffer.alloc(16);
  readSync(fd, sizeBuffer, 0, 16, 0);
  closeSync(fd);
  const headerSize = sizeBuffer.readUInt32LE(4);
  const jsonLength = sizeBuffer.readUInt32LE(12);
  const readFd = openSync(asarPath, 'r');
  const headerBuffer = Buffer.alloc(jsonLength);
  readSync(readFd, headerBuffer, 0, jsonLength, 16);
  closeSync(readFd);
  const header = JSON.parse(headerBuffer.toString('utf8').replace(/\0+$/u, ''));
  const baseOffset = 8 + headerSize;
  const entries = [];
  const walk = (node, prefix) => {
    for (const [name, entry] of Object.entries(node.files ?? {})) {
      const path = prefix === '' ? name : `${prefix}/${name}`;
      if (entry.files !== undefined) walk(entry, path);
      else if (entry.unpacked !== true) entries.push({ path, size: entry.size, offset: entry.offset });
    }
  };
  walk(header, '');
  const byPath = new Map(entries.map(entry => [entry.path, entry]));
  return {
    list: prefix => entries.filter(entry => entry.path.startsWith(prefix)).map(entry => entry.path),
    read(member) {
      const entry = byPath.get(member);
      if (entry === undefined) throw new Error(`ASAR member not found: ${member}`);
      const data = Buffer.alloc(entry.size);
      const handle = openSync(asarPath, 'r');
      readSync(handle, data, 0, entry.size, baseOffset + Number(entry.offset));
      closeSync(handle);
      return data;
    }
  };
}

// 判定基准直接取宿主自带的 semver（dsh-app-boot 的 satisfies() 就是 semver.satisfies(..., { includePrerelease: true })），
// 不复用也不重写比较逻辑；ASAR 不存在时该组用例 skip 并写明原因。
const ASAR_PATH = process.env.DSH_ASAR || '';
let hostSemverRoot;
let hostSemverPromise;
function loadHostSemver() {
  hostSemverPromise ??= (async () => {
    hostSemverRoot = await mkdtemp(join(tmpdir(), 'dsh-codex-host-semver-'));
    const prefix = 'dsh/node_modules/semver/';
    const asar = openAsarReader(ASAR_PATH);
    const hostManifest = JSON.parse(asar.read(prefix + 'package.json').toString('utf8'));
    for (const member of asar.list(prefix)) {
      const target = join(hostSemverRoot, 'node_modules', 'semver', member.slice(prefix.length));
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, asar.read(member));
    }
    await writeFile(join(hostSemverRoot, 'package.json'), JSON.stringify({ name: 'dsh-codex-host-semver-fixture', private: true, type: 'module' }, null, 2));
    const imported = await import(pathToFileURL(join(hostSemverRoot, 'node_modules', 'semver', hostManifest.main ?? 'index.js')).href);
    const semver = imported.default ?? imported;
    if (typeof semver.satisfies !== 'function') throw new Error('宿主 semver 未导出 satisfies');
    return semver;
  })();
  return hostSemverPromise;
}
after(async () => { if (hostSemverRoot) await rm(hostSemverRoot, { recursive: true, force: true }); });

const hostCoverage = ['0.2.0', '0.2.1-rc.1', '0.2.1-rc.2', '0.2.1-rc.5', '0.2.1', '0.2.2-rc.1', '0.2.2-rc.2', '0.2.2-rc.3', '0.2.2', '0.2.3', '0.2.3-rc.1', '0.2.9', '0.3.0-rc.0', '0.3.0-rc.1', '0.3.0', '0.3.1', '2.0.19-next'];
test('installer version gate matches the real host semver', { skip: !ASAR_PATH || !existsSync(ASAR_PATH) ? 'set DSH_ASAR to a DSH app.asar to compare against the host semver' : false }, async t => {
  const semver = await loadHostSemver();
  const mismatches = [];
  for (const version of hostCoverage) {
    const expected = semver.satisfies(version, manifest.engines.dsh, { includePrerelease: true });
    const gate = await gateFixture(t, { version });
    assert.ok(gate.refused || gate.passedGate, `unexpected gate outcome for ${version}: ${gate.stderr}`);
    if (gate.refused === expected) mismatches.push(`${version}: installer refused=${gate.refused}, host semver satisfies=${expected}`);
  }
  assert.deepEqual(mismatches, []);
});
