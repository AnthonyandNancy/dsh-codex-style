import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function summarize(values) {
  if (!values.length || values.some(v => !Number.isFinite(v))) {
    throw new Error('finite samples required');
  }
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const median = n % 2 ? sorted[(n - 1) / 2] :
    (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  return { samples: n, median, p95: sorted[Math.ceil(n * 0.95) - 1], max: sorted[n - 1] };
}

const workloads = {
  body: ['scripts/test-client.mjs', 'thinking header workload records lifecycle cost'],
  summary: ['scripts/test-client.mjs', 'summary capability workload records root scan cost'],
  strokes: ['scripts/test-image-annotations.mjs', 'stroke workload records point processing cost'],
  nav: ['scripts/test-client.mjs', 'native nav workload records external mutations']
};

function main() {
  const [name, out] = process.argv.slice(2);
  if (!workloads[name] || !out) throw new Error('usage: node scripts/bench-runtime-performance.mjs <body|summary|strokes|nav> <new-output.json>');
  const [file, pattern] = workloads[name];
  const trials = [];
  for (let i = 0; i < 5; i++) {
    const result = spawnSync(process.execPath,
      ['--test', '--test-reporter=tap', '--test-name-pattern=' + pattern, file],
      { cwd: process.cwd(), env: process.env, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    const text = (result.stdout || '') + '\n' + (result.stderr || '');
    const skip = Number(text.match(/^# skipped (\d+)$/m)?.[1] ?? -1);
    const passed = Number(text.match(/^# pass (\d+)$/m)?.[1] ?? 0);
    if (result.error || result.status !== 0 || passed < 1 || skip !== 0) {
      throw new Error('workload failed, unmatched, or skipped:\n' + text);
    }
    const rows = [...text.matchAll(/\[dsc-perf\]\s+(\{[^\n]*\})/g)]
      .map(match => JSON.parse(match[1])).filter(row => row.case === name);
    if (rows.length !== 1 || !Number.isFinite(rows[0].elapsedMs)) {
      throw new Error('expected exactly one finite diagnostic for ' + name + '\n' + text);
    }
    trials.push(rows[0]);
  }
  const git = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' });
  if (git.status !== 0) throw new Error('record real Git revision before benchmarking');
  const bundle = readFileSync('lib/client.js');
  const report = {
    case: name, capturedAt: new Date().toISOString(), node: process.version,
    revision: git.stdout.trim(), asar: process.env.DSH_ASAR || null,
    browser: process.env.DSH_BROWSER_EXECUTABLE || null,
    bundleSha256: createHash('sha256').update(bundle).digest('hex'),
    trials, elapsedMs: summarize(trials.map(row => row.elapsedMs))
  };
  writeFileSync(resolve(out), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify(report, null, 2));
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
