# Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan step by step. Steps use checkbox (`- [ ]`) syntax for tracking. Start Coding only after explicit user approval. Do not commit, merge, push, or publish unless separately requested.

**Goal:** Make the session summary's Changes section read one event-driven Forge panel snapshot, show only diff data, and remove all source/status/error explanatory text from the Changes UI.

**Architecture:** Keep the existing `SessionSummarySeat → SessionSummaryContent → useSummaryChanges → SummaryChangesSection` architecture. When `remote.forgePanel.follow` exists, consume its single Session stream and normalize `panel.local`; otherwise retain the existing `localDiff` path as a compatibility fallback. Render one aggregate diff-stat element and the existing file rows, with no source, PR, loading, unavailable, truncation, or error copy.

**Tech Stack:** Node.js ≥20, JavaScript, React-like `h()` rendering, Cordis services, DSH client/Froge optional remotes, `node:test`, Playwright browser fixtures.

## Global Constraints

- Restrict production changes to `src/session-summary.js`; test changes to `scripts/test-client.mjs`; documentation to `README.md`; regenerate `lib/client.js` only through `npm run build`.
- The Changes panel must not display visible text such as `工作树`, `当前分支`, `分支差异`, PR titles/states, loading/unavailable/error notices, truncation notices, or returned-total notices.
- Preserve existing functional labels that are not source hints: the section title `更改`, file paths, file status, diff numbers, and existing action-button labels.
- Use at most one Forge `follow` stream while the summary is mounted. Do not add timers, polling intervals, manual `refresh` calls, or a second `localDiff` read when `follow` is available.
- Keep the existing `localDiff` path only for hosts whose Forge remote does not expose `follow`.
- Do not render `changeRequests` metadata. The latest UI requirement is diff-only; PR titles, states, and source labels stay out of the visible layer.
- Worktree/branch context may be detected internally from `panel.checkout.checkout.linked`, but the result must never be rendered as text.
- Do not modify DSH, Forge, worktree packages, CSS, locale files, package metadata, or unrelated summary sections.
- If Forge is not mounted in the real profile, stop before Coding and update this plan; do not fabricate an alternative Git service under this plan.
- If a file outside the Changed Files Tracking table must be changed, stop and add a Plan Adjustment first.

## 1. Goal

### 本次修改目标

1. Replace the Changes section's direct `forgePanel.localDiff` read with a single optional `forgePanel.follow` subscription when available.
2. Normalize `ForgePanelState.local` into the existing summary file-row/statistics shape.
3. Use `checkout.linked` only as an internal source marker; never render source text.
4. Remove source labels, PR/change-request rows, truncation notices, returned-total notices, and review-error notices from the Changes section.
5. Emit only diff information: aggregate `+N / −M`, file rows, file paths, file statuses, and per-file `+N / −M`.
6. Preserve the existing `localDiff` fallback for hosts without `follow`.

### 不包含的内容

- No PR/change-request title, state, checks, review decision, or diff-stat row in the summary.
- No visible explanation of whether the data came from a worktree or a branch.
- No new loading, empty, unavailable, retry, or error text.
- No CSS redesign, icon changes, new locale keys, or visual parity work outside the Changes section.
- No changes to Outputs, Subagents, Sources, composer, summary trigger, or session lifecycle.
- No DSH/Forge host changes or new host Git service.
- No commit, merge, push, publish, or package release.

### 成功标准

- In a normal checkout and in a linked worktree, Changes displays only diff data.
- The visible Changes DOM contains no `工作树`, `当前分支`, `分支差异`, PR title/state, loading, unavailable, truncation, or error hint copy.
- With `follow` available, opening the summary creates one follow stream and makes zero `localDiff` calls.
- With `follow` unavailable, the current `localDiff` fallback still works.
- Session switch, connection reset, summary close, Forge capability removal, and component unmount abort the active stream and reject stale frames.
- `+0 / −0` renders when the host reports valid zero counts.
- `npm run build`, targeted summary tests, and full `npm test` pass; no lint/typecheck command exists in this repository.

## 2. Current Understanding

### 当前实现方式

- `src/body.js::watchCodexPresentation` enables the optional session summary component.
- `src/session-summary.js::mountCodexSessionSummary` registers locale, styles, and the `conversation.session.header.utilities` slot.
- `SessionSummarySeat` borrows the current visible main Session through `watchSessionSummaryScope`.
- `SessionSummaryContent` composes Outputs, Changes, Subagents, and Sources.
- `useSummaryChanges` currently:
  - reads optional `remote.forgePanel` and `sidebarRightTabs` capabilities;
  - computes the native local-review address;
  - subscribes to `summaryForgeRefreshSource` for durable session events;
  - calls `readForgeSummaryChanges(forgePanel, sessionId, signal)`, which calls:
    `localDiff(sessionId, { kind: 'branch', base: null, commits: null }, signal)`;
  - stores the one-shot result in local React state.
- `SummaryChangesSection` currently renders:
  - a visible `分支差异 · N 个文件` row;
  - aggregate stats;
  - truncation and returned-total notices;
  - up to three file rows;
  - review error/unavailable notices.
- Native navigation uses `sidebarRight.openResource('dsh-resource://forge-changes/<session>/local', { params: { path } })`.

### 已确认的 Forge 数据契约

- `remote.forgePanel.follow(sessionId, signal)` is a Session-scoped stream of `ForgePanelState`.
- `ForgePanelState.checkout` resolves to:
  - `pending`;
  - `none`;
  - `failed`;
  - `ready` with `{ root, branch, linked, commit }`.
- `ForgePanelState.local` is `{ base, files } | null`, where each file has:
  `path`, `additions`, `deletions`, `binary`.
- `local` is the host's branch-scope summary. It already uses the Session checkout and chooses the appropriate automatic base context:
  - a Session-created worktree uses its base commit;
  - a normal checkout uses the current branch's fork point;
  - working-tree and untracked changes are included.
- Therefore “worktree source” versus “current branch source” is a checkout-context distinction. It must not be implemented as an unsupported UI label or as an automatic switch to the `uncommitted` scope, which would lose committed worktree changes and diverge from native review.
- `ForgePanelState.changeRequests` exists but is intentionally not rendered in this plan.

### 调用链

```text
SessionSummarySeat
  └─ watchSessionSummaryScope
      └─ SessionSummaryContent
          ├─ useSummaryChanges
          │   ├─ [new primary] forgePanel.follow(sessionId, signal)
          │   │   └─ decodeForgeSummaryPanel(panel)
          │   └─ [fallback] summaryForgeRefreshSource + localDiff(branch)
          ├─ hasRenderableSummaryChanges
          └─ SummaryChangesSection
              ├─ section title "更改"
              ├─ aggregate stats in the heading action
              └─ file rows and native review links
```

### 已确认的影响范围

- The summary component already exposes `changesCapabilities` and the current scope lifetime; no new host service is needed.
- The native Forge review tab and `sidebarRightTabs` registry already exist.
- The active desktop profile does not explicitly list the Forge bundle. This is a capability gate, not a code invariant: before Coding, verify the real DSH runtime exposes `remote.forgePanel.follow`. If it does not, this plan cannot deliver visible Changes data and must be revised.

### 设计约束

- The design site and actual Codex source align on compact summary rows using roughly 14/20 text, 12px secondary metadata, 30px minimum rows, tabular diff numbers, and restrained surfaces.
- No new visible source description is permitted. The section title and data/control labels are the only visible copy.
- No new SVG is needed; existing `Icon` names may be reused for file rows.

## 3. Implementation Steps

### Step 1: Add failing regression tests and verify the Forge capability gate

#### Target

- File: `scripts/test-client.mjs`
- Test helpers/functions:
  - a new pure decoder test around the existing summary Forge unit tests;
  - a new opt-in live-stream browser fixture in `summaryBrowser`;
  - assertions over the Changes region's visible text and native calls.
- Runtime gate: installed DSH with Forge bundle enabled.

#### Current Behavior

- Existing tests cover only `localDiff` envelope handling, native local-review navigation, and the old visible `分支差异 · N 个文件` labels.
- No test starts a `follow` stream, proves that `localDiff` is not called when `follow` exists, or asserts that source hints are absent.

#### Change

- [ ] Add unit tests for the planned `decodeForgeSummaryPanel` and `summaryForgePanelSource` functions.
- [ ] Add a browser fixture option `liveForge` that supplies `forgePanel.follow` as an async iterable and exposes:
  - `window.forgeFollowCalls`;
  - `window.forgeFollowSignals`;
  - a `window.pushSummaryPanel(state)` control.
- [ ] Add a browser test that asserts the Changes region:
  - shows diff stats and file rows;
  - contains no `工作树`, `当前分支`, `分支差异`, PR title/state, loading, unavailable, truncation, or error hint copy;
  - invokes `follow` once;
  - makes zero `localDiff` calls;
  - opens the expected local-review address only on a file-row click.
- [ ] Add a browser test that closes the summary or switches Session and asserts the follow signal was aborted.
- [ ] Before implementing production code, run the new tests and confirm they fail for the missing decoder/follow behavior, not for fixture syntax errors.

Use this shape for the panel fixtures:

```js
const branchPanel = {
  checkout: {
    state: 'ready',
    checkout: { root: 'D:/repo', branch: 'main', linked: false, commit: 'abc1234' }
  },
  local: {
    base: 'origin/main',
    files: [{ path: 'src/a.js', additions: 2, deletions: 1, binary: false }]
  }
};
const worktreePanel = {
  ...branchPanel,
  checkout: {
    state: 'ready',
    checkout: { root: 'D:/repo/.agents/worktrees/session-a', branch: 'dsh-session-a', linked: true, commit: 'def5678' }
  }
};
```

Use these test names:

```text
summary panel decoder selects branch and worktree sources internally
summary panel decodes only host-reported diff data
summary panel live Forge source starts one follow stream and skips localDiff
summary panel live source aborts on summary close and session switch
```

#### Reason

The current tests explicitly encode the labels and notices that the new requirement removes. New red tests prevent the implementation from reintroducing source text or duplicate Git reads.

#### Risk

- Adding `follow` to the shared fixture by default would break all legacy `localDiff` tests. Make it opt-in.
- Async generator cleanup can leave pending promises; the fixture must abort/resolve waiters when the signal aborts.

#### Verification

Run the new targeted tests before production changes and record the expected failures. Then verify the real DSH profile includes Forge:

```bash
rg -n "experimental-forge|client-ui-forge" /c/Users/guojl/.dsh/profiles/desktop/cordis.patch.yml /c/Users/guojl/.dsh/profiles/desktop/package.json
```

Expected for the current profile: no explicit Forge activation is printed. Before Coding, the user must confirm Forge is enabled in the running DSH or update the plan. This is a hard prerequisite, not a fallback.

### Step 2: Add the Forge panel decoder and internal source marker

#### Target

- File: `src/session-summary.js`
- New pure functions:
  - `summaryForgePanelSource(checkout)`;
  - `decodeForgeSummaryPanel(panel)`.
- Existing helpers to reuse:
  - `summaryRecord`;
  - `summaryText`;
  - `summaryChangeCount`.

#### Current Behavior

- `readForgeSummaryChanges` decodes a full `ForgeLocalDiff` envelope from `localDiff` and this result is the only normalized Changes shape.
- No code reads `checkout.linked` or `panel.local`.

#### Change

- [ ] Add `summaryForgePanelSource(checkout)`:
  - return `null` unless `checkout.state === 'ready'` and `typeof checkout.checkout?.linked === 'boolean'`;
  - return `'worktree'` for `linked: true`;
  - return `'branch'` for `linked: false`.
- [ ] Add `decodeForgeSummaryPanel(panel)` returning:
  - `{ state: 'pending', source: null, data: null }` for checkout `pending`;
  - `{ state: 'unavailable', source: null, data: null }` for checkout `none`/`failed`;
  - `null` for malformed panel/checkout shape;
  - `{ state: 'ready', source, data: null }` when `local` is `null`;
  - `{ state: 'ready', source, data }` when `local` is valid.
- [ ] Validate `local.base` as non-empty text and `local.files` as an array.
- [ ] Validate every file:
  - `path` is non-empty text and contains no NUL;
  - `additions` and `deletions` are non-negative safe integers;
  - `binary` is boolean.
- [ ] Normalize each file to the existing row shape:
  - `index`;
  - `path`;
  - `display: path`;
  - `added: additions`;
  - `deleted: deletions`;
  - `binary`.
- [ ] Sum `added` and `deleted` with safe-integer checks. Reject the whole panel if any field or sum is invalid.
- [ ] Set `total` to `files.length`; do not invent omitted counts, statuses, or PR data.
- [ ] Do not read or return `changeRequests`.
- [ ] Keep `source` internal. Do not add it to rendered copy, visible attributes, titles, or aria labels.

Expected implementation shape:

```js
function summaryForgePanelSource(checkout) {
  if (!summaryRecord(checkout) || checkout.state !== 'ready' ||
      typeof checkout.checkout?.linked !== 'boolean') return null;
  return checkout.checkout.linked ? 'worktree' : 'branch';
}

function decodeForgeSummaryPanel(panel) {
  if (!summaryRecord(panel) || !summaryRecord(panel.checkout)) return null;
  const state = summaryForgePanelSource(panel.checkout);
  if (panel.checkout.state === 'pending') return { state: 'pending', source: null, data: null };
  if (state === null) {
    return panel.checkout.state === 'none' || panel.checkout.state === 'failed'
      ? { state: 'unavailable', source: null, data: null }
      : null;
  }
  const local = panel.local;
  if (local === null) return { state: 'ready', source: state, data: null };
  if (!summaryRecord(local) || !summaryText(local.base) || !Array.isArray(local.files)) return null;
  const files = [];
  let added = 0, deleted = 0;
  for (const [index, file] of local.files.entries()) {
    if (!summaryRecord(file) || !summaryText(file.path) || file.path.includes('\0') ||
        !summaryChangeCount(file.additions) || !summaryChangeCount(file.deletions) ||
        typeof file.binary !== 'boolean' ||
        !Number.isSafeInteger(added + file.additions) ||
        !Number.isSafeInteger(deleted + file.deletions)) return null;
    added += file.additions;
    deleted += file.deletions;
    files.push({
      index,
      path: file.path,
      display: file.path,
      added: file.additions,
      deleted: file.deletions,
      binary: file.binary
    });
  }
  return {
    state: 'ready',
    source: state,
    data: { base: local.base, files, total: files.length, added, deleted }
  };
}
```

#### Reason

This creates one normalized source of truth for diff data and keeps worktree/branch context out of the visible UI while still making the context decision from the host's checkout facts.

#### Risk

- `panel.local` lists at most `maxUntrackedFiles`; it does not expose `omitted` or exact untracked totals. Do not claim more than the host returned.
- If the host adds fields or changes validation, reject malformed content rather than render partial data.

#### Verification

- Run the new decoder tests.
- Assert both branch and linked-worktree fixtures decode to the same UI-facing `data` shape, while `result.source` differs only internally.
- Assert null local data does not become `total: 0`.
- Assert invalid sums and malformed files return `null`.

### Step 3: Consume one Forge follow stream and preserve the legacy fallback

#### Target

- File: `src/session-summary.js`
- Function: `useSummaryChanges`
- Reused helpers:
  - `isCurrentSummaryChange`;
  - `summaryForgeRefreshSource`;
  - `readForgeSummaryChanges`;
  - `summaryChangeReviewAddress`;
  - `summaryChangeReviewType`.

#### Current Behavior

- `useSummaryChanges` always subscribes to the durable refresh source and issues a one-shot `localDiff` request.
- There is no stream state and no way for the summary to receive the host's current `checkout` and `local` snapshot.

#### Change

- [ ] Compute `follow = forge?.remote?.follow` and `followAvailable = typeof follow === 'function'`.
- [ ] When `followAvailable` is true, make the refresh source `SUMMARY_ABSENT`; do not subscribe to `scope.binding.eventSource`.
- [ ] Add a panel request only when `canRead` and `followAvailable`.
- [ ] Add `panelLoaded` state and an effect that:
  - creates one `AbortController`;
  - wires `scope.signal` and `forge.signal` to abort it;
  - iterates `forge.remote.follow(scope.sessionId, controller.signal)`;
  - checks `isCurrentSummaryChange(capabilities, panelRequest)` after every frame;
  - decodes each frame with `decodeForgeSummaryPanel`;
  - stores `{ request: panelRequest, result: decoded ?? { state: 'unavailable', source: null, data: null } }`;
  - aborts and removes listeners on cleanup.
- [ ] When `followAvailable` is false, keep the current `localDiff` effect and request shape unchanged.
- [ ] Never run both paths for the same capability generation.
- [ ] Return `result` from the live state when `followAvailable`, otherwise from the legacy state.
- [ ] Keep the existing `reviewType` gate; data is only read when an openable native local-review tab is available.
- [ ] Do not call `forge.remote.refresh`, `setInterval`, `setTimeout`, or any retry loop.

Effect shape:

```js
const [panelLoaded, setPanelLoaded] = useState(null);
useEffect(() => {
  if (!panelRequest || !followAvailable) return;
  const controller = new AbortController();
  const abort = () => controller.abort();
  const signals = [scope.signal, panelRequest.forge.signal];
  for (const signal of signals) signal.addEventListener('abort', abort, { once: true });
  void (async () => {
    try {
      for await (const panel of panelRequest.forge.remote.follow(scope.sessionId, controller.signal)) {
        if (controller.signal.aborted || !isCurrentSummaryChange(capabilities, panelRequest)) return;
        const result = decodeForgeSummaryPanel(panel) ??
          { state: 'unavailable', source: null, data: null };
        setPanelLoaded({ request: panelRequest, result });
      }
    } catch {
      // The scope/capability lifecycle owns visibility; no user-facing error copy is allowed.
    }
  })();
  return () => {
    abort();
    for (const signal of signals) signal.removeEventListener('abort', abort);
  };
}, [panelRequest, followAvailable, scope, capabilities]);
```

#### Reason

One host-owned stream provides fresh checkout/diff state without the plugin starting another Git read on every durable event. The fallback preserves compatibility for older Forge contributions.

#### Risk

- A runtime stream failure does not automatically fall back to `localDiff`; doing so could start a second Git read and mix stale data. The section remains hidden until the scope resets or the stream recovers.
- A late frame after Session switch must be dropped by both the abort check and `isCurrentSummaryChange`.

#### Verification

- Browser test with `liveForge`: exactly one `followCall`, zero `localDiff` calls, expected visible stats.
- Emit a second `panel.local` frame and verify UI updates.
- Close the summary, switch Session, trigger reset, and remove `forgeCapability`; verify the stream signal is aborted and no later frame renders.
- Legacy browser tests without `follow` still exercise `localDiff` and pass.
- Unit-test malformed frame behavior by asserting the Changes section disappears rather than retaining stale stats.

### Step 4: Render only diff data in the Changes section

#### Target

- File: `src/session-summary.js`
- Functions/components:
  - `summaryChangeStats`;
  - `hasRenderableSummaryChanges`;
  - `SummaryChangesSection`.
- Existing file-row rendering and native review navigation stay in place.

#### Current Behavior

- `hasRenderableSummaryChanges` requires `result.data.total > 0`.
- `SummaryChangesSection` renders a visible source line using `t('changesFiles')`, truncation copy, returned-total copy, and review feedback copy.
- `summaryChangeStats` hides valid `+0 / −0` values.

#### Change

- [ ] Add a data-presence predicate that allows rendering when:
  - `result.state === 'ready'`;
  - `result.data` exists;
  - `data.files.length > 0`, or both aggregate `added` and `deleted` are valid counts.
- [ ] Keep the existing `forge`, `request`, `reviewType`, and scope-current guards.
- [ ] Change the section call to pass only the aggregate stats in the heading action:
  `summarySection(t, 'changes', stats, ...rows, more)`.
- [ ] Delete the `changesFiles` label row entirely.
- [ ] Delete the truncation notice and returned-total row from visible output.
- [ ] Delete the review feedback state and `reviewNotice` rendering. A failed native open remains silent and must not add text.
- [ ] Do not render `changeRequests`; no PR title, state, count, or row.
- [ ] Preserve file rows:
  - file icon;
  - display path;
  - available status meta;
  - per-file `summaryChangeStats`.
- [ ] Preserve the existing `reviewMoreChanges` action only when there are more than three returned files and a native tab exists. This is an action label, not a new source/status hint.
- [ ] Preserve `rememberFocus`, `aria-label`, stale-file identity checks, and native local-review path navigation.
- [ ] Fix `summaryChangeStats` with explicit known-count booleans so `0` is displayed:

```js
const addedKnown = summaryChangeCount(row.added);
const deletedKnown = summaryChangeCount(row.deleted);
if (!addedKnown && !deletedKnown) return null;
const title = [
  addedKnown && '+' + row.added,
  deletedKnown && '−' + row.deleted
].filter(Boolean).join(' / ');
return h('span', { className: 'dsc-summary-meta dsc-summary-change-stats', title },
  addedKnown && h('span', { className: 'dsc-summary-change-add' }, '+' + row.added),
  deletedKnown && h('span', { className: 'dsc-summary-change-del' }, '−' + row.deleted));
```

- [ ] Keep the section's `aria-label` as `t('changes')`; accessible names are not visible hints.
- [ ] If `stats` is `null`, render no heading action and still render available file rows.
- [ ] Do not add `data-source`, title, description, or hidden textual source attributes.
- [ ] Update all existing Forge UI tests that currently locate `分支差异 · N 个文件`, truncation text, returned totals, or feedback notices.

#### Reason

This is the direct implementation of the user's latest UI correction: the Changes section must contain only difference data, not source or status explanations.

#### Risk

- Removing the visible source line changes selectors used in several browser tests; update tests and layout assertions together.
- `panel.local` does not expose per-file status. File rows must omit status rather than fabricate `已修改`.
- Removing error notices means a failed native open has no visible recovery copy. This is intentional under the no-text-hint rule.
- The aggregate stats now live in the section heading action; verify narrow-width wrapping and alignment in both themes.

#### Verification

- Targeted browser test: section `更改` shows aggregate stats and file rows; its visible text does not match:
  `工作树|当前分支|分支差异|变更请求|PR #|无法打开|不可用|已返回|另有|加载`.
- File-row click still calls `sidebarRight.openResource` with:
  `dsh-resource://forge-changes/<session>/local` and `{ params: { path } }`.
- Test both a normal branch panel and a linked-worktree panel; rendered structure and copy must be identical, while data may differ.
- Test a panel with `local: null`: no section, no text placeholder.
- Test `+0 / −0` rendering.
- Test narrow width and dark mode for path truncation and stats wrapping.

### Step 5: Update documentation, rebuild, and run full regression

#### Target

- File: `README.md`
- Generated file: `lib/client.js`
- Full regression: `scripts/test-client.mjs`, repository test suite.

#### Current Behavior

- README says Changes shows the current Session's branch diff and describes native review behavior.
- `lib/client.js` is generated from source and must be rebuilt after the implementation.

#### Change

- [ ] Update the README summary paragraph to say:
  - Changes reads the current Forge checkout diff through one host stream;
  - the plugin does not poll or start a second Git read when the stream exists;
  - no source label, PR status text, loading copy, or error hint is rendered in the Changes section;
  - `localDiff` remains a compatibility fallback.
- [ ] Do not add locale keys or UI copy about worktree/branch/PR sources.
- [ ] Run `npm run build`; confirm only expected generated artifacts changed.
- [ ] Update the Changed Files Tracking table after each production/test/docs modification.
- [ ] Run targeted summary tests, then full tests.
- [ ] Record any test infrastructure-only change separately from product behavior.

#### Reason

Documentation must match the silent diff-only UI and preserve the existing build/release workflow.

#### Risk

- Rebuilding may include unrelated existing source changes if the working tree is not clean. Check `git status` before build and do not include unrelated generated changes.
- Full tests may be slow or environment-dependent; do not claim completion without recorded output.

#### Verification

- `node --check src/session-summary.js`
- `npm run build`
- Targeted summary tests
- Full `npm test`
- `git diff --check`
- Manual DSH smoke test with Forge enabled and both a branch checkout and a linked worktree.

## 4. Changed Files Tracking

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-11-codex-session-summary-diff-source-implementation-plan.md` | Add | Formal execution plan plus final actual tracking and execution log. |
| `src/session-summary.js` | Modify | Added Forge panel decoder/internal source marker, one live `follow` subscription with legacy fallback and stale-result clearing on stream exit, diff-only Changes rendering, zero-count diff stats, and files-only section visibility. |
| `scripts/test-client.mjs` | Modify | Added panel decoder/live stream/abort/no-text/stale-exit tests, a live `follow` fixture, zero-count and reset coverage, and updated legacy Forge UI expectations. |
| `README.md` | Modify | Documented the Forge event-driven diff source and diff-only/no-hint summary behavior. |
| `lib/client.js` | Modify | Regenerated client bundle from the modified source and locale inputs. |

## 5. Verification Checklist

### Main Flow

- [x] Normal checkout renders aggregate diff stats and file rows, with no source text.
- [x] Linked-worktree Session renders the same structure from its current checkout diff, with no source text.
- [x] With `follow` available, exactly one stream opens and no `localDiff` call occurs.
- [x] A second `follow` frame updates the visible diff without reconnecting.
- [x] File-row click opens the current Session's native local review path.

### Related Flow

- [x] Changes and Outputs with the same path remain independent.
- [x] Outputs, Subagents, and Sources continue to render and navigate.
- [x] Summary close, Session switch, connection reset, Forge removal, and component unmount abort the active stream.
- [x] Normal stream completion or rejection hides the last ready diff instead of leaving stale stats visible.
- [x] Late frames are rejected by the Session/scope/capability checks and aborted streams.
- [x] Hosts without `follow` continue to use the legacy `localDiff` fallback.
- [x] Native tab unavailability produces no visible error copy and no dead interaction.

### Edge Cases

- [x] Checkout `pending`, `none`, and `failed` do not produce text or fake diff data.
- [x] `local: null` produces no Changes section.
- [x] Omitted-only or empty file lists stay hidden rather than showing a text-only total.
- [x] `+0 / −0` is visible for valid zero counts.
- [x] Malformed panel, file, sum, or binary flag is rejected without stale data.
- [x] Long paths, large safe counters, narrow panels, and dark mode do not overflow.
- [x] Visible Changes DOM contains no source/PR/loading/error hint strings.

### Test

- [x] `node --check src/session-summary.js`
- [x] Build before browser tests:
  ```bash
  npm run build
  ```
- [x] Targeted tests:
  ```bash
  export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
  export DSC_PLAYWRIGHT_PATH='C:/Users/guojl/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'
  export DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
  node --test --test-name-pattern='summary Forge|summary panel|summary changes' scripts/test-client.mjs
  ```
- [x] Full test suite:
  ```bash
  export DSC_BROWSER_CHANNEL='chrome'
  npm test
  ```
  Result: `661/661` pass on the integrated main+feature tree, `0` failures, `0` skipped.
- [x] Generated `lib/client.js` contains the new panel/follow logic and the renderer no longer renders the removed source/notice copy.

### Build

- [x] `npm run build`
- [x] `node --check lib/client.js`
- [x] `git diff --check`

### Lint

- [x] `package.json` has no lint script. Recorded `NOT CONFIGURED`; no unapproved linter was substituted.

### Typecheck

- [x] `package.json` has no typecheck script. Recorded `NOT CONFIGURED`.

### Manual DSH Verification

- [ ] Enable/confirm the Forge bundle in the real DSH profile.
- [ ] Open a normal-checkout Session summary: only diff stats/file rows are visible.
- [ ] Open a linked-worktree Session summary: only diff stats/file rows are visible.
- [ ] Edit a file and confirm a new host frame updates the diff without a `localDiff` request.
- [ ] Close the summary, switch Sessions, and confirm no follow stream remains active.
- [ ] Inspect the Changes DOM/screenshot for absence of `工作树`, `当前分支`, `分支差异`, PR/status text, loading/unavailable/error copy, truncation copy, and returned-total copy.

Manual DSH smoke test is not marked complete: the active desktop profile does not explicitly list the Forge bundle. The installed DSH ASAR contract and browser fixtures were verified, but the mounted runtime capability remains a deployment prerequisite.

## 6. Plan Adjustment

- Original detail: aggregate stats were to live in the section-heading action, and omitted-only aggregate data could still render a stats-only section.
- Discovery: at a 260px viewport, heading statistics forced the summary panel to exceed its client width; omitted-only rows produced a text-like empty section without a file diff.
- Adjustment: aggregate stats now use a normal flex row with an empty flexible label, and `hasRenderableSummaryChanges` requires at least one returned file.
- Scope impact: none beyond the already listed `src/session-summary.js` and `scripts/test-client.mjs`. No CSS or additional production file was changed.
- Added verification: `+0 / −0`, omitted-only hiding, connection reset abort/reconnect, and narrow/dark panel geometry.

## 7. Execution Log

### Step 1 Completed

Modified:
- `scripts/test-client.mjs`

Changes:
- Added failing decoder/context tests, an opt-in live `follow` fixture, a no-text/one-follow test, and a close/removal/reset/session-switch abort test.

Verification:
- Decoder tests failed because the adapter did not exist.
- Live test timed out awaiting Changes, confirming the missing follow path rather than a fixture syntax error.

### Step 2 Completed

Modified:
- `src/session-summary.js`

Changes:
- Added `summaryForgePanelSource` and `decodeForgeSummaryPanel`.
- Validated checkout/local/file fields and safe aggregate sums.
- Kept source context internal; ignored `changeRequests` rendering.

Verification:
- `npm run build`
- Decoder/context/malformed tests: `3/3` pass.

### Step 3 Completed

Modified:
- `src/session-summary.js`

Changes:
- `useSummaryChanges` now prefers one Forge `follow` stream and skips the durable refresh source and `localDiff` on that path.
- Preserved the legacy `localDiff` path when `follow` is absent.
- Wired scope, Forge, close, reset, removal, and Session-switch cancellation.

Verification:
- Live follow test reaches host diff data and records one follow stream, zero `localDiff` calls.
- Close/removal/reset/switch test passes and observes aborted prior signals.

### Step 4 Completed

Modified:
- `src/session-summary.js`
- `scripts/test-client.mjs`

Changes:
- Removed visible source, PR/status, truncation, returned-total, and review-error copy from Changes.
- Added a data-only aggregate stats row and preserved file rows/native review.
- Fixed valid zero counts and hid omitted-only/empty output.
- Updated all existing Forge/summary UI expectations.

Verification:
- Full summary test group: `49/49` pass.
- Narrow/dark long-counter layout test passes after moving stats out of the heading action.
- No visible source/hint text assertions pass.

### Step 5 Completed

Modified:
- `README.md`
- `lib/client.js`
- this implementation plan

Changes:
- Documented the diff-only behavior and event-driven source.
- Rebuilt the generated client.
- Recorded actual file tracking, verification evidence, and the one in-scope plan adjustment.

Verification:
- `node --check src/session-summary.js`
- `npm run build`
- `node --check lib/client.js`
- `git diff --check`
- Full suite: `661/661` pass on the integrated main+feature tree, `0` failures, `0` skipped.
- Lint/typecheck: `NOT CONFIGURED`.
- Manual DSH Forge smoke test remains unchecked because the active profile does not explicitly enable the Forge bundle.

### Review Follow-up Completed

Modified:
- `src/session-summary.js`
- `scripts/test-client.mjs`
- `lib/client.js`
- this implementation plan

Changes:
- Addressed the reviewer's important lifecycle finding: after a live follow stream exits normally or rejects while the request is still current, clear `panelLoaded` to an unavailable result so a previously ready diff cannot remain visible.
- Added a live regression test that observes a ready diff, ends the stream, resets the Summary to start a second stream, rejects that stream, and asserts Changes detaches in both cases.

Verification:
- `node --check src/session-summary.js`
- `node --check lib/client.js`
- Live follow tests: `3/3` pass.
- Summary test group: `49/49` pass.
- Full suite: `661/661` pass on the integrated main+feature tree, `0` failures, `0` skipped.
- Reviewer residual risk remains: the active DSH profile does not explicitly enable Forge, so the real mounted-runtime smoke test is still pending.

### Main Integration Completed

Modified:
- `lib/client.js`
- this implementation plan

Changes:
- Integrated latest `main` (notification read-all/retention work) into the feature branch with a merge commit.
- Rebuilt `lib/client.js` from the combined source instead of trusting the generated conflict auto-merge.
- Recorded the integrated-tree verification result.

Verification:
- Merge completed without conflicts.
- `npm run build`
- `node --check src/session-summary.js`
- `node --check lib/client.js`
- `git diff --check`
- Full integrated suite: `661/661` pass, `0` failures, `0` skipped.
