import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from './bench-runtime-performance.mjs';

test('runtime benchmark summary uses median and nearest-rank p95', () => {
  assert.deepEqual(summarize([9, 1, 5, 3, 7]),
    { samples: 5, median: 5, p95: 9, max: 9 });
  assert.deepEqual(summarize([4, 1, 3, 2]),
    { samples: 4, median: 2.5, p95: 4, max: 4 });
  assert.deepEqual(summarize(Array.from({ length: 20 }, (_, i) => i + 1)),
    { samples: 20, median: 10.5, p95: 19, max: 20 });
  assert.throws(() => summarize([]), /finite samples/);
  assert.throws(() => summarize([NaN]), /finite samples/);
  assert.throws(() => summarize([Infinity]), /finite samples/);
});
