import test from 'node:test';
import assert from 'node:assert/strict';

function evidenceStatus(snapshot, side) {
  const evidence = snapshot?.evidence;
  if (evidence?.available === true || evidence === true) return null;
  return { kind: 'missing-evidence', side, reason: evidence?.reason ?? 'browser fixture evidence is unavailable' };
}

function textualPath(path) {
  return /(?:^|\.)(?:text|label|labels|title|name|ariaLabel|aria-label|description|placeholder)$/i.test(path);
}

function allowedDifference(difference, allowed) {
  return allowed.some(entry => {
    if (typeof entry === 'string') return entry === `${difference.mode}.${difference.surface}.${difference.path}` || entry === difference.path;
    return entry?.mode === difference.mode && entry?.surface === difference.surface && entry?.path === difference.path &&
      (entry.before === undefined || Object.is(entry.before, difference.before)) &&
      (entry.after === undefined || Object.is(entry.after, difference.after));
  });
}

function differenceKind(path) {
  const key = path.split('.').at(-1) ?? '';
  if (/^(?:layout|dimensions?|width|height|x|y|top|left|right|bottom)$/i.test(key)) return 'layout';
  if (/^(?:style|styles|color|background|border|font|opacity|visibility)$/i.test(key)) return 'style';
  if (textualPath(path)) return 'text';
  return 'structure';
}

function compareNode(before, after, path, differences, mode, surface, allowed) {
  if (Object.is(before, after)) return;
  if (before === null || after === null || typeof before !== 'object' || typeof after !== 'object') {
    const difference = { mode, surface, path, before, after, kind: differenceKind(path) };
    if (!(difference.kind === 'text' && allowedDifference(difference, allowed))) differences.push(difference);
    return;
  }
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
  for (const key of keys) compareNode(before[key], after[key], path ? `${path}.${key}` : key, differences, mode, surface, allowed);
}

function surfaceSnapshots(snapshot, mode) {
  return snapshot?.modes?.[mode]?.surfaces ?? snapshot?.surfaces ?? {};
}

export function compareVisualFixtureSnapshots(before, after, { allowedTextDifferences = [] } = {}) {
  const missingEvidence = [evidenceStatus(before, 'before'), evidenceStatus(after, 'after')].filter(Boolean);
  if (missingEvidence.length) return { available: false, passed: false, differences: missingEvidence };
  const modes = [...new Set([
    ...Object.keys(before?.modes ?? {}),
    ...Object.keys(after?.modes ?? {}),
    ...(before?.modes || after?.modes ? [] : [before?.mode ?? after?.mode ?? 'default'])
  ])].sort();
  const differences = [];
  for (const mode of modes) {
    const beforeSurfaces = surfaceSnapshots(before, mode);
    const afterSurfaces = surfaceSnapshots(after, mode);
    for (const surface of [...new Set([...Object.keys(beforeSurfaces), ...Object.keys(afterSurfaces)])].sort()) {
      compareNode(beforeSurfaces[surface], afterSurfaces[surface], '', differences, mode, surface, allowedTextDifferences);
    }
  }
  return { available: true, passed: differences.length === 0, differences };
}

export const compareVisualParity = compareVisualFixtureSnapshots;


test('compares frozen light and dark fixture state while allowing only named text differences', () => {
  const before = {
    evidence: { available: true, source: 'browser', viewport: { width: 1280, height: 900 } },
    modes: {
      light: { surfaces: { sidebar: { layout: { width: 260 }, style: { background: '#fff' }, labels: { title: 'Old' } } } },
      dark: { surfaces: { sidebar: { layout: { width: 260 }, style: { background: '#111' }, labels: { title: 'Old' } } } }
    }
  };
  const after = structuredClone(before);
  after.modes.light.surfaces.sidebar.labels.title = 'New';
  after.modes.dark.surfaces.sidebar.labels.title = 'New';
  const result = compareVisualFixtureSnapshots(before, after, {
    allowedTextDifferences: [
      { mode: 'light', surface: 'sidebar', path: 'labels.title', before: 'Old', after: 'New' },
      { mode: 'dark', surface: 'sidebar', path: 'labels.title', before: 'Old', after: 'New' }
    ]
  });
  assert.equal(result.available, true);
  assert.equal(result.passed, true);
  assert.deepEqual(result.differences, []);
});

test('rejects unapproved layout changes and reports missing browser evidence', () => {
  const before = {
    evidence: { available: true },
    modes: { light: { surfaces: { frame: { layout: { width: 320 } } } }, dark: { surfaces: { frame: { layout: { width: 320 } } } } }
  };
  const after = structuredClone(before);
  after.modes.light.surfaces.frame.layout.width = 321;
  const changed = compareVisualFixtureSnapshots(before, after);
  assert.equal(changed.available, true);
  assert.equal(changed.passed, false);
  assert.deepEqual(changed.differences, [{ mode: 'light', surface: 'frame', path: 'layout.width', before: 320, after: 321, kind: 'layout' }]);

  const missing = compareVisualFixtureSnapshots({ evidence: { available: false, reason: 'Chromium unavailable' } }, after);
  assert.equal(missing.available, false);
  assert.equal(missing.passed, false);
  assert.deepEqual(missing.differences, [{ kind: 'missing-evidence', side: 'before', reason: 'Chromium unavailable' }]);
});
