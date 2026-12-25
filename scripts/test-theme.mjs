import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';
import { Context } from '@deepseek-ai/cordis';
import { captureCssAnimationContract } from './test-animation-parity.mjs';

// 加载实际发行 bundle，并只向测试暴露主题入口；不复制产品实现。
async function fixture(t, { preference = 'dark', scheme = preference, previousMarker = null, hostVersion, hostModules, previousHostMarker, sourceTheme = false } = {}) {
  let plugin;
  const attributes = new Map(previousMarker === null ? [] : [['data-dsc-color-scheme', previousMarker]]);
  if (previousHostMarker !== undefined) attributes.set('data-dsc-host-windows', previousHostMarker);
  const attributeWrites = [];
  const document = {
    body: {
      getAttribute: key => attributes.get(key) ?? null,
      setAttribute: (key, value) => { attributes.set(key, String(value)); attributeWrites.push([key, String(value)]); },
      removeAttribute: key => { attributes.delete(key); attributeWrites.push([key, null]); }
    }
  };
  const store = initial => {
    let value = initial;
    return { getSnapshot: () => value, set: next => { value = next; }, subscribe: () => () => {} };
  };
  const window = {
    __ModuleLoader__: { load: definition => {
      plugin = definition.factory(name => {
        if (name === 'react') return { Component: class {} };
        if (name === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: store };
        return {};
      });
    } },
    localStorage: { getItem: () => null }
  };
  if (sourceTheme) {
    // Step 6 is verified before the lead builds: execute the actual source effect,
    // including its constants, without changing or substituting the release gate.
    const source = await readFile(new URL('../src/client.js', import.meta.url), 'utf8');
    const constants = ['PLUGIN_ID', 'HOST_WINDOWS_MARKER', 'HOST_WINDOWS_RELEASE'].map(name => {
      const declaration = source.match(new RegExp(`^const ${name} = [^;]+;`, 'm'));
      assert.ok(declaration, 'source declares ' + name);
      return declaration[0];
    });
    const start = source.indexOf('function mountCodexTheme(');
    const end = source.indexOf('\nfunction apply(ctx)', start);
    assert.ok(start >= 0 && end > start, 'source theme lifecycle boundary');
    const scope = { document };
    new Script(constants.join('\n') + '\n' + source.slice(start, end) + '\nthis.mountCodexTheme = mountCodexTheme;')
      .runInNewContext(scope);
    plugin = { fixture: { mountCodexTheme: scope.mountCodexTheme } };
  } else {
    const original = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
    const bundle = original.replace('    return module.exports;', 'module.exports.fixture = { mountCodexTheme }; return module.exports;');
    assert.notEqual(bundle, original, 'bundle test export inserted');
    new Script(bundle, { filename: 'dsh-codex-style/client.js' }).runInNewContext({ window, document, console: { warn() {}, error() {} } });
  }
  assert.equal(typeof plugin.fixture.mountCodexTheme, 'function', 'theme lifecycle is available');

  const ctx = new Context();
  const layers = new Map(), setCalls = [], overrideCalls = [];
  let snapshot = { preference, active: { id: preference === 'system' ? scheme : preference, colorScheme: scheme, tokens: {} }, revision: 0 };
  const compose = () => {
    const tokens = {};
    for (const layer of layers.values()) for (const [key, modes] of Object.entries(layer)) tokens[key] = modes[snapshot.active.colorScheme];
    snapshot = { ...snapshot, active: { ...snapshot.active, tokens }, revision: snapshot.revision + 1 };
    ctx.emit('theme/change', snapshot);
  };
  const update = (nextPreference, nextScheme) => {
    snapshot = { ...snapshot, preference: nextPreference, active: { id: nextPreference === 'system' ? nextScheme : nextPreference, colorScheme: nextScheme } };
    compose();
  };
  const theme = {
    getTheme: () => snapshot,
    setTheme: id => { setCalls.push(id); update(id, id); },
    overrideTokens: (source, tokens) => {
      overrideCalls.push(source);
      layers.set(source, tokens);
      compose();
      return () => { layers.delete(source); compose(); };
    }
  };
  ctx.provide('theme', theme);
  if (hostModules !== undefined) ctx.provide('modules', hostModules);
  else if (hostVersion !== undefined) ctx.provide('modules', { manifest: { release: { version: hostVersion } } });
  const dark = { '--dsw-alias-bg-base': '#111111', '--dsw-alias-label-primary': '#fcfcfc', '--dsw-radius-panel': '25px' };
  const light = { '--dsw-alias-bg-base': '#ffffff', '--dsw-alias-label-primary': '#0d0d0d' };
  t.after(() => ctx.fiber.dispose());
  await ctx.plugin({
    inject: ['theme'],
    apply: scope => plugin.fixture.mountCodexTheme(scope, dark, light)
  }).await();
  return {
    ctx, theme, layers, setCalls, overrideCalls, update, attributeWrites,
    marker: () => attributes.get('data-dsc-color-scheme'),
    hostMarker: () => attributes.get('data-dsc-host-windows'),
    state: () => snapshot,
    stop: () => ctx.fiber.dispose()
  };
}

for (const scheme of ['light', 'dark']) test(`initial ${scheme} follows the host scheme without changing preference`, async t => {
  const f = await fixture(t, { preference: scheme });
  assert.equal(f.marker(), scheme);
  assert.equal(f.state().active.tokens['--dsw-alias-bg-base'], scheme === 'light' ? '#ffffff' : '#111111');
  assert.equal(f.state().active.tokens['--dsw-alias-label-primary'], scheme === 'light' ? '#0d0d0d' : '#fcfcfc');
  assert.equal(f.state().active.tokens['--dsw-radius-panel'], '25px', 'scheme-invariant values retain the dark baseline');
  assert.deepEqual(f.setCalls, []);
});

test('light/dark changes update the marker and token selection without rebuilding the layer', async t => {
  const f = await fixture(t);
  f.update('light', 'light');
  assert.equal(f.marker(), 'light');
  assert.equal(f.state().active.tokens['--dsw-alias-bg-base'], '#ffffff');
  f.update('dark', 'dark');
  assert.equal(f.marker(), 'dark');
  assert.equal(f.state().active.tokens['--dsw-alias-bg-base'], '#111111');
  assert.equal(f.overrideCalls.length, 1);
  assert.deepEqual(f.setCalls, []);
});

test('system uses the host-resolved active color scheme when the OS changes', async t => {
  const f = await fixture(t, { preference: 'system', scheme: 'dark' });
  assert.equal(f.marker(), 'dark');
  f.update('system', 'light');
  assert.equal(f.state().preference, 'system');
  assert.equal(f.marker(), 'light');
  assert.equal(f.state().active.tokens['--dsw-alias-bg-base'], '#ffffff');
  f.update('system', 'dark');
  assert.equal(f.marker(), 'dark');
  assert.deepEqual(f.setCalls, []);
});

test('registered custom themes follow active.colorScheme rather than their id', async t => {
  const f = await fixture(t, { preference: 'custom-evening', scheme: 'light' });
  assert.equal(f.marker(), 'light');
  assert.equal(f.state().preference, 'custom-evening');
  f.update('custom-paper', 'dark');
  assert.equal(f.marker(), 'dark');
  assert.equal(f.state().preference, 'custom-paper');
  assert.deepEqual(f.setCalls, []);
});

test('legacy Codex dark id migrates once and later host choices remain authoritative', async t => {
  const f = await fixture(t, { preference: 'dsh-codex-dark', scheme: 'dark' });
  assert.deepEqual(f.setCalls, ['dark']);
  assert.equal(f.state().preference, 'dark');
  assert.equal(f.marker(), 'dark');
  f.update('light', 'light');
  assert.equal(f.marker(), 'light');
  await f.stop();
  assert.equal(f.state().preference, 'light', 'unload preserves the latest user choice');
  assert.deepEqual(f.setCalls, ['dark'], 'no keep loop or preference restoration');
});

test('unload removes the token layer and listener and retracts only the owned marker', async t => {
  const f = await fixture(t);
  assert.equal(f.layers.size, 1);
  f.update('light', 'light');
  await f.stop();
  assert.equal(f.layers.size, 0);
  assert.equal(f.marker(), undefined);
  assert.equal(f.state().preference, 'light');
  const writes = f.attributeWrites.length;
  f.update('dark', 'dark');
  assert.equal(f.attributeWrites.length, writes, 'theme listener was detached');
  assert.deepEqual(f.setCalls, []);
});

test('unload restores a pre-existing marker without resetting host preference', async t => {
  const f = await fixture(t, { previousMarker: 'previous-owner' });
  assert.equal(f.marker(), 'dark');
  f.update('system', 'light');
  await f.stop();
  assert.equal(f.marker(), 'previous-owner');
  assert.equal(f.state().preference, 'system');
  assert.deepEqual(f.setCalls, []);
});

for (const previousHostMarker of [undefined, 'previous-owner']) {
  test('host window signatures: verified rc.2 owns and restores ' + (previousHostMarker ?? 'no marker'), async t => {
    const known = await fixture(t, { sourceTheme: true, hostVersion: '0.3.0-rc.2', previousHostMarker });
    assert.equal(known.hostMarker(), '0.3.0-rc.2', 'only the statically verified release opts in');
    known.update('light', 'light');
    assert.equal(known.hostMarker(), '0.3.0-rc.2');
    await known.stop();
    assert.equal(known.hostMarker(), previousHostMarker);
  });
}

for (const hostVersion of ['0.2.2-rc.5', '0.3.0-rc.1', '0.3.0']) {
  for (const previousHostMarker of [undefined, '0.3.0-rc.2']) {
    test(`host window signatures: unverified ${hostVersion} rejects and restores ${previousHostMarker ?? 'no marker'}`, async t => {
      const unknown = await fixture(t, { sourceTheme: true, hostVersion, previousHostMarker });
      assert.equal(unknown.hostMarker(), undefined, 'pre-existing supported marker must not opt in an unknown release');
       assert.ok(!unknown.attributeWrites.some(([key, value]) => key === 'data-dsc-host-windows' && value === '0.3.0-rc.2'));
      unknown.update('light', 'light');
      assert.equal(unknown.hostMarker(), undefined);
      await unknown.stop();
      assert.equal(unknown.hostMarker(), previousHostMarker, 'unload restores pre-existing state');
    });
  }
}

for (const [label, hostModules] of [['modules', undefined], ['manifest', {}], ['release', { manifest: {} }], ['version', { manifest: { release: {} } }]]) {
  for (const previousHostMarker of [undefined, '0.3.0-rc.2']) {
    test(`host window signatures: missing ${label} rejects and restores ${previousHostMarker ?? 'no marker'}`, async t => {
      const missing = await fixture(t, { sourceTheme: true, hostModules, previousHostMarker });
      assert.equal(missing.hostMarker(), undefined);
      await missing.stop();
      assert.equal(missing.hostMarker(), previousHostMarker);
    });
  }
}

test('sidebar brand ships the supplied inline SVG in both color schemes', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const logoMatch = bundle.match(/\bconst\s+BRAND_LOGO_SVG\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(logoMatch, 'BRAND_LOGO_SVG literal must exist');
  const svg = JSON.parse(logoMatch[1]);
  assert.match(svg, /^<svg width="187" height="24" viewBox="0 0 187 24" fill="none"/);
  assert.match(svg, /class="h-6 w-auto" aria-hidden="true"/);
  assert.match(svg, /fill="var\(--harness-logo-foreground, #F9FAFB\)"/);
  assert.match(svg, /fill="var\(--harness-logo-chip-text, #353638\)"/);
  assert.match(svg, /clipPath id="harness-logo-whale"/);
  assert.match(svg, /clipPath id="harness-logo-chip"/);
  assert.equal((svg.match(/<path\b/g) || []).length, 17);
  assert.doesNotMatch(svg, /<script|<image|<foreignObject|\son[a-z]+=/i);
  assert.doesNotMatch(bundle, /\bBRAND_MARK\b|data:image\/png;base64/);
  const cssMatch = bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(cssMatch, 'CSS_TEXT literal must exist');
  const css = JSON.parse(cssMatch[1]);
  assert.match(css, /\.dsc-brand-logo\s*\{[^}]*--harness-logo-foreground:\s*#F9FAFB[^}]*--harness-logo-chip-text:\s*#353638/);
  assert.match(css, /\.dsc-brand-logo\s*>\s*svg\s*\{[^}]*height:\s*24px[^}]*width:\s*auto/);
  assert.match(css, /\[data-dsc-color-scheme="light"\]\s+\.dsc-brand-logo\s*\{[^}]*--harness-logo-foreground:\s*#303030[^}]*--harness-logo-chip-text:\s*#fff/);
  assert.doesNotMatch(css, /\.dsc-brand__mark|\.dsc-brand__wordmark|\.dsc-brand__badge|\.dsc-brand-mark\b/);
});

test('subagent-only switcher, catalog, and read-only composer are themed through stable anchors', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const cssMatch = bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  const headerMatch = bundle.match(/\bconst\s+HEADER_CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(cssMatch && headerMatch, 'generated style literals must exist');
  const css = JSON.parse(cssMatch[1]), header = JSON.parse(headerMatch[1]);
  const start = css.indexOf('/* 子智能体专属控件');
  const end = css.indexOf('/* 原生 Session Panel', start);
  assert.ok(start >= 0 && end > start, 'subagent style section must exist');
  const section = css.slice(start, end);
  assert.doesNotMatch(section, /:has\(|!important|_[A-Za-z0-9]+_(?:row|frame|menu)/);
  assert.match(section, /\[data-subagent-panel\]\s*\{[^}]*background:\s*var\(--cx-popover-fill\)[^}]*box-shadow:\s*var\(--cx-elevation-menu\)/);
  assert.match(section, /\[data-subagent-panel\]\s+\[role="treeitem"\]/);
  assert.match(section, /\[data-dsc-frame\]\[data-dsc-subagent-page\][\s\S]*\[data-conversation-content\]\[data-conversation-variant="main"\][\s\S]*\[data-conversation-scroll\]:not\([^)]*\)[\s\S]*\[data-slot="conversation\.composer"\]\[data-plugin="@deepseek-ai\/dsh-client-ui-subagent"\][\s\S]*\[role="status"\]\s*\{[^}]*background:\s*var\(--cx-dock-surface\)[^}]*box-shadow:\s*none/);
  assert.match(section, />\s*\[role="status"\]\s*>\s*strong\s*\{[^}]*color:\s*var\(--cx-text\)[^}]*font-weight:\s*500/);
  assert.match(header, /\[data-dsc-header-navigation\]\s+\[data-subagent-action\]\s*>\s*button\s*\{[^}]*border-radius:\s*var\(--cx-radius-md\)/);
  assert.match(header, /\[data-dsc-header-title\]\s+\[data-subagent-action\]\s*>\s*button\s*\{[^}]*color:\s*#dfdfdf[^}]*font-weight:\s*600/);
  assert.match(header, /\[data-dsc-color-scheme="light"\]\[data-dsc-codex-header\]\s+\[data-dsc-header-title\]\s+\[data-subagent-action\]\s*>\s*button\s*\{[^}]*color:\s*#303030/);
});

test('composer width axis and active row styles ship in the generated bundle', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const cssMatch = bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(cssMatch, 'CSS_TEXT literal must exist');
  const css = JSON.parse(cssMatch[1]);
  assert.match(css, /\[data-conversation-region="composer"\]\s*\{[^}]*--dsh-composer-card-max-width/);
  assert.match(css, /\[data-conversation-region="composer"\]\s*\{[^}]*--dsh-composer-side-clearance/);
  assert.match(css, /\.dsc-thread\.is-active\s*\{[^}]*border-radius/);
  assert.doesNotMatch(css, /\.dsc-thread\.is-active\s*\{[^}]*inset\s+0\s+0\s+0/);
  assert.doesNotMatch(css, /\.dsc-thread\.is-active\s*\{[^}]*(font-size|transform|scale)/);
  assert.match(css, /\.dsc-thread\.is-active\s+\.dsc-thread-title[^{]*\{[^}]*font-weight:\s*500/);
  assert.match(css, /\.dsc-thread\.is-active\s+\.dsc-thread-title-text[^{]*\{[^}]*font-weight:\s*500/);
  assert.doesNotMatch(css, /\.dsc-thread\.is-active\s+\.dsc-thread-title[^{]*\{[^}]*font-weight:\s*550/);
  assert.doesNotMatch(css, /\.dsc-project\[data-contains-current\][^{]*svg[^{]*\{[^}]*--cx-accent-soft/);
  assert.doesNotMatch(css, /\.dsc-project\[data-contains-current\][^{]*\.dsc-project-main[^{]*\{[^}]*font-weight/);
  assert.match(css, /\.dsc-tree-actions\s*\{[^}]*display:\s*flex/);
  assert.match(css, /\[data-dsc-back-to-bottom-slot\]/);
  assert.match(css, /--dsc-composer-visual-width/);
  assert.match(css, /\[data-session-drop-before\]/);
  assert.match(css, /\.dsc-view-option/);
  assert.match(css, /\.dsc-menu\.dsc-view-menu\s*\{[^}]*box-sizing:\s*border-box[^}]*min-width:\s*0[^}]*padding:\s*4px 6px/);
  assert.match(css, /\.dsc-ui\.dsc-view-menu .dsc-view-option,\s*\.dsc-ui\.dsc-view-menu .dsc-option\s*\{[^}]*display:\s*grid[^}]*grid-template-columns:\s*16px minmax\(0,\s*1fr\) 16px[^}]*gap:\s*8px[^}]*min-height:\s*28px[^}]*padding:\s*0 8px/);
  assert.match(css, /\.dsc-view-menu :is\(\.dsc-view-option-label, \.dsc-option-copy\)\s*\{[^}]*grid-column:\s*2[^}]*white-space:\s*nowrap/);
  assert.match(css, /\.dsc-ui\.dsc-view-menu button:focus-visible\s*\{[^}]*outline-offset:\s*-2px/);
  // Todo has its own transparent trigger; Goal/Queue remain unchanged.
  assert.doesNotMatch(css, /\[data-testid="todo-panel"\]/);
  assert.match(css, /\[data-dsc-todo-trigger\][^{]*\{[^}]*background:\s*transparent/);
  assert.match(css, /\[data-dsc-todo-popover\][^{]*\{[^}]*background:\s*var\(--dsc-todo-popover-fill\)/);
  assert.match(css, /\[data-goal-bar\]\s*>\s*div\s*\{[^}]*height:\s*32px[^}]*border-radius:\s*var\(--cx-dock-radius\)[^}]*background:\s*var\(--cx-dock-surface\)[^}]*box-shadow:\s*inset 0 0 0 0\.5px var\(--cx-dock-stroke\)/);
  assert.match(css, /\[data-goal-bar\] button svg\s*\{[^}]*width:\s*var\(--cx-dock-glyph-size\)[^}]*height:\s*var\(--cx-dock-glyph-size\)/);
  assert.match(css, /\[data-queue-dock\]\s*>\s*div\s*\{[^}]*border-radius:\s*var\(--cx-dock-radius\)[^}]*background:\s*var\(--cx-dock-surface\)/);
  assert.match(css, /\[data-queue-dock\] li button\s*\{[^}]*width:\s*var\(--cx-dock-action-size\)[^}]*height:\s*var\(--cx-dock-action-size\)/);
  assert.match(css, /:is\(\[data-goal-bar\],\s*\[data-queue-dock\]\)[^{]*\{[^}]*--dsw-specific-menu:\s*var\(--cx-dock-surface\)/);
  assert.match(css, /\.dsc-composer-context svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
  assert.match(css, /\.dsc-icon-button > svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
  assert.match(css, /\.dsc-gear-button svg\s*\{[^}]*width:\s*var\(--cx-icon-lg,\s*20px\)[^}]*height:\s*var\(--cx-icon-lg,\s*20px\)/);
  assert.match(css, /\.dsc-sidebar \.dsc-new-chat \.dsc-proto-icon svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
  assert.match(css, /\.dsc-collapsed-new-chat \.dsc-icon-button > svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
});

test('search window styles keep large entry icons local', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const hit = bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*");/);
  assert.ok(hit, 'generated CSS_TEXT literal must exist');
  const css = JSON.parse(hit[1]);
  assert.match(css, /\.dsc-icon-button > svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
  assert.match(css, /\.dsc-sidebar__header-actions \.dsc-search-trigger > svg\s*\{[^}]*width:\s*var\(--cx-icon-lg,\s*20px\)[^}]*height:\s*var\(--cx-icon-lg,\s*20px\)/);
  assert.match(css, /\.dsc-modal\.dsc-search-overlay\s*\{[^}]*z-index:\s*10001/);
  assert.match(css, /\.dsc-modal__panel\.dsc-search-dialog\s*\{[^}]*width:\s*min\(768px,\s*calc\(100vw - 32px\)\)/);
  assert.match(css, /\.dsc-modal__panel\.dsc-search-dialog\s*\{[^}]*max-height:\s*min\(504px,\s*calc\(100dvh - 32px\)\)/);
  assert.match(css, /\.dsc-search-dialog[^}]*backdrop-filter:\s*none/);
  assert.match(css, /\.dsc-search-list\s*\{[^}]*scrollbar-width:\s*none/);
  assert.match(css, /\.dsc-search-row\s*\{[^}]*height:\s*35px/);
  assert.match(css, /\.dsc-search-categories/);
  assert.doesNotMatch(css, /\.dsc-search-results \.dsc-thread/);
});

test('hero workspace presentation ships exact marker-scoped geometry and material', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const css = JSON.parse(bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/)[1]);
  const own = await readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  const base = 'body[data-dsh-codex-style] [data-dsc-hero-workspace-menu]';
  const rules = Array.from(css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g))
    .filter(([, selector]) => /data-dsc-hero-(?:workspace-(?:menu|footer)|project-(?:native-glyph|glyph-seat))/.test(selector));
  assert.ok(rules.length >= 6, 'the bundle contains the dedicated workspace presentation rules');
  for (const [, selector] of rules) {
    assert.ok(selector.trim().startsWith('body[data-dsh-codex-style] [data-dsc-hero-'), selector);
    assert.doesNotMatch(selector, /data-dsc-hero-workspace-row|data-forge|data-slot|^\[role/);
  }
  const declarations = selector => css.split(selector + ' {')[1]?.split('}')[0];
  const menu = declarations(base);
  assert.ok(menu, 'native menu geometry is scoped by its own marker');
  for (const value of ['box-sizing: border-box', 'width: 280px', 'min-width: 0', 'max-width: calc(100vw - 24px)', 'padding: 6px', 'border: 0', 'border-radius: var(--cx-radius-2xl)', 'color: var(--cx-text)', 'box-shadow: var(--cx-elevation-menu)', '--dsw-menu-surface-fill: var(--cx-popover-fill)', '--dsw-menu-backdrop-filter: none']) {
    assert.ok(menu.includes(value), value);
  }
  assert.doesNotMatch(menu, /overflow|height:|--cx-[\w-]+\s*:/, 'native scroll and global tokens are not overridden');
  assert.match(css, /@supports \(corner-shape: superellipse\(1\.5\)\)\s*\{\s*body\[data-dsh-codex-style\] \[data-dsc-hero-workspace-menu\]\s*\{[^}]*border-radius:\s*calc\(var\(--cx-radius-2xl\) \* 1\.25\)[^}]*corner-shape:\s*superellipse\(1\.5\)/);
  const row = declarations(base + ' button[role="menuitem"]');
  assert.match(row, /min-height:\s*28px;[^}]*padding:\s*4px 8px;[^}]*gap:\s*8px;[^}]*border-radius:\s*var\(--cx-radius-md\);[^}]*font:\s*13px\/20px var\(--cx-font-sans\)/);
  assert.doesNotMatch(row, /(?:^|;)\s*height:\s*28px/, 'same-name suffixes may grow naturally');
  assert.match(declarations(base + ' svg'), /flex:\s*none;[^}]*width:\s*16px;[^}]*height:\s*16px/);
  assert.match(declarations(base + ' [data-dsc-hero-project-native-glyph]'), /display:\s*none/);
  assert.match(declarations('body[data-dsh-codex-style] [data-dsc-hero-workspace-footer]'), /flex:\s*none/);
  assert.ok(own.includes(base + ' {'), 'source and generated bundle both contain the rule');
  assert.match(css, /height:\s*40px; min-height:\s*40px; margin:\s*0 auto -2px; padding:\s*0 12px/);
  assert.match(css, /--dsc-hero-strip-fill:\s*#f3f3f3;\s*--dsc-hero-project-ink:\s*#000/);
});

test('ordinary and view menus share the scoped overlay surface in both themes', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const css = JSON.parse(bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/)[1]);
  const tokens = css.match(/body\[data-dsh-codex-style\]\s*\{([^}]*)\}/)[1];
  const light = css.match(/body\[data-dsh-codex-style\]\[data-dsc-color-scheme="light"\]\s*\{([^}]*)\}/)[1];
  const menu = css.match(/\.dsc-menu\s*\{([^}]*)\}/)[1];
  assert.match(tokens, /--cx-radius-2xl:\s*16px;/);
  assert.match(tokens, /--cx-popover-fill:\s*#2d2d2d;/);
  assert.match(tokens, /--cx-overlay-edge:\s*rgb\(255 255 255 \/ 8%\);/);
  assert.match(tokens, /--cx-elevation-menu:\s*0 0 0 \.5px var\(--cx-overlay-edge\), var\(--cx-shadow-xl\);/);
  assert.match(light, /--cx-popover-fill:\s*#fff;/);
  assert.match(light, /--cx-overlay-edge:\s*rgb\(0 0 0 \/ 8%\);/);
  assert.match(menu, /background:\s*var\(--cx-popover-fill\);/);
  assert.match(menu, /border:\s*0;/);
  assert.match(menu, /border-radius:\s*var\(--cx-radius-2xl\);/);
  assert.match(menu, /box-shadow:\s*var\(--cx-elevation-menu\);/);
  assert.match(css, /@supports \(corner-shape: superellipse\(1\.5\)\)\s*\{\s*\.dsc-menu\s*\{[^}]*border-radius:\s*calc\(var\(--cx-radius-2xl\) \* 1\.25\)[^}]*corner-shape:\s*superellipse\(1\.5\)/);
  assert.doesNotMatch(css, /\.dsc-menu\.dsc-view-menu(?:--child)?\s*\{[^}]*(box-shadow|border-radius|border):/);
  assert.doesNotMatch(css, /\[data-dsc-color-scheme="light"\][^{\n]*\.dsc-menu\s*\{[^}]*box-shadow/);
});

test('owned overlays keep independent menu, editor, dialog, tooltip and notice elevations', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const readCss = name => {
    const match = bundle.match(new RegExp(String.raw`\bconst ${name} = ("(?:\\.|[^"\\])*");`));
    assert.ok(match, name);
    return JSON.parse(match[1]);
  };
  const css = readCss('CSS_TEXT');
  const skills = readCss('SKILLS_CSS_TEXT');
  const navigation = readCss('NAVIGATION_CSS_TEXT');
  const annotations = readCss('IMAGE_ANNOTATIONS_CSS_TEXT');
  for (const selector of [/\.dsc-pin-context-menu/, /\[data-dsc-app-footer-host\]/]) {
    const rule = css.match(new RegExp(selector.source + String.raw`\s*\{([^}]*)\}`))[1];
    assert.match(rule, /border:\s*0;/);
    assert.match(rule, /box-shadow:\s*var\(--cx-elevation-menu\);/);
  }
  const pin = css.match(/\.dsc-pin-context-menu\s*\{([^}]*)\}/)[1];
  const pinItem = css.match(/\.dsc-pin-context-menu \[role=menuitem\]\s*\{([^}]*)\}/)[1];
  assert.match(pin, /padding:\s*4px 6px;/);
  assert.match(pinItem, /min-height:\s*28px;\s*padding:\s*0 8px;\s*border-radius:\s*var\(--cx-radius-md\);/);
  assert.doesNotMatch(css, /\.dsc-reasoning-pop\s*\{[^}]*box-shadow:/);
  assert.match(css, /\.dsc-reasoning-pop\s*\{[^}]*padding:\s*8px\s+11px\s*;/);
  const permissionRules = [...css.matchAll(/\.dsc-menu\.dsc-permission-menu\s*\{([^}]*)\}/g)]
    .map(match => match[1]);
  assert.equal(permissionRules.length, 2);
  assert.match(permissionRules[0], /padding:\s*4px;\s*border-radius:\s*var\(--cx-radius-xl\);/);
  assert.match(permissionRules[1], /border-radius:\s*calc\(var\(--cx-radius-xl\) \* 1\.25\);/);
  for (const rule of permissionRules) assert.doesNotMatch(rule, /box-shadow|backdrop-filter/);
  assert.doesNotMatch(css, /\.dsc-account-(?:row|avatar)\b/);
  assert.match(css, /\.dsc-menu\.dsc-app-menu\s*\{[^}]*padding:\s*6px[^}]*background:\s*var\(--cx-popover-fill\)/);
  assert.match(css, /\.dsc-app-menu__identity\s*\{[^}]*height:\s*28px/);
  assert.match(css, /\.dsc-menu\.dsc-app-menu \.dsc-app-menu__row\s*\{[^}]*height:\s*28px/);
  assert.match(css, /\.dsc-app-menu__glyph svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
  assert.match(css, /\.dsc-app-menu__chevron svg\s*\{[^}]*width:\s*12px[^}]*height:\s*12px/);
  assert.match(css, /\.dsc-menu\s*\{[^}]*box-shadow:\s*var\(--cx-elevation-menu\)/);
  assert.match(css, /\.dsc-modal__panel\s*\{[^}]*box-shadow:[^}]*var\(--cx-shadow-2xl\)/);
  assert.match(css, /\.dsc-ui\.dsc-permission-dialog\s*\{[^}]*max-height:[^}]*box-shadow:[^}]*var\(--cx-shadow-2xl\)/);
  assert.match(skills, /\.dsc-skills-dialog\s*\{[^}]*box-shadow:[^}]*var\(--cx-shadow-2xl,/);
  assert.match(css, /\.dsc-row-tooltip\s*\{[^}]*box-shadow:\s*var\(--cx-shadow-md\)/);
  assert.match(navigation, /\.dsc-nav-tooltip\s*\{[^}]*box-shadow:\s*var\(--cx-shadow-md,/);
  assert.match(css, /\.dsc-ui\.dsc-archive-notice\s*\{[^}]*box-shadow:[^}]*var\(--cx-shadow-lg\)/);
  assert.match(annotations, /\.dsc-ia-menu\s*\{[^}]*z-index:\s*9;[^}]*padding:\s*6px;[^}]*box-shadow:\s*var\(--cx-elevation-menu,/);
  assert.match(annotations, /\.dsc-ia-popup\s*\{[^}]*width:\s*294px;[^}]*box-shadow:[^}]*var\(--cx-shadow-xl,/);
  assert.match(annotations, /\.dsc-ia-text-editor\s*\{[^}]*width:\s*240px;[^}]*box-shadow:[^}]*var\(--cx-shadow-xl,/);
});

test('docked sidebar and Windows caption share a shell-only fill', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const cssMatch = bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(cssMatch, 'CSS_TEXT literal must exist');
  const css = JSON.parse(cssMatch[1]);
  assert.match(css, /body\[data-dsh-codex-style\]\[data-dsc-color-scheme="light"\]\s*\{[^}]*--dsc-docked-shell-fill:\s*#f9f8fb/);
  assert.match(css, /\[data-dsh-codex-chrome\] \.dsc-sidebar-shell\[data-mode=docked\] > \.dsc-sidebar\s*\{[^}]*background:\s*var\(--dsc-docked-shell-fill,/);
  assert.match(css, /\[data-windows-titlebar\][^{]*\[data-dsc-frame\]::before[^{]*\{[^}]*background-color:\s*var\(--dsc-docked-shell-fill,/);
  assert.match(css, /span\[style\*="background-color: var\(--dsw-specific-sidebar-fill\)"\][^{]*\{[^}]*--dsw-specific-sidebar-fill:\s*var\(--dsc-docked-shell-fill\)/);
  assert.doesNotMatch(bundle, /'--dsw-specific-sidebar-fill':\s*'#f9f8fb'/, 'the global token still feeds the right-panel trajectory and schedule notice');
});

test('sidebar primary navigation and More popup use Codex layout', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const css = JSON.parse(bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/)[1]);
  assert.doesNotMatch(css, /\.dsc-independent-rail|\.dsc-secondary-nav|\.dsc-more-page/);
  assert.match(css, /\.dsc-sidebar-primary\s*\{[^}]*display:\s*flex/);
  assert.match(css, /\.dsc-sidebar :is\(\.dsc-new-chat, \.dsc-sidebar-row\)\s*\{[^}]*height:\s*32px/);
  assert.match(css, /\.dsc-menu\.dsc-sidebar-secondary-menu\s*\{[^}]*padding:\s*8px/);
  assert.match(css, /\.dsc-sidebar-secondary-menu__item\s*\{[^}]*gap:\s*10px[^}]*height:\s*36px/);
  assert.match(css, /\.dsc-sidebar-secondary-menu__pin\s*\{[^}]*width:\s*28px/);
});

test('composer context preview keeps its own palette and only marked dock readings are hidden', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const css = JSON.parse(bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/)[1]);
  assert.match(css, /body\[data-dsh-codex-style\] \[data-composer-dock\] \[data-dsc-context-retired\]\s*\{[^}]*display:\s*none/);
  assert.doesNotMatch(css, /\[data-composer-stat="(?:activity|usage)"\]\s*\{[^}]*display:\s*none/);
  assert.match(css, /\.dsc-menu\.dsc-composer-context-preview\s*\{[^}]*color:\s*#a6a6a6;[^}]*background:\s*#050505/);
  assert.match(css, /\[role="tooltip"\]:not\(:where\(\.dsc-composer-context-preview\)\)[^{]*\{[^}]*background:\s*#0d0d0d/);
  assert.match(css, /\.dsc-composer-context-breakdown dd\s*\{[^}]*font-variant-numeric:\s*tabular-nums/);
});

test('hero composer context strip and card styles ship in the generated bundle', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const cssMatch = bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(cssMatch, 'CSS_TEXT literal must exist');
  const css = JSON.parse(cssMatch[1]);

  const strip = css.match(/\[data-dsc-hero-workspace-row\]\[data-dsc-hero-has-context\]\s*\{([^}]*)\}/)?.[1];
  assert.ok(strip, 'gray background must live on the hero row');
  assert.match(strip, /background:\s*var\(--dsc-hero-strip-fill,\s*var\(--cx-dock-surface\)\)/);
  assert.match(strip, /width:\s*max\(0px,\s*calc\(min\(calc\(100% - 32px\),\s*var\(--dsh-composer-card-max-width\)\) - 24px\)\)/);
  assert.match(strip, /height:\s*40px[^}]*margin:\s*0 auto -2px[^}]*padding:\s*0 12px/);
  assert.match(strip, /border-radius:\s*var\(--cx-radius-2xl\)\s+var\(--cx-radius-2xl\)\s+0 0/);
  const enhancedStrip = css.match(/@supports \(corner-shape: superellipse\(1\.5\)\)\s*\{[^{}]*\[data-dsc-hero-workspace-row\]\[data-dsc-hero-has-context\]\s*\{([^}]*)\}/)?.[1];
  assert.ok(enhancedStrip, 'the hero strip gets its own enhanced radius rule');
  assert.match(enhancedStrip, /border-radius:\s*calc\(var\(--cx-radius-2xl\)\s*\*\s*1\.25\)\s+calc\(var\(--cx-radius-2xl\)\s*\*\s*1\.25\)\s+0 0/);
  assert.match(enhancedStrip, /corner-shape:\s*superellipse\(1\.5\)/);
  assert.match(css, /\[data-dsc-color-scheme="light"\][^{]*\[data-dsc-hero-workspace-row\][^{]*\{[^}]*--dsc-hero-strip-fill:\s*#f3f3f3/);
  assert.match(css, /\.dsc-hero-more-seat > \.dsc-composer-context-more\s*\{[^}]*flex:\s*none[^}]*width:\s*28px/);
  assert.match(css, /\[data-dsc-hero-workspace-row\] \[data-dsc-hero-more-panel\]\s*\{[^}]*position:\s*fixed[^}]*width:\s*min\(260px,[^}]*box-shadow:/);
  assert.match(css, /\[data-dsc-hero-more-panel\][^{]*input\[type="checkbox"\]\s*\{[^}]*appearance:\s*none[^}]*width:\s*28px/);
  assert.match(css, /\[data-dsc-hero-more-panel\][^{]*input\[type="checkbox"\]:checked\s*\{/);
  assert.match(css, /\[data-dsc-hero-workspace-row\]\[data-dsc-hero-has-context\]\s*\[data-dsc-hero-workspace-trigger\]\s*\{[^}]*display:\s*none/);
  assert.match(css, /\[data-dsc-hero-workspace-row\]\[data-dsc-hero-has-context\]\s*\[data-slot="conversation\.hero\.agentPreset"\]\s*\{[^}]*display:\s*inline-flex/);
  assert.doesNotMatch(css, /\[data-slot="conversation\.hero\.agentPreset"\]\s*\{[^}]*display:\s*none/);
  assert.match(css, /\.dsc-composer-context\s*\{[^}]*background:\s*transparent/);
  assert.match(css, /\.dsc-composer-context\s*\{[^}]*min-height:\s*28px/);
  assert.match(css, /\[data-content-phase="hero"\]\s*\[data-slot="conversation\.composer\.bar"\]\s*\[data-composer-card\]\s*\{[^}]*min-height:\s*96px[^}]*padding:\s*8px 0 0[^}]*gap:\s*6px/);
  assert.match(css, /\[data-content-phase="hero"\]\s*\[data-slot="conversation\.composer\.bar"\]\s*\[data-composer-input\]\s*\{[^}]*min-height:\s*44px[^}]*padding-left:\s*12px/);
  assert.match(css, /\[data-content-phase="hero"\][^{]*\[data-composer-placeholder\]::after\s*\{[^}]*content:\s*"随心输入"[^}]*font-size:\s*14px[^}]*line-height:\s*20px/);
  assert.match(css, /\[data-composer-dock\]:empty\s*\{[^}]*display:\s*none/);
  assert.match(css, /body\[data-dsh-codex-style\] \[data-slot="conversation\.composer\.bar"\] \[data-composer-card\]\s*\{[^}]*background:\s*#2a2a2a[^}]*inset 0 0 1px #fff3/);
  assert.match(css, /body\[data-dsh-codex-style\]\[data-dsc-color-scheme="light"\] \[data-slot="conversation\.composer\.bar"\] \[data-composer-card\]\s*\{[^}]*0 2px 8px #0000000a[^}]*0 4px var\(--dsc-composer-halo,\s*80px\) 8px #00000006/);
});

test('primary controls, hover icons, and header title ship in the generated bundle', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const cssMatch = bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(cssMatch, 'CSS_TEXT literal must exist');
  const css = JSON.parse(cssMatch[1]);
  const headerMatch = bundle.match(/\bconst\s+HEADER_CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(headerMatch, 'HEADER_CSS_TEXT literal must exist');
  const headerCss = JSON.parse(headerMatch[1]);
  const imageCssMatch = bundle.match(/\bconst\s+IMAGE_ANNOTATIONS_CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(imageCssMatch, 'IMAGE_ANNOTATIONS_CSS_TEXT literal must exist');
  const imageCss = JSON.parse(imageCssMatch[1]);
  const skillsCssMatch = bundle.match(/\bconst\s+SKILLS_CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(skillsCssMatch, 'SKILLS_CSS_TEXT literal must exist');
  const skillsCss = JSON.parse(skillsCssMatch[1]);

  // Host primary buttons and checked switches resolve through brand-primary.
  assert.equal((bundle.match(/'--dsw-alias-brand-primary':\s*'#0D0D0D'/g) || []).length, 2);
  assert.doesNotMatch(bundle, /'--dsw-alias-brand-primary':\s*'#(?:0285ff|2b68cb)'/);

  // Plugin primary buttons stay monochrome; only the archive settings switch uses Codex blue.
  assert.match(css, /\[data-dsc-window\] \.dsc-modal__save\s*\{[^}]*background:\s*var\(--cx-window-primary-fill\)/);
  assert.match(css, /--cx-window-primary-fill:\s*#f5f5f5;/);
  assert.match(css, /--cx-window-primary-fill:\s*#000;/);
  assert.doesNotMatch(css, /\.dsc-archive-toggle\b/);
  assert.match(css, /body\[data-dsh-codex-style\] \.dsc-archive-settings button\.dsc-archive-settings__switch\s*\{[^}]*width:\s*28px[^}]*height:\s*16px/);
  assert.match(css, /\.dsc-archive-settings button\.dsc-archive-settings__switch\[aria-checked="true"\]\s*\{[^}]*background:\s*#3a83f7/);
  assert.match(css, /\.dsc-archive-settings__switch > span:only-child\s*\{[^}]*width:\s*12px[^}]*height:\s*12px/);
  assert.match(imageCss, /\.dsc-ia-primary\s*\{[^}]*background:\s*#0D0D0D/);
  assert.match(imageCss, /\.dsc-ia-popup-save\s*\{[^}]*background:\s*#0D0D0D/);
  assert.match(imageCss, /\.dsc-ia-popup-send\s*\{[^}]*background:\s*#0D0D0D/);
  assert.match(skillsCss, /\.dsc-ui \.dsc-skills-try\s*\{[^}]*background:\s*#0D0D0D/);

  // Session trailing actions: 24px hit area, 16px source glyph, 4px gap, 16px inset, no row tint.
  assert.match(css, /\.dsc-thread-actions\s*\{[^}]*right:\s*16px[^}]*gap:\s*4px/);
  assert.match(css, /\.dsc-ui \.dsc-thread-action\s*\{[^}]*width:\s*24px[^}]*height:\s*24px/);
  assert.match(css, /\.dsc-thread-action svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
  assert.match(css, /\.dsc-ui \.dsc-thread-main\s*\{[^}]*padding-right:\s*68px/);
  assert.doesNotMatch(css, /\.dsc-thread:hover:not\(\.is-active\)\s*\{[^}]*background/);
  assert.match(css, /\.dsc-row-tooltip\s*\{[^}]*border-radius:\s*12\.5px[^}]*background:\s*#343434/);
  assert.match(css, /\.dsc-row-tooltip\[data-open=true\][^{]*\{[^}]*500ms/);
  assert.match(css, /\.dsc-thread\.is-archived \.dsc-thread-main\s*\{[^}]*opacity:\s*\.55/);
  assert.doesNotMatch(css, /\.dsc-thread\.is-archived\s*\{[^}]*opacity/);
  // Source SVG entries keep their fill; plugin-drawn proto icons keep stroke rendering.
  assert.match(css, /\.dsc-proto-icon\.dsc-site-icon svg\s*\{[^}]*fill:\s*currentColor[^}]*stroke:\s*none/);
  // Large Codex icon surfaces use the 1.25rem-equivalent token; small icons keep their own sizes.
  assert.match(css, /--cx-icon-lg:\s*20px/);
  assert.match(css, /\.dsc-icon-button > svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);

  // Title row keeps only the folder mark + title; actions and views share row 2.
  assert.match(headerCss, /grid-template-columns:\s*auto\s+minmax\(0,\s*1fr\)\s+120px\s+28px/);
  assert.match(headerCss, /\[data-dsc-header-title-row\]\s*\{[^}]*display:\s*contents/);
  assert.match(headerCss, /\[data-dsc-header-title-cluster\]\s*\{[^}]*display:\s*contents/);
  assert.match(headerCss, /\[data-conversation-header-leading\]\s*\{[^}]*grid-area:\s*1\s*\/\s*1[^}]*align-items:\s*center/);
  assert.match(headerCss, /\[data-dsc-header-navigation\]\s*\{[^}]*display:\s*flex[^}]*align-items:\s*center/);
  assert.match(headerCss, /\[data-dsc-header-utilities\]\s*\{[^}]*grid-area:\s*1\s*\/\s*3/);
  assert.match(headerCss, /\[data-dsc-header-corner\]\s*\{[^}]*grid-area:\s*1\s*\/\s*4/);
  assert.match(headerCss, /\[data-dsc-header-actions\]\s*\{[^}]*grid-area:\s*2\s*\/\s*1\s*\/\s*auto\s*\/\s*3/);
  assert.match(headerCss, /\[data-dsc-header-view-row\]\s*\{[^}]*grid-area:\s*2\s*\/\s*3\s*\/\s*auto\s*\/\s*5/);
  assert.match(headerCss, /\[data-dsc-header-view-row\]\s*\{[^}]*justify-content:\s*flex-end/);

  // Header title weight, tighter leading gap, and header-scoped mark sizing.
  assert.match(headerCss, /\[data-dsc-header-title\][^{]*\{[^}]*font-weight:\s*600/);
  assert.match(headerCss, /\[data-dsc-conversation-header\]\s+\[data-conversation-header-leading\]\s*\{[^}]*gap:\s*2px/);
  assert.match(headerCss, /\[data-conversation-header-leading\] \.dsc-workspace-mark\s*\{[^}]*width:\s*22px[^}]*height:\s*22px/);
  assert.match(
    headerCss,
    /body\[data-dsh-codex-style\]\[data-dsc-codex-header\] \[data-conversation-header-leading\] \.dsc-workspace-mark > \.dsc-site-icon svg\s*\{[^}]*width:\s*var\(--cx-icon-sm,\s*16px\)[^}]*height:\s*var\(--cx-icon-sm,\s*16px\)/,
  );

  // Row-two actions and view tabs share the module's 14px baseline.
  assert.match(headerCss, /\[data-dsc-header-actions\][^{]*\{[^}]*font-size:\s*14px/);
  assert.match(headerCss, /\[data-dsc-view-switch\] > \[role="tab"\]\s*\{[^}]*font:\s*500 14px\/20px/);

  // The view row receives the presenter's measured width instead of the narrow grid track.
  assert.match(headerCss, /\[data-dsc-header-view-row\]\s*\{[^}]*max-width:\s*none/);
  assert.doesNotMatch(
    headerCss,
    /\[data-dsc-header-view-row\]\s*\{[^}]*max-width:\s*100%/,
  );

  // Capsule has no border, keeps a shadow, and preserves a 28px/20px geometry.
  assert.match(headerCss, /\[data-dsc-view-switch\]\s*\{[^}]*border:\s*0[^}]*box-shadow:/);
  assert.match(headerCss, /\[data-dsc-view-switch\]\s*\{[^}]*height:\s*28px[^}]*padding:\s*4px/);
  assert.match(headerCss, /\[data-dsc-view-switch\] > \[role="tab"\]\s*\{[^}]*height:\s*20px/);
});

test('turn duration label matches the conversation content font size', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const cssMatch = bundle.match(/\bconst\s+BODY_CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(cssMatch, 'BODY_CSS_TEXT literal must exist');
  const css = JSON.parse(cssMatch[1]);
  assert.match(css, /\.dsc-body-turn\s*\{[^}]*font-size:\s*var\(--dsh-content-font-size,\s*14px\)/);
  assert.doesNotMatch(css, /\.dsc-body-turn\s*\{[^}]*font-size:\s*13px/);
});

test('generated body CSS keeps host reasoning content visible', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const cssMatch = bundle.match(/\bconst\s+BODY_CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/);
  assert.ok(cssMatch, 'BODY_CSS_TEXT literal must exist');
  const css = JSON.parse(cssMatch[1]);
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
  assert.match(css, /\[data-variant="think"\] \[data-disclosure-row\] > :first-child\s*\{\s*display:\s*none/);
  assert.match(css, /\[data-variant="think"\] \[data-disclosure-row\] \[data-streaming\]/);
  assert.doesNotMatch(css, /\[data-variant="think"\] \[data-disclosure-row\] > span:last-child > span:first-child > span:not\(:first-child\)\s*\{\s*display:\s*none/);
  assert.match(css, /\[data-variant="think"\]/);
  assert.match(css, /\[data-disclosure-row\]\[data-expandable\]/);
});

test('notification surfaces use scoped Codex geometry and typography', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const css = JSON.parse(bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/)[1]);
  assert.match(css, /\.dsc-notification-trigger \.dsc-proto-icon svg\s*\{[^}]*fill:\s*currentColor[^}]*stroke:\s*none/);
  assert.match(css, /\.dsc-notification-indicator\s*\{[^}]*width:\s*6px[^}]*height:\s*6px[^}]*background:\s*var\(--cx-accent-soft\)/);
  assert.doesNotMatch(css, /body\[data-dsc-color-scheme="light"\]\s+\.dsc-notification-trigger/);
  assert.match(css, /\.dsc-notification-panel__header\s*\{[^}]*display:\s*flex[^}]*justify-content:\s*space-between/);
  assert.match(css, /\.dsc-notification-panel button\.dsc-notification-read-all\s*\{[^}]*min-height:\s*24px[^}]*font-size:\s*12px/);
  assert.match(css, /\.dsc-notification-panel button:is\(:hover, :focus-visible\):not\(\[aria-disabled="true"\]\):not\(:disabled\)/);
  assert.match(css, /\.dsc-archive-settings button\.dsc-settings-select:not\(:disabled\):is\(:hover, :focus-visible\)/);
  assert.match(css, /\.dsc-archive-settings__row--divided\s*\{[^}]*border-block-start:\s*1px solid var\(--cx-border-l1\)/);
  assert.match(css, /\.dsc-archive-settings__label small\s*\{[^}]*font-size:\s*12px[^}]*line-height:\s*16px/);
  assert.match(css, /\.dsc-archive-settings button\.dsc-settings-select\s*\{[^}]*height:\s*28px[^}]*border-radius:\s*var\(--cx-radius-full\)[^}]*background:\s*var\(--cx-window-secondary-fill\)/);
  assert.match(css, /\.dsc-archive-settings button\.dsc-settings-select:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--cx-focus\)/);
});

test('Todo surface and motion remain local to the task presentation', async () => {
  const css = await readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.match(css, /--dsc-todo-popover-fill:\s*#2d2d2d/i);
  assert.match(css, /data-dsc-color-scheme="light"[^}]*--dsc-todo-popover-fill:\s*#1a1c1f/i);
  assert.match(css, /\.dsc-todo-ring[^}]*width:\s*12px[^}]*height:\s*12px/);
  assert.match(css, /\.dsc-todo-ring-track[^}]*opacity:\s*\.16/);
  assert.match(css, /\.dsc-todo-ring-fill[^}]*transition:\s*stroke-dashoffset 120ms ease-out/);
  assert.match(css, /dsc-todo-spin 2s linear infinite/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('Codex queue visual rules are isolated', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const css = JSON.parse(bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/)[1]);
  const base = 'body[data-dsh-codex-style] [data-slot="conversation.input.dock"] [data-dsc-queue-dock]';
  const chrome = base.replace('body[data-dsh-codex-style]', 'body[data-dsh-codex-style][data-dsh-codex-chrome]');
  const declarations = selector => css.split(selector + ' {')[1]?.split('}')[0];
  const dock = declarations(base);
  assert.ok(dock, 'the Codex queue has its own themed composer rule');
  assert.match(dock, /--dsh-composer-card-max-width/);
  assert.match(dock, /--dsh-composer-side-clearance/);
  assert.match(dock, /--dsh-composer-stack-gap/);
  assert.doesNotMatch(dock, /--dsc-composer-visual-width/);
  assert.match(declarations(chrome), /100% - 32px/);
  assert.match(declarations(base + ' .dsc-queue-preview'), /min-inline-size:\s*0/);
  assert.match(declarations('body[data-dsh-codex-style] .dsc-queue-menu'), /background:\s*var\(--cx-popover-fill\)/);
  for (const [, selector] of css.matchAll(/(?:^|[;}])\s*([^{}]*dsc-queue[^{}]*)\{/g)) {
    for (const rule of selector.split(',\n')) {
      assert.ok(rule.includes('body[data-dsh-codex-style]'), `unscoped queue rule: ${rule}`);
      assert.doesNotMatch(rule, /\[data-(?:queue-dock|goal-bar|dsc-todo-trigger|composer-card)\]/);
    }
  }
});

test('native Session Panel is Codex-themed only through stable host attributes', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const css = JSON.parse(bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/)[1]);
  assert.match(css, /body\[data-dsh-codex-style\] \[data-session-panel\]\s*\{[^}]*background:\s*var\(--cx-popover-fill\)/);
  assert.match(css, /body\[data-dsh-codex-style\] \[data-session-panel\]\s*\{[^}]*border-radius:\s*var\(--cx-radius-2xl\)/);
  assert.match(css, /\[data-session-panel\] \[data-section-collapse\]\s*\{[^}]*color:\s*var\(--cx-text-3\)/);
  assert.match(css, /\[data-session-panel\] :is\(\[data-session-panel-row\], \[data-activity-row\]\)\s*\{[^}]*min-height:\s*30px/);
  assert.match(css, /\[data-session-panel-row="fold"\]\s*\{[^}]*font:\s*500 12px\/16px/);
  assert.match(css, /\[data-session-panel\]\s*\{[^}]*--dsw-alias-bg-module-platform:\s*color-mix\(/);
  assert.doesNotMatch(css, /\[data-session-panel\][^{}]*\{[^}]*(?:--panel-clear|--panel-edge|--panel-min-width|\bwidth:\s*\d+px|\bmax-height:)/);
});

test('static animation parity contract covers the shipped light/dark CSS baseline', async () => {
  const cssFiles = [
    'src/style.css', 'src/body.css', 'src/header.css', 'src/navigation.css',
    'src/skills.css', 'src/image-annotations.css',
    'src/image-annotations-integration.css'
  ];
  const css = (await Promise.all(cssFiles.map(file => readFile(new URL(`../${file}`, import.meta.url), 'utf8')))).join('\n');
  const contract = captureCssAnimationContract(css);
  assert.ok(contract.keyframes.length > 0, 'CSS baseline has keyframes');
  assert.ok(contract.keyframes.some(({ name }) => name === 'dsc-todo-spin'));
  assert.ok(contract.keyframes.some(({ name }) => name === 'dsc-body-thinking'));
  assert.ok(contract.animationDeclarations.length > 0, 'CSS baseline has animation declarations');
  assert.ok(contract.transitionDeclarations.length > 0, 'CSS baseline has transition declarations');
  assert.ok(contract.reducedMotionRules.length > 0, 'CSS baseline has reduced-motion branches');
  assert.ok(contract.reducedMotionRules.every(rule => rule.includes('prefers-reduced-motion:reduce')));
});
