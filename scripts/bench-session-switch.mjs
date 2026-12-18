import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { lab } from './fixtures/local-rendering.mjs';
import { summarize } from './bench-runtime-performance.mjs';
import { begin } from './trace-local-reorder.mjs';

function parseArgs(argv) {
  const options = { switches: 8, long: true, out: null, baseline: null, candidate: null };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--baseline') options.baseline = argv[++index];
    else if (arg === '--candidate') options.candidate = argv[++index];
    else if (arg === '--switches') options.switches = Number(argv[++index]);
    else if (arg === '--out') options.out = argv[++index];
    else if (arg === '--long') options.long = true;
    else if (arg === '--short') options.long = false;
    else throw new Error('Unknown argument: ' + arg);
  }
  assert.ok(Number.isInteger(options.switches) && options.switches > 0, '--switches must be a positive integer');
  return options;
}

const metrics = async cdp => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics
  .map(item => [item.name, item.value]));

function percentile(rows, fraction) {
  if (!rows.length) return null;
  const sorted = [...rows].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)];
}

function summarizeInvalidation(event) {
  const data = event.args?.data || {};
  const stack = (data.stackTrace || []).map(frame => frame.functionName || frame.url).filter(Boolean).slice(0, 6);
  return {
    nodeName: data.nodeName ?? null,
    reason: data.reason ?? null,
    selector: data.selector ?? data.invalidatedSelector ?? null,
    stack
  };
}

function traceSummary(events) {
  const invalidation = events.filter(event => event.name === 'StyleInvalidatorInvalidationTracking');
  const byReason = {}, byNode = {};
  for (const event of invalidation) {
    const data = event.args?.data || {};
    const reason = data.reason || 'unknown';
    const nodeName = data.nodeName || 'unknown';
    byReason[reason] = (byReason[reason] || 0) + 1;
    byNode[nodeName] = (byNode[nodeName] || 0) + 1;
  }
  const bodySubtreeInvalidation = invalidation.filter(event =>
    event.args?.data?.nodeName === 'BODY' &&
    event.args?.data?.reason === 'Invalidation set invalidates subtree');
  const updates = events.filter(event => event.name === 'UpdateLayoutTree' && event.ph === 'X');
  const updateMs = updates.map(event => (event.dur || 0) / 1000);
  const updateNodes = updates.map(event => event.args?.elementCount ?? 0);
  return {
    bodySubtreeInvalidationCount: bodySubtreeInvalidation.length,
    bodySubtreeInvalidations: bodySubtreeInvalidation.slice(0, 20).map(summarizeInvalidation),
    invalidationByReason: byReason,
    invalidationByNode: byNode,
    otherInvalidationCount: invalidation.length - bodySubtreeInvalidation.length,
    updateLayoutTree: {
      count: updates.length,
      totalMs: updateMs.reduce((sum, value) => sum + value, 0),
      maxMs: updateMs.length ? Math.max(...updateMs) : 0,
      p95Ms: percentile(updateMs, 0.95),
      maxElementCount: updateNodes.length ? Math.max(...updateNodes) : 0,
      p95ElementCount: percentile(updateNodes, 0.95)
    }
  };
}

async function measureArm(l, label, code, { switches, long }) {
  const p = await l.open(code, { long, sessionSwitch: true });
  try {
    await p.page.evaluate(async () => {
      if (window.lr?.switchSession) await lr.frames(4);
      else throw new Error('sessionSwitch fixture is required');
    });
    await p.page.evaluate(() => { lr.switchSession('session-1'); });
    await p.page.evaluate(async () => { await lr.frames(4); lr.switchSession('session-0'); await lr.frames(4); });

    const before = await metrics(p.cdp);
    const finishTrace = await begin(p.cdp);
    let trace;
    let result;
    try {
      result = await p.page.evaluate(async switches => {
        lr.switchFrames = [];
        lr.switchLatency = [];
        let previous;
        let frame = requestAnimationFrame(function tick(now) {
          if (previous !== undefined) lr.switchFrames.push(now - previous);
          previous = now;
          frame = requestAnimationFrame(tick);
        });
        const stopFrames = () => cancelAnimationFrame(frame);
        for (let index = 0; index < switches; index += 1) {
          const target = index % 2 === 0 ? 'session-1' : 'session-0';
          const started = lrTiming.now();
          lr.switchSession(target);
          const visible = () => {
            const node = document.querySelector('[data-conversation-session]');
            if (node?.getAttribute('data-conversation-session') === target) {
              lr.switchLatency.push(lrTiming.now() - started);
              return;
            }
            requestAnimationFrame(visible);
          };
          requestAnimationFrame(visible);
          await lr.frames(3);
        }
        await lr.frames(2);
        stopFrames();
        return { frames: lr.switchFrames, latency: lr.switchLatency };
      }, switches);
    } finally {
      trace = await finishTrace();
    }
    const after = await metrics(p.cdp);
    const ms = key => (after[key] - before[key]) * 1000;
    return {
      label,
      ...traceSummary(trace),
      metrics: {
        taskMs: ms('TaskDuration'),
        scriptMs: ms('ScriptDuration'),
        recalcStyleMs: ms('RecalcStyleDuration'),
        layoutMs: ms('LayoutDuration'),
        recalcStyleCount: after.RecalcStyleCount - before.RecalcStyleCount,
        layoutCount: after.LayoutCount - before.LayoutCount
      },
      frames: {
        count: result.frames.length,
        p50Ms: percentile(result.frames, 0.5),
        p95Ms: percentile(result.frames, 0.95),
        p99Ms: percentile(result.frames, 0.99),
        over25: result.frames.filter(value => value > 25).length,
        over50: result.frames.filter(value => value > 50).length
      },
      switchToFirstVisibleFrame: {
        samples: result.latency.length,
        p50Ms: percentile(result.latency, 0.5),
        p95Ms: percentile(result.latency, 0.95),
        p99Ms: percentile(result.latency, 0.99),
        medianMs: result.latency.length ? summarize(result.latency).median : null
      }
    };
  } finally {
    await p.close();
  }
}

export async function run({
  baselinePath = null, candidatePath = null, switches = 8, long = true, out = null
} = {}) {
  const l = await lab();
  try {
    const candidate = (candidatePath ? await readFile(resolve(candidatePath), 'utf8') : l.candidate).replaceAll('\r\n', '\n');
    const baseline = (baselinePath ? await readFile(resolve(baselinePath), 'utf8') : l.base).replaceAll('\r\n', '\n');
    const report = {
      hostVersion: l.hostVersion,
      browser: l.version,
      switches,
      long,
      arms: [
        await measureArm(l, 'baseline', baseline, { switches, long }),
        await measureArm(l, 'candidate', candidate, { switches, long })
      ]
    };
    if (out) await writeFile(resolve(out), JSON.stringify(report, null, 2));
    return report;
  } finally {
    await l.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const options = parseArgs(process.argv.slice(2));
  const report = await run(options);
  console.log(JSON.stringify(report, null, 2));
}
