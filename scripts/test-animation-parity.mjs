import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const ANIMATION_FIELDS = [
  'animationName', 'animationDuration', 'animationTimingFunction',
  'transitionProperty', 'transitionDuration', 'transitionTimingFunction',
  'visible', 'width', 'height', 'activeAnimationCount'
];

function normalizeCss(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s*\{\s*/g, '{')
    .replace(/\s*}\s*/g, '}')
    .replace(/\s*;\s*/g, ';')
    .replace(/\s*:\s*/g, ':');
}

function findClosingBrace(text, opening) {
  let depth = 0;
  for (let index = opening; index < text.length; index += 1) {
    if (text[index] === '{') depth += 1;
    else if (text[index] === '}' && --depth === 0) return index;
  }
  return -1;
}

function declarationEntries(cssText) {
  const entries = [];
  const source = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = normalizeCss(match[1]);
    if (!selector || /^@(?:-webkit-)?keyframes\b/i.test(selector) || /^(?:from|to|\d+%)(?:,|$)/.test(selector)) continue;
    for (const declaration of match[2].split(';')) {
      const colon = declaration.indexOf(':');
      if (colon < 0) continue;
      const property = declaration.slice(0, colon).trim().toLowerCase();
      if (!/^(?:-webkit-)?(?:animation(?:-|$)|transition(?:-|$))/.test(property)) continue;
      const value = normalizeCss(declaration.slice(colon + 1));
      if (value) entries.push({ selector, property, value });
    }
  }
  return entries.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
}

export function captureCssAnimationContract(cssText) {
  assert.equal(typeof cssText, 'string', 'CSS input must be text');
  const source = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  const keyframes = [];
  for (const match of source.matchAll(/@(?:-webkit-)?keyframes\s+([\w-]+)\s*\{/gi)) {
    const end = findClosingBrace(source, match.index + match[0].lastIndexOf('{'));
    if (end < 0) continue;
    keyframes.push({ name: match[1], body: normalizeCss(source.slice(match.index + match[0].length, end)) });
  }
  const reducedMotionRules = [];
  for (const match of source.matchAll(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)\s*\{/gi)) {
    const end = findClosingBrace(source, match.index + match[0].lastIndexOf('{'));
    if (end < 0) continue;
    reducedMotionRules.push(normalizeCss(source.slice(match.index, end + 1)));
  }
  return {
    keyframes: keyframes.sort((a, b) => a.name.localeCompare(b.name)),
    animationDeclarations: declarationEntries(source).filter(({ property }) => /^(?:-webkit-)?animation(?:-|$)/.test(property)),
    transitionDeclarations: declarationEntries(source).filter(({ property }) => /^(?:-webkit-)?transition(?:-|$)/.test(property)),
    reducedMotionRules: [...new Set(reducedMotionRules)].sort()
  };
}

export function compareRuntimeAnimationContract(before, after) {
  const beforeSurfaces = before?.surfaces ?? {};
  const afterSurfaces = after?.surfaces ?? {};
  const differences = [];
  for (const surface of [...new Set([...Object.keys(beforeSurfaces), ...Object.keys(afterSurfaces)])].sort()) {
    const previous = beforeSurfaces[surface] ?? {};
    const current = afterSurfaces[surface] ?? {};
    for (const field of ANIMATION_FIELDS) {
      if (!Object.is(previous[field], current[field])) differences.push({ surface, field, before: previous[field], after: current[field] });
    }
  }
  return { equal: differences.length === 0, differences };
}

export function comparePerformanceBaseline(before, after, { tolerance = 0.05 } = {}) {
  assert.equal(typeof tolerance, 'number');
  assert.ok(tolerance >= 0, 'tolerance must be non-negative');
  const regressions = [];
  const improvements = [];
  const compareMetric = (metric, relation) => {
    const previous = before?.[metric];
    const current = after?.[metric];
    if (!Number.isFinite(previous) || !Number.isFinite(current)) {
      regressions.push({ metric, before: previous, after: current, reason: 'missing-or-invalid' });
      return;
    }
    if (relation === 'raf') {
      const limit = previous * (1 + tolerance);
      if (current > limit) regressions.push({ metric, before: previous, after: current, limit, reason: 'exceeded-tolerance' });
      else if (current < previous) improvements.push({ metric, before: previous, after: current, reason: 'decreased' });
    } else if (current > previous) regressions.push({ metric, before: previous, after: current, reason: 'increased' });
    else if (current < previous) improvements.push({ metric, before: previous, after: current, reason: 'decreased' });
  };
  compareMetric('rafP95', 'raf');
  compareMetric('longTaskTotal', 'count');
  compareMetric('observerCallbackTotal', 'count');
  return { passed: regressions.length === 0, regressions, improvements };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) test('captures deterministic keyframes and animation declarations', () => {
  const css = `
    @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
    .card { animation: fade 200ms ease-in 2 both; transition: opacity 120ms linear; }
    @media (prefers-reduced-motion: reduce) { .card { animation: none !important; transition: none; } }
  `;
  const contract = captureCssAnimationContract(css);
  assert.deepEqual(contract.keyframes, [{ name: 'fade', body: 'from{opacity:0;}to{opacity:1;}' }]);
  assert.deepEqual(contract.animationDeclarations, [
    { selector: '.card', property: 'animation', value: 'fade 200ms ease-in 2 both' },
    { selector: '.card', property: 'animation', value: 'none !important' }
  ]);
  assert.deepEqual(contract.transitionDeclarations, [
    { selector: '.card', property: 'transition', value: 'none' },
    { selector: '.card', property: 'transition', value: 'opacity 120ms linear' }
  ]);
  assert.deepEqual(contract.reducedMotionRules, [
    '@media (prefers-reduced-motion:reduce){.card{animation:none !important;transition:none;}}'
  ]);
});

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) test('runtime comparison reports every planned surface field that changed', () => {
  const before = { surfaces: { frame: {
    animationName: 'fade', animationDuration: '200ms', animationTimingFunction: 'ease-in',
    transitionProperty: 'opacity', transitionDuration: '120ms', transitionTimingFunction: 'linear',
    visible: true, width: 320, height: 480, activeAnimationCount: 1
  } } };
  const after = { surfaces: { frame: { ...before.surfaces.frame, width: 321, activeAnimationCount: 2 } } };
  const result = compareRuntimeAnimationContract(before, after);
  assert.equal(result.equal, false);
  assert.deepEqual(result.differences, [
    { surface: 'frame', field: 'width', before: 320, after: 321 },
    { surface: 'frame', field: 'activeAnimationCount', before: 1, after: 2 }
  ]);
});

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) test('performance comparison applies the five percent RAF budget and rejects observer regressions', () => {
  const result = comparePerformanceBaseline(
    { rafP95: 10, longTaskTotal: 4, observerCallbackTotal: 6 },
    { rafP95: 10.5, longTaskTotal: 4.1, observerCallbackTotal: 7 },
    { tolerance: 0.05 }
  );
  assert.equal(result.passed, false);
  assert.deepEqual(result.regressions, [
    { metric: 'longTaskTotal', before: 4, after: 4.1, reason: 'increased' },
    { metric: 'observerCallbackTotal', before: 6, after: 7, reason: 'increased' }
  ]);
  assert.deepEqual(result.improvements, []);
});
