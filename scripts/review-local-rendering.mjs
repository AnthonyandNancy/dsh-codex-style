import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { lab } from './fixtures/local-rendering.mjs';
import { sample, compare, compareFeedback } from './bench-local-rendering.mjs';
import { begin, describe } from './trace-local-reorder.mjs';

const arms = ['a0', 'a1', 'base', 'candidate', 'A', 'cleanup'];
const candidates = ['candidate', 'A', 'cleanup'];
const scenes = ['catalog', 'panel', 'sidebar', 'reorder', 'typing', 'inbox'];
const ranges = {
  A: ['function NotificationPanelSeat(', 'function makeShellChrome('],
  cleanup: ['function useNativeExtensionNavigation(', 'function createSidebarPresentation(']
};
const hash = code => createHash('sha256').update(code).digest('hex');

function interval(code, [first, last]) {
  for (const marker of [first, last]) assert.equal(code.split(marker).length, 2, marker);
  const start = code.indexOf(first), end = code.indexOf(last);
  assert.ok(end > start, 'reversed interval');
  return code.slice(start, end);
}

export function isolateRenderingArms({ base, candidate }) {
  // The only common rc.2 prerequisite is changing the exact host version token.
  // Construct that base from the original revision, then reject any other changes
  // outside A and cleanup when the arms are recombined below.
  const compatibilityBase = base.replaceAll('0.3.0-rc.1', '0.3.0-rc.2');
  const apply = (code, name) => code.replace(interval(code, ranges[name]), () => interval(candidate, ranges[name]));
  const A = apply(compatibilityBase, 'A'), cleanup = apply(compatibilityBase, 'cleanup');
  assert.equal(hash(apply(A, 'cleanup')), hash(candidate), 'candidate has changes outside the reviewed intervals');
  return { a0: compatibilityBase, a1: compatibilityBase, base: compatibilityBase, candidate, A, cleanup,
    originalBase: base };
}

export function summarizeReview(rows) {
  const report = [];
  for (const long of new Set(rows.map(r => r.long))) {
    for (const name of new Set(rows.filter(r => r.long === long).map(r => r.name))) {
      const group = rows.filter(r => r.long === long && r.name === name);
      assert.equal(group.length, arms.length * 5, 'incomplete or duplicate review group');
      assert.ok(group.every(r => arms.includes(r.arm) && Number.isInteger(r.trial) && r.trial >= 0 && r.trial < 5));
      const read = (trial, arm, key) => {
        const hits = group.filter(r => r.trial === trial && r.arm === arm);
        assert.equal(hits.length, 1, 'incomplete or duplicate review pair');
        return hits[0][key];
      };
      const pairs = (a, b, key) => Array.from({ length: 5 }, (_, trial) => [read(trial, a, key), read(trial, b, key)]);
      const fields = ['task', 'js', 'styles', 'layout', 'p95', 'over25'];
      if (['inbox', 'search'].includes(name)) fields.push('visible', 'presentation');
      for (const arm of candidates) for (const key of fields) {
        let result;
        if (key === 'presentation') {
          result = compareFeedback(group.filter(r => ['a0', 'a1', 'base', arm].includes(r.arm))
            .map(r => ({ ...r, arm: r.arm === arm ? 'candidate' : r.arm })));
        } else {
          const aa = pairs('a0', 'a1', key), ab = pairs('base', arm, key);
          result = [...aa, ...ab].flat().every(Number.isFinite) ? compare(aa, ab) : { signal: 'missing' };
        }
        report.push({ long, name, arm, key, ...result });
      }
    }
  }
  return report;
}

// Diagnostic copies only: record work without changing scheduling or retaining DOM nodes.
export function withNavigationProbe(code) {
  const original = interval(code, ranges.cleanup);
  let hook = original;
  const replace = (from, to) => {
    assert.equal(hook.split(from).length, 2, from);
    hook = hook.replace(from, () => to);
  };
  replace('const properties = new Map();', `const properties = new Map();
    const probe = window.lr.navigationProbe ??= { events: [] };
    const note = (kind, detail = {}) => probe.events.push({ kind, t: lrTiming.now(), ...detail });`);
  replace('const detach = () => {', `const detach = () => {
    note('detach', { connected: nav?.isConnected ?? null });`);
  if (hook.includes('const restore = (disconnectedOnly) => {')) {
    replace('const restore = (disconnectedOnly) => {', `const restore = (disconnectedOnly) => {
      note('restore', { disconnectedOnly, attributes: attributes.size, properties: properties.size,
        detachedAttributes: [...attributes.keys()].filter(node => !node.isConnected).length,
        detachedProperties: [...properties.keys()].filter(node => !node.isConnected).length });`);
  }
  replace('const sync = () => {', `const sync = () => {
    const started = lrTiming.now();
    note('sync-start', { attributes: attributes.size, properties: properties.size });
    try {`);
  const schedule = 'const schedule = () => { if (frame === undefined) frame = requestAnimationFrame(sync); };';
  const end = hook.lastIndexOf('};', hook.indexOf(schedule));
  assert.ok(end > hook.indexOf('const sync = () => {'), 'sync boundary');
  hook = hook.slice(0, end) + `} finally {
      note('sync-end', { ms: lrTiming.now() - started, attributes: attributes.size,
        properties: properties.size, detachedAttributes: [...attributes.keys()].filter(node => !node.isConnected).length });
    }
    ` + hook.slice(end);
  replace(schedule, `const schedule = records => {
    note('schedule', { source: Array.isArray(records) ? records[0]?.type ? 'mutation' : 'resizeObserver'
      : records?.type ?? 'initial', records: records?.length ?? null, pending: frame !== undefined });
    if (frame === undefined) frame = requestAnimationFrame(sync);
  };`);
  replace('cancelAnimationFrame(frame);', "note('unmount'); cancelAnimationFrame(frame);");
  return code.replace(original, () => hook);
}

function output(label) {
  assert.match(label || '', /^[a-zA-Z0-9_-]+$/);
  const dir = process.env.DSC_REPORTS;
  assert.ok(dir, 'DSC_REPORTS');
  mkdirSync(dir, { recursive: true });
  const partial = join(dir, label + '-partial.jsonl');
  writeFileSync(partial, '', { flag: 'wx' });
  return { file: join(dir, label + '.json'), record: value => appendFileSync(partial, JSON.stringify(value) + '\n') };
}

export async function reviewPairs(label, names = scenes) {
  assert.ok(names.length > 0 && names.every(n => scenes.includes(n)) && new Set(names).size === names.length);
  const out = output(label), l = await lab();
  try {
    const codes = isolateRenderingArms(l), sha256 = Object.fromEntries(arms.map(arm => [arm, hash(codes[arm])]));
    const meta = { label, revision: process.env.DSC_BASE, node: process.version, host: l.hostVersion, browser: l.version,
      originalBaseSha256: hash(codes.originalBase), validationBaseSha256: sha256.base, sha256 };
    out.record(meta);
    const rows = [], work = [];
    for (const long of [true, false]) for (const name of names) {
      for (let trial = 0; trial < 5; trial++) {
        for (const arm of trial % 2 ? [...arms].reverse() : arms) {
          const p = await l.open(codes[arm], { long });
          try {
            const row = { long, name, trial, arm, ...await sample(p, name, false) };
            rows.push(row); out.record(row);
          } finally { await p.close(); }
        }
        console.log(label, { long, name, trial, rows: rows.length });
      }
      for (const arm of ['base', ...candidates]) {
        const p = await l.open(codes[arm], { long, count: true });
        try {
          const row = { long, arm, ...await sample(p, name, true) };
          work.push(row); out.record({ work: row });
        } finally { await p.close(); }
      }
    }
    const report = summarizeReview(rows);
    writeFileSync(out.file, JSON.stringify({ ...meta, rows, work, report }, null, 2), { flag: 'wx' });
    console.log(out.file, rows.length, work.length, report.filter(r => ['slower', 'missing'].includes(r.signal)));
    return { rows, work, report };
  } finally { await l.close(); }
}

async function traceAction(page, name, changed) {
  if (name === 'inbox') {
    if (changed) {
      await page.locator('.dsc-notification-trigger').click();
      await page.locator('.dsc-notification-panel').waitFor({ state: 'visible' });
    } else {
      await page.keyboard.press('Escape');
      await page.locator('.dsc-notification-panel').waitFor({ state: 'detached' });
    }
    await page.waitForTimeout(220);
  } else if (name === 'sidebar') {
    await page.evaluate(() => lr.ctx.layout.toggleSidebar());
    await page.waitForTimeout(350);
  } else if (name === 'panel') {
    await page.evaluate(changed => lr.ctx.layout.selectPanel(changed ? 'other' : null), changed);
  } else if (name === 'reorder') {
    await page.evaluate(changed => lr.edit(lr.ids.at(-1), {
      updatedAt: changed ? lr.stamp + 90000 : lr.stamp - 90000 * lr.ids.length
    }), changed);
  } else assert.fail('unsupported trace scene ' + name);
  await page.evaluate(() => lr.frames(4));
}

export async function reviewTraces(label, names = ['inbox', 'panel', 'sidebar']) {
  assert.ok(names.length > 0 && names.every(n => ['inbox', 'panel', 'sidebar', 'reorder'].includes(n)));
  const out = output(label), l = await lab();
  try {
    const codes = isolateRenderingArms(l), cases = [];
    const meta = { label, revision: process.env.DSC_BASE, host: l.hostVersion, browser: l.version,
      originalBaseSha256: hash(codes.originalBase), validationBaseSha256: hash(codes.base),
      sha256: Object.fromEntries(arms.map(arm => [arm, hash(codes[arm])])) };
    out.record(meta);
    for (const long of [true, false]) for (const name of names) for (const arm of ['base', ...candidates]) {
      const p = await l.open(withNavigationProbe(codes[arm]), { long });
      try {
        if (name === 'sidebar') await p.page.locator('#typing').focus();
        for (const changed of [true, false]) {
          await p.page.evaluate(() => { lr.navigationProbe.events = []; });
          const stop = await begin(p.cdp, { invalidations: false });
          let trace;
          try { await traceAction(p.page, name, changed); } finally { trace = await stop(); }
          const probe = await p.page.evaluate(() => lr.navigationProbe.events);
          const row = { long, name, arm, changed, probe, trace, analysis: describe(trace, []) };
          cases.push(row); out.record(row);
          console.log(label, { long, name, arm, changed,
            syncs: probe.filter(r => r.kind === 'sync-end').length,
            restorations: probe.filter(r => r.kind === 'restore').length,
            updates: row.analysis.updates.length });
        }
      } finally { await p.close(); }
    }
    writeFileSync(out.file, JSON.stringify({ ...meta, cases }, null, 2), { flag: 'wx' });
    console.log(out.file, cases.length);
    return cases;
  } finally { await l.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [mode, label, ...names] = process.argv.slice(2);
  if (mode === 'pairs') await reviewPairs(label, names.length ? names : undefined);
  else if (mode === 'traces') await reviewTraces(label, names.length ? names : undefined);
  else assert.fail('Usage: review-local-rendering.mjs pairs|traces <unique-label> [scenes...]');
}
