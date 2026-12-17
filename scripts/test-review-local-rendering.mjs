import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Script } from 'node:vm';
import { isolateRenderingArms, summarizeReview, withNavigationProbe } from './review-local-rendering.mjs';
import { assertRenderingHostVersion } from './fixtures/local-rendering.mjs';

test('rendering host target remains exact and rc.2 requires an explicit validation target', () => {
  assert.equal(assertRenderingHostVersion('0.3.0-rc.2'), '0.3.0-rc.2');
  assert.equal(assertRenderingHostVersion('0.3.0-rc.2', '0.3.0-rc.2'), '0.3.0-rc.2');
  assert.throws(() => assertRenderingHostVersion('0.3.0-rc.1', '0.3.0-rc.2'), /validation target/);
  for (const version of ['', '0.3.0', '0.3.0-rc.3']) assert.throws(() => assertRenderingHostVersion(version, version), /unsupported validation target/);
});

test('the rc.2 validation target is the only product host window gate', () => {
  const client = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8');
  const chrome = readFileSync(new URL('../src/chrome.js', import.meta.url), 'utf8');
  assert.equal(client.match(/^const HOST_WINDOWS_RELEASE = '([^']+)';/m)?.[1], '0.3.0-rc.2');
  assert.match(chrome, /body\.getAttribute\('data-dsc-host-windows'\) === '0\.3\.0-rc\.2'/);
});

const base = `before 0.3.0-rc.1
function useNativeExtensionNavigation() { /* original navigation */ }
function createSidebarPresentation() {}
middle
function NotificationPanelSeat() {}
function makeSidebarChrome() { /* original orders */ }
function makeShellChrome() {}
after`;
const candidate = base.replaceAll('0.3.0-rc.1', '0.3.0-rc.2')
  .replace('original navigation', 'released navigation').replace('original orders', 'equal orders');

test('review arms reconstruct the exact candidate without mixing independent changes', () => {
  const arms = isolateRenderingArms({ base, candidate });
  const compatibilityBase = base.replaceAll('0.3.0-rc.1', '0.3.0-rc.2');
  assert.equal(arms.originalBase, base);
  assert.equal(arms.base, compatibilityBase);
  assert.equal(arms.a0, compatibilityBase);
  assert.equal(arms.a1, compatibilityBase);
  assert.equal(arms.candidate, candidate);
  assert.equal(arms.A, compatibilityBase.replace('original orders', 'equal orders'));
  assert.equal(arms.cleanup, compatibilityBase.replace('original navigation', 'released navigation'));
  assert.throws(() => isolateRenderingArms({ base, candidate: candidate + '\nunsupported change' }), /candidate/);
});

test('review arms reject missing, duplicated and reversed interval boundaries', () => {
  for (const bad of [
    candidate.replace('function makeShellChrome(', 'function anotherShell('),
    candidate + '\nfunction NotificationPanelSeat() {}',
    candidate.replace('function useNativeExtensionNavigation()', 'function TEMP()')
      .replace('function createSidebarPresentation()', 'function useNativeExtensionNavigation()')
      .replace('function TEMP()', 'function createSidebarPresentation()')
  ]) assert.throws(() => isolateRenderingArms({ base, candidate: bad }));
});

function samples() {
  const rows = [];
  for (const long of [true, false]) for (const name of ['catalog', 'inbox']) {
    for (let trial = 0; trial < 5; trial++) for (const arm of ['a0', 'a1', 'base', 'candidate', 'A', 'cleanup']) {
      const value = 100 + trial * 3 + (long ? 1000 : 0);
      const delta = arm === 'candidate' || arm === 'A' ? (long ? 20 : 30) : arm === 'cleanup' ? 0 : arm === 'a1' ? -2 : 0;
      rows.push({ long, name, trial, arm, task: value - delta, js: value - delta,
        styles: value - delta, layout: value - delta, p95: value - delta, over25: value - delta,
        visible: value - delta, presented: [value - delta, value - delta, value - delta] });
    }
  }
  return rows;
}

test('review statistics pair the same scene, length and trial against independent A/A noise', () => {
  const report = summarizeReview(samples());
  for (const long of [true, false]) for (const name of ['catalog', 'inbox']) {
    for (const arm of ['candidate', 'A', 'cleanup']) {
      const row = report.find(r => r.long === long && r.name === name && r.arm === arm && r.key === 'task');
      assert.equal(row.noise, 2);
      assert.equal(row.delta, arm === 'cleanup' ? 0 : long ? 20 : 30);
      assert.equal(row.signal, arm === 'cleanup' ? 'unclear' : 'faster');
    }
  }
  assert.equal(report.filter(r => r.key === 'presentation').length, 6);
});

test('review statistics reject incomplete or duplicate pairs and keep missing presentation visible', () => {
  const rows = samples();
  assert.throws(() => summarizeReview(rows.slice(1)));
  assert.throws(() => summarizeReview([...rows, rows[0]]));
  const hit = rows.find(r => !r.long && r.name === 'inbox' && r.arm === 'candidate');
  hit.presented[1] = null;
  const result = summarizeReview(rows).find(r => !r.long && r.name === 'inbox' && r.arm === 'candidate' && r.key === 'presentation');
  assert.equal(result.signal, 'missing');
});

test('navigation probe stays in the diagnostic hook and adds no scheduling or observer', () => {
  const original = execFileSync('git', ['show', 'b1444eba3c91a4ce64f769f187998e3d8ae5cd54:lib/client.js'],
    { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  const current = readFileSync('lib/client.js', 'utf8');
  for (const code of [original, current]) {
    const probed = withNavigationProbe(code);
    new Script(probed);
    const first = code.indexOf('function useNativeExtensionNavigation(');
    const last = code.indexOf('function createSidebarPresentation(', first);
    assert.equal(probed.slice(0, first), code.slice(0, first));
    assert.equal(probed.slice(probed.indexOf('function createSidebarPresentation(')), code.slice(last));
    for (const token of ['requestAnimationFrame(', 'cancelAnimationFrame(', 'new ResizeObserver(', 'new MutationObserver(']) {
      assert.equal(probed.split(token).length, code.split(token).length, token);
    }
    assert.ok(probed.includes('window.lr.navigationProbe'));
  }
});
