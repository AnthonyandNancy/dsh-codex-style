# Implementation Plan

- **主题：** Codex 风格的活动会话归档确认
- **状态：** 在 `codex/active-session-archive-confirmation` 工作树完成实现和自动回归，并按获批修订与当前分支的归档设置整合。原版 Codex 与 DSH 桌面端同条件对照仍未验证。
- **基线：** 内层仓库 `dsh-codex-style/`，`codex/codex-design-five-fixes` @ `9dc4945`，插件 `0.5.5`；主线调查对照 `37b5c0e`。下文路径均相对于内层仓库。
- **执行方式：** 使用 Superpowers `executing-plans` 依序执行；行为和资产改动走 `test-driven-development`。
- **架构 / 技术栈：** DSH/Cordis 公共 API、React `h()` / portal、现有快照和 `shell.overlay`、局部 CSS、Node.js ≥20、现有 `node:test` / Playwright 夹具。用宿主的结构化拒绝触发插件确认，不新建宿主能力。

## 1. Goal

**目标：** 从 Codex Style 侧栏归档仍有工作的会话时，改为显示与 Codex Desktop 单会话弹窗对照的确认框，而不是透出 `workspace/session-active` 原始拒绝。

**成功标准：**

- [x] 行尾、右键和该菜单的键盘入口共用一个归档动作。闲置会话只发一次普通请求，不弹窗；活动会话只在收到目标匹配的结构化拒绝后弹窗。取消、×、Esc、点击遮罩不发第二次请求。确认仅对原 `sessionId` 提交一次 `{ stopActivity: true }`。若拒绝返回时已有模态打开，保持现有弹窗的焦点与键盘所有权，待其关闭后再展示仍有效的归档请求。
- [x] 仅在归档成功后沿用「已归档 / 撤销」；不伪造宿主快照、不乐观移除行、不用「撤销」承诺恢复工作、任务或置顶。普通归档失败仍走原来的行内反馈，确认后失败有独立可见提示。
- [ ] 在相同语言、窗口、缩放、主题下对照原版：紧凑面板、材质、间距、×、按钮顺序和状态、初始焦点及关闭时机一致。`2` 明列 DSH 专属文案差异；没有运行态画面，不能宣称 1:1 已达成。
- [ ] 重复操作、重排、折叠、其它入口先归档、连接重置或作用域卸载不会重发、串目标、误推成功通知；迟到回调不得再触碰焦点。宿主已有全局归档快捷键及其它弹层无回归。

**不包含：** 改宿主/Gateway/Remote schema、原生快捷键和原生归档弹窗、项目批量归档或移除、恢复插件/设置入口、停止提供方语义、排序/过滤/运行指示器、已有共享模态或主题、依赖/最低宿主版本/发布配置、安装到日常 profile、提交或推送。执行时只改 `4` 白名单；若后续发现额外文件、行为契约变化或范围扩大，先暂停并报告；确认后才更新 `Plan Adjustment` 并继续。

## 2. Current Understanding

- **插件链路。** `src/client.js:971` 的 `toggleArchive` 接行尾 `ThreadAction`（约 `1075`）与会话 `Popover` 菜单（约 `1233`，右键、`Shift+F10`、菜单键打开）。调用 `uiWorkspace.archiveSession(id)` 后检查 `result?.ok === false`；通用 `run/ErrorLine` 捕获异常。已归档分支和点击已归档行都走 `unarchiveSession`。`src/chrome.js:341–345` 将作用域状态传给 `makeWorkspaceTree`；`src/client.js:1712–1715` 将既有 `ArchiveNotice` 单独注册到 `shell.overlay`，其 6 秒停留、1 秒淡出和撤销不变。调查阶段在内存夹具复现了：`subagent` 拒绝、一次普通 RPC、原始错误、无确认。
- **数据与消费者。** `ctx.workspaces.list.getSnapshot().archivedSessionIds`、`pinnedSessionIds` 是归档和置顶的权威快照；项目、最近、搜索、归档筛选和手动排序消费它。`ctx.sessions.list` 提供会话身份及标题；`ctx.uiSession.sessionStatus` 只供运行圈、等待、完成呈现，不能预测归档准入。折叠预览和项目切换可能隐藏或卸载侧栏；请求应由同一插件作用域拥有，而不是某行或某个菜单持有。
- **宿主契约。** DSH `0.2.2-rc.5` 实机打包代码和 `0.2.0-rc.2` / `0.2.1-rc.2` 本地发行包均提供 `archiveSession(id, { stopActivity?: boolean }): Promise<void>` 与结构化拒绝；原生 action 自己管理确认 store、通知和快捷键，不借其私有注入。参考源码 `dsh-ref-0.2.2/packages/client/ui-workspace/src/client/index.ts:194–223,389–393`、`navigation.ts:382–388`。拒绝类型是 `WorkspaceArchiveError.rpcError`，`code` 为 `workspace/session-active`，`details` 带 `sessionId` 与非空 `activity`。兼容原代码处理的 `{ ok: false, error }` 形态，不用错误文本、`instanceof` 或函数参数个数识别协议。当前主会话在成功后由 `uiWorkspace` 自己清除；插件不补导航。
- **宿主实际顺序。** 参考 `packages/workspace/workspace/src/index.ts:365–409,482–489` 与实机包一致：默认请求拒绝活动时不写；显式同意后先写归档集合并移除置顶，再派发停止；不等活动完全结束，提供方异常只记录、不回滚。已归档 ID 不再停止；撤销只去掉归档标志。支持的 provider 有 `turn`、`subagent`、`job`、`schedule`，也允许宿主扩展种类。已查 `packages/schedule/schedule/src/index.ts`：会话定时任务可能被移除而非暂停。确认针对会话当前工作，不是最初的活动 ID 列表；API 不支持原子校验某个活动版本，不增预查或手工逐项停止。
- **1:1 证据。** [设计站](https://codex-design.beacon.host/?utm_source=chatgpt.com#cards)、[设计规范](https://codex-design.beacon.host/design.md)、[CSS](https://codex-design.beacon.host/codex-design.css)、[审计](https://codex-design.beacon.host/audit/#dialog) 用于校准共同设计语言；600 px 的 Sites 条款样例不是归档框。本机 Codex Desktop Windows 包版本 `26.1120.6357.0`，`app.asar` 内部版本 `26.1120.50957`：单会话 `948973.ab8f9e03bc.js`（`nu0B`）、侧栏入口 `364303.2eba5f3e06.js`、框体 `366996.9782070574.js`、样式 `11e3c10d5807.css` / `4ff0598cbb79.css` 和简中 locale。静态证据：`compact` 420 px、≤92vw、默认圆角 16 px、内距 20 px；标题 18/28 px，标题与正文间隔 4 px，右对齐操作间距 12 px；半像素边、90% 提升面、24 px 面板背后模糊、轻遮罩 `#0002`；没有标题图标，右上 ×，左「取消」右「停止并归档」。确认初始焦点在危险操作，确认先关闭再交给执行方。具体覆写后的色值、按钮焦点环和过渡以运行态为准。
- **文案与素材的审批边界。** 原版普通活动简中为「停止并归档此聊天？」「归档会停止所有正在进行的工作。你可以稍后在设置中恢复该聊天。」「取消」「停止并归档」。DSH 默认没有独立归档设置页，保留原标题、按钮和停止说明；恢复指引固定指向本插件已有的「显示已归档对话」；合并版入口已迁到「自定义 → 插件 → DSH Codex Style → 设置」，不依赖可选第三方设置页。仅定时任务用原版「归档聊天并移除已安排的任务？」/「归档并移除」；混合活动说明两种后果，多项任务不得冒称一项。简中和英文随现有 `ctx.locale`；不新增翻译框架。设计站 [× 资源](https://codex-design.beacon.host/icons-real.json) 的 21×21 网格和形状与桌面一致；按现有 `THIRD_PARTY_NOTICES.md` 不分发官方图标的约定，用它核对项目自绘 × 的形状和投影尺寸，不复制其未核实可再分发的原始路径。仍用原版实测像素验收，不凭这一静态比对判定通过；无需 Firefox。
- **白名单分工。** `src/client.js` 负责流程与组件；`src/chrome.js` 仅传递归档动作；`src/style.css` 与 `assets/icons.json` 负责此框的样式和 ×；`scripts/test-sidebar-recents.mjs`、`scripts/test-client.mjs` 复用 VM 和浏览器夹具；`scripts/test-icon-assets.mjs` 的固定资产数是最新基线下新增一枚图标的直接消费者。`lib/client.js` 由既有构建唯一预期产生内容差异；其它 `lib/*` 不在修改范围。

## 3. Implementation Steps

**开工前（获批后才做）：** 核对 `git status --porcelain=v1 -b`、`git rev-parse --short HEAD` 和重叠改动；复核侧栏「显示已归档对话」在执行基线是否仍可用，若已被其它归档改动替换，先记录文案影响并走 Plan Adjustment。本计划不实施独立的归档设置变更。需隔离工作树时在执行时用 `using-git-worktrees`。首次依赖安装用 `npm ci`，不改锁文件。用一次性会话采集原版浅／深色、普通活动／定时任务对照；记录应用版本、系统 DPI/缩放、应用缩放、语言及可视区像素尺寸。没有拟批准环境或拿不到运行态对照，先记录未验证，不用日常会话制造活动或归档。所有 JS/CSS 变更以现有 bundle 夹具验证；不为通过测试新增公开产品接口。

### Step 1 — 先锁住现有失败路径（Red）

#### Target
`scripts/test-sidebar-recents.mjs`：`fixture(input)`、`rows/all` 与归档用例，读取当前 `lib/client.js`。

#### Current Behavior
夹具已能覆盖列表及宿主快照，`uiWorkspace` 可注入；没有观测待确认请求，也没有归档重试的针对性断言。

#### Change
- [x] 在 VM 临时的 `module.exports.fixture` 暴露 `createArchiveNotice` 及 `createArchiveFlow: typeof createArchiveFlow === 'function' ? createArchiveFlow : null`，不更改实际产品 export。允许 `input?.archivePrimitives` 覆盖宿主原语（默认测试 stub `{ useModalLayer() {}, Toast() {} }`）。把原先空的通知 mock 换为真实 `createArchiveNotice(id => ctx.uiWorkspace.unarchiveSession(id))`；同一夹具构造 `archive = createArchiveFlow?.(ctx, notice)`，向 `makeWorkspaceTree` 传 `archive ?? notice`，并从 fixture 返回 `archive, notice`。该兼容分支只用于让红测在旧 bundle 跑到行为断言，Step 2 变绿后删除，正式测试始终加载真实流程。
- [x] 增加以下首个回归用例。`rpcError` 模拟运输层的结构而不是以字符串制造“活动”。

```js
const archiveRefusal = (id, activity = [{ kind: 'subagent', items: [{ id: 'child' }] }]) =>
  Object.assign(new Error('workspace session archive failed'), {
    name: 'WorkspaceArchiveError',
    rpcError: { code: 'workspace/session-active', details: { sessionId: id, activity } }
  });
const archiveButton = (tree, id, label = '归档聊天') => all(
  rows(tree).find(n => n.props.key === id), n => n.props.label === label
)[0];
const archiveErrors = tree =>
  all(tree, n => n.type?.name === 'ErrorLine').map(n => n.props.text).filter(Boolean);

test('archive: active subagent without a spinner waits for consent', async () => {
  const calls = [];
  const f = await fixture({ uiWorkspace: { async archiveSession(...args) {
    calls.push(args);
    throw archiveRefusal('a');
  } } });
  await archiveButton(f.render(), 'a').props.onClick();
  await settle();
  assert.deepEqual(calls, [['a']]);
  assert.deepEqual(archiveErrors(f.render()), [], 'active refusal must not reach sidebar error');
  assert.equal(f.archive.confirmation.getSnapshot().sessionId, 'a');
  assert.equal(f.archive.confirmation.getSnapshot().activity[0].kind, 'subagent');
  assert.equal(f.notice.store.getSnapshot(), null);
});
```

#### Reason
从现有实际发货入口复现，防止只测新 helper 而两处触发没接上；先确认失败原因是活动拒绝泄露，而不是 fixture 初始化错误。

#### Risk
夹具同步实现的 React hooks 不可信于真实焦点、卸载或动画；这些留给 Step 3。构建前旧 bundle 的结果不能当作新代码验证。

#### Verification
`node --test --test-name-pattern="archive:" scripts/test-sidebar-recents.mjs`（仍使用基线 bundle）。期望新用例仅在「活动拒绝不应进入侧栏错误」断言失败；若先报 fixture/export 错误，先修夹具再记录 Red。

### Step 2 — 接入单请求归档与确认后提交（Green）

#### Target
`src/client.js`：`createArchiveFlow`、`makeWorkspaceTree/toggleArchive`、`ThreadAction`、`apply` 中归档作用域；`src/chrome.js`：`makeSidebarChrome`；`scripts/test-sidebar-recents.mjs`：控制器及两类触发；`lib/client.js`：重建。

#### Current Behavior
`toggleArchive` 没有拦截业务拒绝；行尾不向回调提供 DOM 事件；右键菜单关闭后其菜单项节点不能作回焦目标。

#### Change
- [x] 复用已 require 的宿主 `ui-primitives`，增加 `useModalLayer, Toast`；在 `createArchiveNotice` 附近加入局部流程。下面签名为组件与夹具使用的契约；`request` 仅把非活动失败（或不能安全确认的错误）抛给原调用者的 `run`。

```js
function createArchiveFlow(ctx, notice) {
  const confirmation = createSnapshotStore(null);
  const failure = createSnapshotStore(null);
  let current = null, generation = 0, sequence = 0, disposed = false, releaseEnter;
  const isArchived = id => ctx.workspaces.list.getSnapshot().archivedSessionIds?.includes(id);
  const canConfirm = typeof useModalLayer === 'function' && typeof Toast === 'function';
  const sameGeneration = request => !disposed && request.generation === generation;
  const isPending = request => request != null && current === request && confirmation.getSnapshot() === request;
  const reset = () => {
    generation += 1;
    current = null;
    releaseEnter?.();
    confirmation.set(null);
    failure.set(null);
  };
  const dispose = () => { disposed = true; reset(); };
  const clearFailure = id => { if (failure.getSnapshot()?.id === id) failure.set(null); };
  const checkResult = result => {
    if (result?.ok === false) throw result.error || new Error('归档失败');
  };
  const request = async (sessionId, focusTargets) => {
    if (disposed || current || isArchived(sessionId)) return;
    const checking = { id: ++sequence, generation, sessionId, focusTargets };
    current = checking;
    try {
      checkResult(await ctx.uiWorkspace.archiveSession(sessionId));
    } catch (error) {
      if (current !== checking) return;
      const refusal = error?.rpcError ?? error;
      if (refusal?.code !== 'workspace/session-active') {
        current = null;
        throw error;
      }
      const details = refusal.details;
      const activity = details?.activity;
      if (details?.sessionId !== sessionId || !Array.isArray(activity) || !activity.length
        || !Array.from(activity).every(entry => typeof entry?.kind === 'string' && entry.kind.trim())) {
        current = null;
        throw new Error('无法确认此会话的归档状态，请重试。');
      }
      if (!canConfirm) {
        current = null;
        throw new Error('当前宿主不支持停止并归档确认。');
      }
      if (isArchived(sessionId)) { current = null; return; }
      current = { ...checking, activity };
      confirmation.set(current);
      return;
    }
    if (current !== checking) return;
    current = null;
    notice.show(sessionId);
  };
  const cancel = pending => {
    if (!isPending(pending)) return;
    current = null;
    confirmation.set(null);
  };
  const confirm = async pending => {
    if (!isPending(pending)) return;
    confirmation.set(null); // 同步关闭；current 仍持有原 ID，直到 RPC 完成。
    const { sessionId } = pending;
    try {
      if (isArchived(sessionId)) return;
      checkResult(await ctx.uiWorkspace.archiveSession(sessionId, { stopActivity: true }));
      if (current === pending) notice.show(sessionId);
    } catch {
      if (current === pending) failure.set({ id: pending.id });
    } finally {
      if (current === pending) current = null;
    }
  };
  // 仅为打开的归档框发生的 Enter，吞掉同一次按压的后续重复；
  // 弹窗关闭后回焦也不得把这次重复落到侧栏或恢复动作。
  const holdEnter = view => {
    if (!view || releaseEnter) return;
    const unhold = () => {
      view.removeEventListener('keydown', onDown, true);
      view.removeEventListener('keyup', onUp, true);
      view.removeEventListener('blur', unhold);
      releaseEnter = undefined;
    };
    const onDown = event => {
      if (event.key !== 'Enter') return;
      if (!event.repeat) { unhold(); return; }
      event.preventDefault(); event.stopPropagation();
    };
    const onUp = event => { if (event.key === 'Enter') unhold(); };
    releaseEnter = unhold;
    view.addEventListener('keydown', onDown, true);
    view.addEventListener('keyup', onUp, true);
    view.addEventListener('blur', unhold);
  };
  return { confirmation, failure, request, isPending, cancel, confirm,
    isArchived, sameGeneration, clearFailure, holdEnter, reset, dispose };
}
```

- [x] 在现有 `archiveNotice` 旁创建 `const archive = createArchiveFlow(scope, archiveNotice)`，复用 `scope.on('connection/reset', archive.reset)` 的解绑约定及 `scope.effect` 释放：
  ```js
  scope.effect(() => {
    const off = scope.on('connection/reset', archive.reset);
    return () => { off(); archive.dispose(); };
  }, 'codex-style: archive request');
  ```
  `makeSidebarChrome(scope, sidebar, archive)` → `makeWorkspaceTree(ctx, completions.store, archive)`；它们第三参只改归档动作传递。保留现有独立 `ArchiveNotice` 注册；Step 3 注册确认 UI。
- [x] `ThreadAction` 的按钮回调由 `onClick()` 改成 `onClick(event)`（置顶的调用方忽略参数）。归档入口传 `event?.currentTarget`；右键项先捕获 `menuAnchor.current`，再 `setMenu(null)` 和归档。`toggleArchive` 替换为：
  ```js
  const toggleArchive = (s, trigger) => {
    hideHover();
    if (archived.has(s.sessionId)) return run(() => ctx.uiWorkspace.unarchiveSession(s.sessionId));
    const rowButton = trigger?.closest?.('.dsc-thread')?.querySelector('.dsc-thread-main');
    return run(() => archive.request(s.sessionId, [trigger, rowButton]));
  };
  ```
  `archive.request` 也读最新归档快照；首次点击之后另一入口已归档时不误改成恢复。卸载只阻止旧 UI 回调，不声称取消已经发到宿主的命令。
- [x] 更新 VM 夹具移除旧 bundle fallback；用可控 Promise 扩测调用顺序。首个额外用例的关键断言如下，定时/未知识别通过结构化 fixture 驱动，不在测试复制控制器：

```js
test('archive: consent closes before exactly one retry; undo uses the same id', async () => {
  const calls = [], restored = [];
  let resolveRetry;
  const f = await fixture({ uiWorkspace: {
    archiveSession(id, options) {
      calls.push([id, options?.stopActivity === true]);
      if (!options) return Promise.reject(archiveRefusal(id));
      assert.equal(f.archive.confirmation.getSnapshot(), null);
      return new Promise(resolve => { resolveRetry = resolve; });
    },
    async unarchiveSession(id) { restored.push(id); }
  } });
  await archiveButton(f.render(), 'a').props.onClick();
  const request = f.archive.confirmation.getSnapshot();
  await f.archive.request('b', []);
  assert.equal(f.archive.confirmation.getSnapshot(), request);
  const submitted = f.archive.confirm(request);
  await f.archive.confirm(request);
  assert.deepEqual(calls, [['a', false], ['a', true]]);
  assert.equal(f.notice.store.getSnapshot(), null);
  resolveRetry();
  await submitted;
  const item = f.notice.store.getSnapshot();
  assert.equal(item.sessionId, 'a');
  await f.notice.undo(item.id);
  assert.deepEqual(restored, ['a']);
});
```

- [x] 用同一 `archive:` 前缀覆盖下列输入与可观测结果；锁定 `calls`、`confirmation`、`failure`、`notice` 四者，而不仅是“没抛异常”。

| 夹具输入 | 应断言的动作和状态 |
| --- | --- |
| 首次请求 resolve `undefined` 或 `{ok:true}` | 一次且无选项；不弹窗；真实 notice 目标是点击 ID。模拟更新 `workspaces` 后用已有断言查可见行，Undo 只调用同 ID 的 `unarchiveSession`。 |
| `{ok:false,error:{code,details}}` 活动拒绝；`turn/subagent/job/schedule` 或未来合法 kind | 弹一次；不会因缺 spinner 或新 kind 而丢失警告。`cancel(request)` 后 `confirm(request)` 是 no-op，保持一次 RPC，无通知。 |
| 拒绝携带错误 session ID、缺失/空 activity、文本模仿错误码、无可用原语 | 无强制请求；前两者或缺原语出现明确本地错误，文本模仿走普通失败。 |
| `session/not-found`、权限、网络，`ok:false` 无 error | 走 `ErrorLine`；不弹窗、不出现成功。 |
| 确认后异步拒绝或仍返回 activity refusal | 恰好一次第二请求；`failure` 有事件、没有 `confirmation`；旧成功 notice 不被替换。 |
| 正常工作自然结束／新活动启动，宿主快照未归档 | 不查 spinner，不换 ID，按已授予的 stop 选项提交，实际停什么仍由宿主决定。 |
| 确认前快照新增该归档 ID | 关闭但无第二 RPC，无新成功通知。 |
| 第一次请求或 retry 在途时 `reset()/dispose()`，之后迟到 resolve/reject | 不增提示、不重新弹框、无旧回焦；reset 后的新请求不受旧回调影响，dispose 后拒绝新请求。 |

#### Reason
保留本机 DSH 原生的拒绝→明确同意→重试契约，且归档状态和停止顺序仍完全由宿主管理。同步单请求锁覆盖不同列表中同一会话及确认连击。

#### Risk
`stopActivity` 不是等待工作完全停止的事务；transport 失败不等于未写。不得新增自动重试，否则可能停止用户未再次同意的工作。旧宿主原语缺失时只能安全退回本地提示，不修改最低版本。

#### Verification
`npm run build`，再运行 `node --test scripts/test-sidebar-recents.mjs scripts/test-sidebar-pins.mjs`。Step 1 应从 Red 转 Green，归档已可通过夹具验证，真实弹窗尚未验收。确认 `git diff --name-only -- lib` 只列 `lib/client.js`。

### Step 3 — 加入紧凑确认框和独立失败提示

#### Target
`src/client.js`：`ArchiveConfirmation`、`ArchiveConfirmDialog`、`archiveConfirmCopy`、`shell.overlay`；`src/style.css`：仅 `.dsc-archive-confirm*`；`assets/icons.json` 与 `scripts/test-icon-assets.mjs`；`scripts/test-client.mjs` 的 `workspaceOverlayFixture`。

#### Current Behavior
侧栏已有项目移除与重命名模态，但尺寸、按钮和默认焦点不同。没有独立的归档确认或确认后的失败提示。现有图标清单直接校验 25 个 key。

#### Change
- [x] 先为现有浏览器夹具接上归档快照和可控拒绝，并添加本步末尾的 `archive dialog:` 测试；生产端还未注册/渲染确认，预期 Red 是找不到 dialog，而非模块加载报错。夹具读取并暴露 `ArchiveConfirmation: typeof ArchiveConfirmation === 'function' ? ArchiveConfirmation : null`（转绿后删守卫），构造成与实机同一个 `createArchiveFlow(ctx, notice)`，挂载 `ArchiveNotice`、待实现确认组件和原树；沿用同一 host module table、React root、CSS、`pageerror` 监控。加一个 fixture 内可聚焦的 `.dsc-window-sidebar-toggle button`，只用于测试卸载回焦；`unmountTree()` 只移除侧栏树，让 overlay 保留；原 `render(active)` / `unmount()` 保持兼容，后者额外 dispose 流程。向 browser fixture 的 `calls` 加 `archive: [], unarchive: []`，用新 fake `uiWorkspace` 替换空对象，加入 `finishArchive`、`failArchive`：
  ```js
  const pendingArchives = [];
  const archiveActivity = [{ kind: 'subagent', items: [{ id: 'child' }] }];
  ctx.locale = store({ active: 'zh' });
  ctx.uiWorkspace = {
    async archiveSession(id, options) {
      calls.archive.push([id, options?.stopActivity === true]);
      if (!options?.stopActivity) {
        throw Object.assign(new Error('workspace session archive failed'), {
          rpcError: { code: 'workspace/session-active', details: { sessionId: id, activity: archiveActivity } }
        });
      }
      await new Promise((resolve, reject) => pendingArchives.push({ resolve, reject }));
      const snapshot = workspaces.getSnapshot();
      workspaces.set({ ...snapshot, archivedSessionIds: [...snapshot.archivedSessionIds, id] });
    },
    async unarchiveSession(id) {
      calls.unarchive.push(id);
      const snapshot = workspaces.getSnapshot();
      workspaces.set({ ...snapshot, archivedSessionIds: snapshot.archivedSessionIds.filter(value => value !== id) });
    }
  };
  // 合入 window.overlayFixture；控件只有重试成功才更新宿主快照。
  const finishArchive = () => { pendingArchives.shift().resolve(); };
  const failArchive = () => { pendingArchives.shift().reject(new Error('carrier disconnected')); };
  ```
- [x] 先把 `siteArchiveDialogClose` 加入资产契约测试，数量 `25 → 26`；断言只新增这一枚，并验证 `viewBox`、`currentColor`、`aria-hidden`、调用方和既有外部内容禁用规则。再在 `assets/icons.json` 写入项目自绘的 ×，不改其它图标或 notices。数组式双笔画位于发布资源相同网格，实际渲染尺寸 14 px：
  ```json
  "siteArchiveDialogClose": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 21 21\" aria-hidden=\"true\" fill=\"currentColor\"><g transform=\"translate(10.4 10.82)\"><rect x=\"-7.42\" y=\"-.7\" width=\"14.84\" height=\"1.4\" rx=\".7\" transform=\"rotate(45)\"/><rect x=\"-7.42\" y=\"-.7\" width=\"14.84\" height=\"1.4\" rx=\".7\" transform=\"rotate(-45)\"/></g></svg>"
  ```
- [x] 用已有 `useSource(ctx.locale)` 选择简中/英文；只读 `request.activity` 决定是否用定时任务分支。标题和按钮跟桌面版；任务名只作 React 文本，不插 HTML。普通和混合分支用真实的侧栏恢复说明，任务单独分支不增加第二段：
  ```js
  function archiveConfirmCopy(activity, language) {
    const zh = /^zh(?:-|$)/i.test(language);
    const schedules = activity.filter(entry => entry.kind === 'schedule');
    const running = activity.some(entry => entry.kind !== 'schedule');
    const scheduleOnly = schedules.length > 0 && !running;
    const items = schedules.flatMap(entry => Array.isArray(entry.items) ? entry.items : []);
    const label = schedules.length === 1 && items.length === 1 && typeof items[0]?.label === 'string'
      ? items[0].label.trim() : '';
    const name = label ? h('strong', { key: 'task' }, label) : null;
    const restore = zh
      ? '你可以稍后在「自定义 → 插件 → DSH Codex Style → 设置」开启「显示已归档对话」，再在侧栏取消归档。'
      : 'To restore the chat, go to Customize (自定义) → Plugins → DSH Codex Style → Settings (设置), turn on Show archived conversations (显示已归档对话), then unarchive it from the sidebar.';
    const description = schedules.length === 0
      ? [zh ? '归档会停止所有正在进行的工作。' + restore : 'Archiving will stop any ongoing work. ' + restore]
      : scheduleOnly
        ? (zh
          ? (name
            ? ['此聊天有一项已开启的定时任务 ', name, '。将该聊天归档也会将其移除并停止后续运行。']
            : ['此聊天有已开启的定时任务。归档此聊天也会将其移除并停止后续运行。'])
          : (name
            ? ['This chat has an active scheduled task, ', name, '. Archiving the chat will also remove it and stop future runs.']
            : ['This chat has active scheduled work. Archiving the chat will remove it and stop future runs.']))
        : (zh
          ? (name
            ? ['归档会停止正在进行的工作，并移除已安排的任务 ', name, '，使其今后不再运行。' + restore]
            : ['归档会停止正在进行的工作并移除关联的定时任务，使其日后不再运行。' + restore])
          : (name
            ? ['Archiving will stop ongoing work and remove the scheduled task, ', name, ', preventing future runs. ' + restore]
            : ['Archiving will stop ongoing work and remove the associated scheduled tasks, preventing future runs. ' + restore]));
    return {
      description,
      title: zh
        ? (scheduleOnly ? '归档聊天并移除已安排的任务？' : '停止并归档此聊天？')
        : (scheduleOnly
          ? (items.length === 1 ? 'Archive chat and remove scheduled task?' : 'Archive chat and remove scheduled tasks?')
          : 'Stop and archive this chat?'),
      action: zh ? (scheduleOnly ? '归档并移除' : '停止并归档') : (scheduleOnly ? 'Archive and remove' : 'Stop and archive'),
      cancel: zh ? '取消' : 'Cancel',
      close: zh ? '关闭对话框' : 'Close dialog'
    };
  }
  ```
- [x] 独立 body portal：只读确认 snapshot，根据 `request.id` 挂载单个对话框。`useModalLayer` 负责宿主共享的 Tab/Esc 栈和初始焦点；显式关闭才尝试回送焦点。选择原按钮 → 同行主按钮 → 可见侧栏开关；不聚焦已脱离/隐藏/禁用的节点，不抢其它前台模态。reset/卸载时允许宿主 hook 正常清理焦点栈；插件不再执行旧请求的补充回焦。确认或显式取消后的回焦要拦截原按压的重复 Enter（释放、窗口失焦、reset 或 dispose 即撤销；下一次非重复按键正常通过）。打开时同一次 Enter 的重复不能充当用户同意。取消时在清空确认状态前复用 `archive.holdEnter`，即使打开后尚未收到重复键，也不让随后到达的重复 Enter 落到侧栏。提交失败用现有 `Toast`，不占用 `ArchiveNotice` 的 slot 或覆盖上一次 Undo。
  ```js
  function archiveFocusAvailable(node) {
    return node?.isConnected && !node.disabled
      && !node.closest('[inert], [hidden], [aria-hidden="true"]') && node.getClientRects().length > 0
      && node.ownerDocument.defaultView.getComputedStyle(node).visibility === 'visible';
  }
  function restoreArchiveFocus(doc, archive, request) {
    if (!doc || !archive.sameGeneration(request) || archive.confirmation.getSnapshot()
      || Array.from(doc.querySelectorAll('[role="dialog"][aria-modal="true"]')).some(archiveFocusAvailable)) return null;
    for (const target of [...(request.focusTargets || []), doc.querySelector('.dsc-window-sidebar-toggle button')]) {
      if (!archiveFocusAvailable(target)) continue;
      target.focus({ preventScroll: true });
      if (doc.activeElement === target) return target;
    }
    return null;
  }
  function ArchiveConfirmDialog({ archive, request, language }) {
    const id = useId(), panel = useRef(null), closing = useRef(false), returned = useRef(null);
    const copy = archiveConfirmCopy(request.activity, language);
    const cancel = useCallback(() => {
      if (!archive.isPending(request)) return;
      archive.holdEnter(panel.current?.ownerDocument.defaultView);
      closing.current = true;
      archive.cancel(request);
    }, [archive, request]);
    useModalLayer(panel, true, cancel);
    useLayoutEffect(() => {
      const doc = panel.current?.ownerDocument;
      return () => {
        if (closing.current) queueMicrotask(() => { returned.current = restoreArchiveFocus(doc, archive, request); });
      };
    }, [archive, request]);
    const submit = event => {
      event.preventDefault();
      if (!archive.isPending(request)) return;
      closing.current = true;
      const doc = panel.current?.ownerDocument;
      archive.confirm(request).then(() => {
        doc?.defaultView?.requestAnimationFrame(() => {
          if (returned.current && !archiveFocusAvailable(returned.current) && doc.activeElement === doc.body) {
            restoreArchiveFocus(doc, archive, request);
          }
        });
      });
    };
    const captureEnter = event => {
      if (event.key !== 'Enter') return;
      if (event.repeat || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
        event.preventDefault(); event.stopPropagation(); return;
      }
      if (!event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        archive.holdEnter(event.currentTarget.ownerDocument.defaultView);
      }
    };
    return createPortal(h('div', { className: 'dsc-ui dsc-archive-confirm' },
      h('div', { className: 'dsc-archive-confirm__mask', 'aria-hidden': true, onClick: cancel }),
      h('form', { ref: panel, className: 'dsc-archive-confirm__panel', role: 'dialog', 'aria-modal': true,
        'aria-labelledby': id + '-title', 'aria-describedby': id + '-description', tabIndex: -1,
        onSubmit: submit, onKeyDownCapture: captureEnter },
        h('button', { className: 'dsc-archive-confirm__close', type: 'button', 'aria-label': copy.close, onClick: cancel },
          h(PrototypeIcon, { name: 'siteArchiveDialogClose' })),
        h('h2', { id: id + '-title' }, copy.title),
        h('p', { id: id + '-description' }, ...copy.description),
        h('div', { className: 'dsc-archive-confirm__actions' },
          h('button', { className: 'dsc-archive-confirm__cancel', type: 'button', onClick: cancel }, copy.cancel),
          h('button', { className: 'dsc-archive-confirm__submit', type: 'submit',
            'data-modal-autofocus': '', 'data-archive-confirm-button': '' }, copy.action)))), document.body);
  }
  function ArchiveConfirmation({ archive, locale, workspaces }) {
    const request = useSource(archive.confirmation);
    const [visibleId, setVisibleId] = useState(null);
    useLayoutEffect(() => {
      if (!request) { setVisibleId(null); return undefined; }
      const tryShow = () => {
        if (!archive.isPending(request)) return true;
        if (archive.isArchived(request.sessionId)) {
          archive.cancel(request);
          return true;
        }
        const blocked = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"]'))
          .some(archiveFocusAvailable);
        if (blocked) return false;
        setVisibleId(request.id);
        return true;
      };
      if (tryShow()) return undefined;
      const observer = new MutationObserver(() => { if (tryShow()) stop(); });
      let unsubscribe;
      const stop = () => { observer.disconnect(); unsubscribe?.(); unsubscribe = undefined; };
      unsubscribe = workspaces.subscribe(() => {
        if (archive.isPending(request) && archive.isArchived(request.sessionId)) {
          archive.cancel(request);
          stop();
        }
      });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true,
        attributeFilter: ['role', 'aria-modal', 'hidden', 'inert', 'aria-hidden', 'class', 'style'] });
      return stop;
    }, [archive, request, workspaces]);
    const error = useSource(archive.failure);
    const language = useSource(locale).active;
    const failureText = /^zh(?:-|$)/i.test(language)
      ? '未能确认归档结果。请检查会话的归档状态。'
      : 'Could not confirm the archive result. Check whether the chat was archived.';
    return h(React.Fragment, null,
      request?.id === visibleId && h(ArchiveConfirmDialog, { key: request.id, archive, request, language }),
      error && h(Toast, { key: error.id, text: failureText,
        icon: h(Icon, { name: 'shield', 'data-dsc-archive-confirm-failure': '' }),
        onDone: () => archive.clearFailure(error.id) }));
  }
  ```
  归档视图只在挂载前检查可见的 `[role="dialog"][aria-modal="true"]`。如果已有模态，保留原请求，仅在等待期间观察模态的 DOM 生命周期，同时订阅归档快照；若已经归档、连接 reset 或作用域卸载，不再显示旧请求。既有弹窗无需注册到新流程，也不改它们的键盘监听。在原 `archive-notice` 注册旁加独立条目，保持敲击原生快捷键时走宿主原生对话框：
  ```js
  scope.slots.inject('shell.overlay', () => scope.slots.register(
    { name: 'shell.overlay', id: 'codex-style:archive-confirmation' },
    () => h(ArchiveConfirmation, { archive, locale: scope.locale, workspaces: scope.workspaces.list })
  ));
  ```
- [x] 局部样式按下列几何／材质实现；不加面板运动，不复用 Sites 的 600px/40px 方案，也不改通用 `.dsc-modal`。颜色、按钮按下／焦点表现仍待 Step 4 的桌面对照校准。
  ```css
  body[data-dsh-codex-style] .dsc-archive-confirm {
    --dsc-archive-danger-ink: #ff6764;
    --dsc-archive-danger-fill: rgb(250 66 62 / 16%);
    --dsc-archive-danger-hover: rgb(250 66 62 / 20.5%);
    position: fixed; inset: 0; z-index: 11000; display: grid; place-items: center;
    -webkit-app-region: no-drag;
  }
  body[data-dsh-codex-style][data-dsc-color-scheme="light"] .dsc-archive-confirm {
    --dsc-archive-danger-ink: #e02e2a;
  }
  body[data-dsh-codex-style] .dsc-archive-confirm__mask { position: absolute; inset: 0; background: #0002; }
  body[data-dsh-codex-style] .dsc-archive-confirm__panel {
    position: relative; box-sizing: border-box; width: min(420px, 92vw); max-height: 92dvh;
    padding: 20px; border: 0; border-radius: 16px; overflow: auto;
    color: var(--cx-text); background: var(--cx-popover-fill);
    background: color-mix(in srgb, var(--cx-popover-fill) 90%, transparent);
    backdrop-filter: blur(24px); box-shadow: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-lg);
  }
  body[data-dsh-codex-style] .dsc-archive-confirm__panel h2 {
    margin: 0 24px 0 0; font-size: 18px; line-height: 28px; letter-spacing: normal; font-weight: 600;
  }
  body[data-dsh-codex-style] .dsc-archive-confirm__panel p {
    margin: 4px 0 0; font-size: 14px; line-height: 21px; overflow-wrap: anywhere;
    color: var(--cx-text-2); color: color-mix(in srgb, var(--cx-text) 70%, transparent);
  }
  body[data-dsh-codex-style] .dsc-archive-confirm__panel strong { font-weight: 600; color: var(--cx-text); }
  body[data-dsh-codex-style] .dsc-archive-confirm__actions {
    display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 12px; margin-top: 8px;
  }
  body[data-dsh-codex-style] .dsc-archive-confirm__actions > button {
    min-height: 32px; padding: 6px 16px; border: 1px solid transparent;
    border-radius: 999px; font-size: 14px; line-height: 18px; font-weight: 500;
  }
  body[data-dsh-codex-style] .dsc-archive-confirm__close {
    position: absolute; inset-block-start: 16px; inset-inline-end: 16px;
    display: grid; place-items: center; width: 22px; height: 22px; padding: 4px; border-radius: 4px;
  }
  body[data-dsh-codex-style] .dsc-archive-confirm__close .dsc-proto-icon,
  body[data-dsh-codex-style] .dsc-archive-confirm__close svg { display: block; width: 14px; height: 14px; }
  body[data-dsh-codex-style] .dsc-archive-confirm__cancel { color: var(--cx-text-3); }
  body[data-dsh-codex-style] .dsc-archive-confirm :is(.dsc-archive-confirm__cancel, .dsc-archive-confirm__close):hover {
    background: var(--cx-hover);
  }
  body[data-dsh-codex-style] .dsc-archive-confirm__submit {
    color: var(--dsc-archive-danger-ink); background: var(--dsc-archive-danger-fill);
  }
  body[data-dsh-codex-style] .dsc-archive-confirm__submit:hover { background: var(--dsc-archive-danger-hover); }
  body[data-dsh-codex-style] .dsc-archive-confirm button:focus-visible { outline-color: var(--cx-focus); }
  body[data-dsh-codex-style]:has(.dsc-archive-notice)
    [role="alert"]:has([data-dsc-archive-confirm-failure]) { top: auto; bottom: 24px; }
  ```
- [x] 在现有 Playwright 夹具增加行为回归。以下用例先锁住从行按钮首次打开、焦点及“必须重新按 Enter 才是同意”；另外各跑一次上下文菜单回焦、遮罩/×/Esc、确认失败以及不同主题和窄窗口。用同一宿主模块真实 hook，不用 VM stub 推断焦点：
  ```js
  test('archive dialog: a held Enter from the row is not consent', { skip: modelPickerBrowserSkip }, async t => {
    const { page } = await workspaceOverlayFixture(t);
    const row = page.locator('.dsc-thread').filter({ hasText: '会话摘要 Alpha' }).last();
    const trigger = row.getByRole('button', { name: '归档聊天', exact: true });
    await trigger.focus();
    await page.keyboard.down('Enter');
    const dialog = page.getByRole('dialog', { name: '停止并归档此聊天？', exact: true });
    await dialog.waitFor();
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-archive-confirm-button'));
    await page.keyboard.down('Enter'); // Playwright sends repeat=true while Enter is held.
    assert.deepEqual(await page.evaluate(() => calls.archive), [['s1', false]]);
    await page.keyboard.up('Enter');
    await page.keyboard.down('Enter'); // fresh press on the focused confirm button
    await dialog.waitFor({ state: 'detached' });
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    assert.deepEqual(await page.evaluate(() => calls.archive), [['s1', false], ['s1', true]]);
    await page.evaluate(() => overlayFixture.finishArchive());
    await page.getByText('已归档', { exact: true }).waitFor();
    await page.getByRole('button', { name: '撤销', exact: true }).click();
    assert.deepEqual(await page.evaluate(() => calls.unarchive), ['s1']);
  });
  ```
  取消回焦红/绿用例：在 `scripts/test-client.mjs` 增加 `archive dialog: cancel does not forward the held Enter to an archived row`。先开启「显示已归档对话」（合并版使用插件设置开关），按住 Enter 从行尾发起 Beta 的归档，确认框打开后由 `overlayFixture.archiveFromElsewhere('s2')` 更新为已归档。保持 Enter 未释放，按 Esc 后确认焦点回到该行；再发一次 `keyboard.down('Enter')`（重复）及 `keyboard.up('Enter')`，断言普通归档仅 `[['s2', false]]`、没有取消归档且宿主仍保留归档标记。随后新按一次 Enter，断言只取消归档 `s2`。用 `node --test --test-name-pattern='archive dialog: cancel does not forward' scripts/test-client.mjs` 先在修订前 bundle 验证 Red，再重新构建验证 Green。

  弹层避让红/绿用例：在 `workspaceOverlayFixture` 用可控 Promise 延迟第一次结构化拒绝；先点击会话行归档（记录一次无选项请求），再打开现有「移除项目」确认，释放拒绝并观察一个浏览器渲染帧。此时归档框必须未挂载，Tab 仍在项目模态，Esc 只关闭项目模态。随后归档框挂载并初始聚焦「停止并归档」；再按 Esc，仅取消归档，无第二个请求。再覆盖在等待期间宿主先归档、连接重置两种情况，关闭现有弹窗后不再显示旧请求。若宿主成功通知仍在，同步断言失败 Toast 与撤销通知不遮挡彼此。

  补充断言：右键/`Shift+F10` 关闭菜单才弹框，取消回同行；三个按钮 Tab/Shift+Tab 循环，Esc 仅关当前层；侧栏卸载后确认仍同 ID，取消回可见 sidebar toggle；点击遮罩、× 或取消时仅一次 RPC；`failArchive()` 后 role=alert 有本地说明、无新成功通知且可重新发起普通归档。样式测试查询实际 bounding box、button rect、颜色/透明度/blur、SVG 网格、短窗口无溢出，结合截图人工检查像素差。用真实用户操作做手工样本，不以截图生成或设计站样例替代原版窗口。

#### Reason
复用宿主公开模态行为和现有 bundle/资产路径，保留原版启动、关闭时机和操作布局；失败反馈不依赖侧栏是否可见。

#### Risk
模态的 body portal、宿主同栈排序和侧栏预览卸载会影响回焦；确认键原版默认聚焦，必须防来自开启按键的长按重复。CSS 变量可能受宿主主题/缩放覆盖；先比较实机，再调局部值。

#### Verification
先执行针对性 Red，再 `npm run build`。在项目 PowerShell 运行：
```powershell
$env:DSH_ASAR = 'D:\Program Files\DeepSeekHarness\resources\app.asar'
node --test --test-name-pattern="archive dialog:" scripts/test-client.mjs
node --test scripts/test-icon-assets.mjs scripts/test-theme.mjs
```
本机分辨率下浏览器用例不能被 skip 才算通过；若 Playwright 找不到，使用 `DSC_PLAYWRIGHT_PATH` 指向已有安装；找不到 Chromium 则设 `DSH_BROWSER_EXECUTABLE` 为本机 Chromium 系可执行文件，不修改依赖。记录 Red/Green、命中测试名及跳过原因。

### Step 4 — 运行全量回归并记录证据

#### Target
`lib/client.js`、`scripts/test-sidebar-recents.mjs`、`scripts/test-client.mjs`、`scripts/test-icon-assets.mjs`；回归现有 `scripts/test-theme.mjs`、`scripts/test-sidebar-pins.mjs`；本计划 `4`、`5`、`Execution Log`。

#### Current Behavior
`npm run build` 将源码/样式/图标拼到已跟踪的发货 bundle；部分浏览器测试依赖现有 Playwright 及实机 ASAR。项目没有单独 lint 或 typecheck 脚本。

#### Change
- [x] 从内层仓库依次运行 `npm ci`（如尚未装依赖）、`npm run build`、`npm test`、`git diff --check`；保持 `DSH_ASAR` 并记录总数、失败和 skip。对三份改动的测试、两份 JS 和 bundle 单独运行 `node --check`，只把它报告为语法检查。
- [ ] 按 `5` 在明确隔离的测试会话核验两套 UI。对照运行态截取相同 viewport、Windows DPI、应用缩放和主题下的面板；量几何并检查按钮 hover/按下/焦点、动态换行、轻遮罩、栈行为和输入。记上受限项目，不把跳过当通过。
- [x] 检查 `git status --short`、`git diff --stat` 和 `git diff --name-only -- lib`；构建产物允许内容差异的只有 `lib/client.js`，不得手编。记录真实文件改动及每步验证，完成后按用户要求给 `Implementation Result`，不提交/推送。

#### Reason
确认发布包包含修复且没有波及其它侧栏/弹层；把语法、自动测试与真实桌面像素验收区分开。

#### Risk
构建会重写多个已有 `lib/*`，但其它内容应该与基线相同；不能用仓库重置掩盖外部差异。若发现基线漂移或新文件才能修复，进入 Plan Adjustment，不自行扩大范围。

#### Verification
```powershell
npm run build
npm test
node --check src/client.js
node --check src/chrome.js
node --check scripts/test-sidebar-recents.mjs
node --check scripts/test-client.mjs
node --check scripts/test-icon-assets.mjs
node --check lib/client.js
git diff --check
git diff --name-only -- lib
git status --short
```
期望构建和检查退出码均为 0、全量测试无失败；`lib` 只出现 `lib/client.js`。Lint / Typecheck 单独记录为项目无对应脚本，不能以语法检查冒充。按实机对照结果决定视觉验收是否通过。

## 4. Changed Files Tracking

**记账规则：** Coding 完成后按实际 Git 差异一次性更新下表，包括新增、删除及构建差异；不填未修改文件。不在开发中逐文件维护。需要接触白名单之外的文件时先报告、等待确认。

| File | Action | Change |
| --- | --- | --- |
| `assets/icons.json` | Modify | 仅新增自绘 `siteArchiveDialogClose`。 |
| `lib/client.js` | Modify | 由 `npm run build` 生成，包含归档流程、确认视图、样式和图标。 |
| `scripts/test-client.mjs` | Modify | 扩展现有宿主浏览器夹具；覆盖确认、弹层避让、回焦、重复 Enter、反馈和布局。 |
| `scripts/test-icon-assets.mjs` | Modify | 锁定 26 个资产键及关闭图标的网格、填充、引用和内容约束。 |
| `scripts/test-sidebar-recents.mjs` | Modify | 用发货 bundle 验证结构化拒绝、RPC 顺序、取消、撤销和过期状态。 |
| `src/chrome.js` | Modify | 向现有侧栏树传递作用域内的归档流程。 |
| `src/client.js` | Modify | 归档分流、显式同意、独立确认和失败反馈，以及弹层和输入保护。 |
| `src/style.css` | Modify | 确认框的独立明暗样式；归档失败提示不遮挡现有撤销提示。 |
| `docs/plans/2026-12-09-codex-active-session-archive-confirmation-implementation-plan.md` | Add | 在新工作树纳入批准计划、修订、实际变更和验证证据。 |

**获批的文件范围（用于核对，不作为实际变更记录）：**

| File | Planned action | Reason |
| --- | --- | --- |
| `scripts/test-sidebar-recents.mjs` | Modify | VM Red/Green：行回调、结构化拒绝、RPC 顺序、状态和撤销。 |
| `src/client.js` | Modify | 归档分流、作用域确认、明确同意后的提交和模态。 |
| `src/chrome.js` | Modify | 现有 sidebar factory 透传归档动作，不改变外壳行为。 |
| `src/style.css` | Modify | 仅此 compact 归档模态的明暗、几何和交互样式。 |
| `assets/icons.json` | Modify | 仅新增项目自绘 `siteArchiveDialogClose`。 |
| `scripts/test-icon-assets.mjs` | Modify | 调整固定数量并锁住 × 资源的几何/引用，保留安全检查。 |
| `scripts/test-client.mjs` | Modify | 现有宿主浏览器夹具补 overlay、焦点、键盘和反馈。 |
| `lib/client.js` | Modify | 仅由 `npm run build` 更新，验证实际发货包。 |

## 5. Verification Checklist

带勾的交互项由 VM 或复用 DSH ASAR 的浏览器夹具验证，不等于桌面联调。包含未测实机环节的组合项不勾选，详情见 `Execution Log`。

**主流程**
- [ ] 三个入口（行尾、右键、`Shift+F10`/菜单键）只做同一个普通归档请求。闲置归档不弹窗，成功后通知一次，撤销恢复可见性且不更改原排序语义。
- [x] 活动归档确认显示原版动作顺序，取消、×、Esc、遮罩均不停止、不归档、不提示成功；确认关闭后只向原 ID 提交一次 `stopActivity: true`。
- [ ] 主轮次、子代理（有/无 spinner）、后台作业、仅定时任务、混合/多任务分别核对动作、后果文案及宿主快照；已归档恢复不会重启工作或定时任务。

**关联流程**
- [ ] 当前会话归档后的主视图仍由宿主切换；置顶、项目、最近、搜索、“显示已归档对话”、仅归档筛选、行菜单恢复和通知撤销按宿主快照更新。
- [x] 首次归档拒绝在另一个模态打开后返回：现有模态保留 Tab/Esc，关闭后才显示仍有效的归档确认；等待期间 reset、卸载或同会话已归档，不显示旧确认，不追加 RPC。
- [ ] 展开 / 折叠预览、侧栏切面和项目折叠不换确认目标。单独调用宿主原生快捷键仍只有一个宿主流程；已有项目移除、重命名、权限、侧栏菜单及通知无交叉关闭、抢焦点或样式回归。
- [ ] 同版本语言/缩放做桌面浅色、深色、普通宽度、窄窗口截图对照。核验宽度、圆角、内距、遮罩和材质、两种按钮状态、× 投影尺寸、Title/Description、Tab/Shift+Tab、回焦和减少动态效果。记录允许的 DSH 文案差异和未验环境。

**边界**
- [x] 无效/异 ID 拒绝、普通错误、无结构的旧宿主、运行自然结束、新活动开始、确认前已由别处归档均无意外重试。
- [ ] 双击、重复 Enter（开启、确认和取消回焦）、跨入口连点、切换目标、连接 reset、插件卸载、迟到 resolve/reject 都不误停、不误报成功、不重开窗口；取消回焦不会把原按压传给侧栏操作，新的主动按键不受影响。
- [ ] 确认后失败只显示独立错误提示，不覆盖现有撤销；权限/网络错误和 stop provider 异常不被插件解释为确认“工作全部结束”。不自行修补快照或回滚归档。

**工程检查**
- [x] Test：VM Red → Green、运行指定浏览器测试并核对未跳过、`npm test`；记录执行命令、版本、pass/fail/skip，不能用 VM 替代桌面像素验收。
- [x] Build：`npm ci`（若需安装）、`npm run build`，仅预期 `lib/client.js` 的构建内容变化。
- [x] Lint：项目没有独立 lint 脚本；以 `git diff --check` 检测补丁空白，不记为 lint 通过。
- [x] Typecheck：项目没有独立 typecheck/TS 项目；执行 `node --check` 和构建的 bundle 解析检查，分别记为语法验证，不记为 typecheck 通过。
- [x] 文档与变更复核：实际路径与 `4` 一致，`Execution Log` 逐步注明证据，交付报告列出未验证项和已知限制。

## Plan Adjustment

### 2026-12-09 — 延迟归档确认，避免抢占先打开的模态（已批准）

- **原计划：** 收到结构化活动拒绝后立即在 `shell.overlay` 挂载确认，复用 `useModalLayer`。
- **新发现：** 若用户已打开「移除项目」，该组件在 document 捕获阶段接管 Tab/Esc。用基线 bundle、计划代码片段和安装版 DSH 原语在隔离 Chromium 夹具复现：Tab 进入下面的项目模态，Esc 关错层；无其他模态时，归档框可以正常关闭。
- **为什么调整：** 避免归档在异步返回时中断已有确认、抢焦点或让键盘操作作用于底层。在现有模态关闭后复核原请求仍有效且会话未归档，等待时不发送重试；reset/dispose 使等待失效。
- **新增修改范围：** 无新增文件。仅补 Step 3 的 `src/client.js` 展示门控及 `scripts/test-client.mjs` 对应的回归；不改宿主或项目、重命名、权限弹窗的实现。

### 2026-12-09 — 取消回焦时拦截残留 Enter（已批准）

- **原计划：** 对话框内拦截重复 Enter，确认提交后复用作用域内的短期保护。
- **新发现：** 先按住 Enter 打开归档框，另一入口归档同一会话后按 Esc 取消，回焦到已归档的行。隔离 Chromium 夹具中，原按压的下一次重复 Enter 触发了「取消归档」；未操作真实会话。
- **为什么调整：** 显式取消也需在回焦前启用同一保护；只拦截重复 Enter，不拦截下一次主动按键，不改变宿主状态或取消语义。
- **新增修改范围：** 无。只补 Step 3 中 `src/client.js` 的取消回调、现有 `scripts/test-client.mjs` 的红/绿回归和 Step 4 的重新构建验证。

### 2026-12-09 — 合入当前分支：沿用插件设置中的归档开关（已批准）

- **原计划：** 恢复指引与取消回焦用例使用旧侧栏「显示已归档对话」复选框。
- **冲突：** 目标分支从 `e7066c2` 起已将开关迁至「自定义 → 插件 → DSH Codex Style → 设置」，并在 `e3c6e67` 合入置顶会话摘要；直接沿用旧侧栏文案会误导用户。
- **调整：** 保留当前分支的设置入口、归档显示偏好与置顶摘要；中英文文案指向现有插件设置，再让用户在侧栏取消归档。取消回焦回归通过设置开关开启显示，不还原旧复选框或增加新入口。
- **执行范围：** 在隔离工作树整合原计划范围内的重叠改动，重新生成 `lib/client.js`，验证归档、设置、摘要与全量测试，再合入目标分支。不纳入其它未跟踪计划，不推送。

## Execution Log

**执行位置：** `worktrees/codex-active-session-archive-confirmation`，分支 `codex/active-session-archive-confirmation`，由 `codex/codex-design-five-fixes` @ `9dc4945` 创建。实现阶段未提交、推送或安装到日常 profile；后续本地合并单独记录。

### Step 1 Completed

- **Modified:** `scripts/test-sidebar-recents.mjs`。
- **Changes:** 在 VM 中走基线发货 bundle 的真实侧栏归档回调，模拟无 spinner 的子代理活动拒绝。
- **Reason:** 锁定原问题，避免把运行指示器当作归档准入信号。
- **Verification:** `node --test --test-name-pattern='archive:' scripts/test-sidebar-recents.mjs` 在原 bundle 只有一次普通归档调用，按预期在 `active refusal must not reach sidebar error` 失败（1 项 Red）。

### Step 2 Completed

- **Modified:** `src/client.js`、`src/chrome.js`、`scripts/test-sidebar-recents.mjs`、`lib/client.js`。
- **Changes:** 两种侧栏操作入口共用作用域内的归档流程。仅匹配目标且活动有效的结构化拒绝进入待确认；确认对原会话最多追加一次 `stopActivity: true`，连接重置或卸载后忽略过期结果。保留已有取消归档和 Undo。
- **Reason:** 让宿主决定归档准入、状态和停止范围；不用运行图标、异常字符串或插件快照代替。
- **Verification:** `npm run build`、`node --test scripts/test-sidebar-recents.mjs scripts/test-sidebar-pins.mjs` 通过（66 项通过，0 失败，0 跳过）；基线 Red 转绿。覆盖普通及旧式结果、错误形态、重复调用、取消、过期结果、快照竞争及撤销。

### Step 3 Completed

- **Modified:** `src/client.js`、`src/style.css`、`assets/icons.json`、`scripts/test-client.mjs`、`scripts/test-icon-assets.mjs`、`lib/client.js`。
- **Changes:** 加入 Codex 风格紧凑确认框、简中／英文后果文案、自绘关闭图标和独立失败提示；按两项获批修订避让已有模态，并在显式取消回焦时拦截尚未释放的 Enter。
- **Reason:** 活动拒绝应请求明确同意而不是显示原始错误；旧模态保留键盘所有权，关闭确认也不能让长按触发侧栏操作。
- **Verification:** UI 接入前浏览器 Red 因确认框不存在而失败；资产 Red 捕捉到 25 个键和缺失图标。取消回焦的新用例在改前因误发 `unarchiveSession('s2')` 失败，改后通过，下一次主动按键仍可恢复。`node --test --test-name-pattern='archive dialog:' scripts/test-client.mjs`：9 项通过，0 失败，0 跳过；`node --test scripts/test-icon-assets.mjs scripts/test-theme.mjs`：28 项通过，0 失败，0 跳过。

### Step 4 Completed

- **Modified:** `docs/plans/2026-12-09-codex-active-session-archive-confirmation-implementation-plan.md`（执行记录及真实差异）；重新构建生成 `lib/client.js`。
- **Changes:** 在隔离工作树完成全量构建、自动回归、浏览器样式核验及变更范围核对；桌面实机项保留未勾选。
- **Reason:** 验证实际发货 bundle，区分测试夹具证据与双桌面实机验收。
- **Verification（工程）:** `npm ci` 成功；`npm run build` 成功。最终 `npm test`：397 项通过、0 失败、0 跳过。使用 Node `v24.19.0`、npm `11.17.0`、Playwright `1.62.1`、本机 Chrome（通道 `chrome`）和 DSH `0.2.2-rc.5` 的 `app.asar`；设置 `DSH_ASAR`、`DSH_BROWSER_EXECUTABLE`、`DSC_PLAYWRIGHT_PATH`、`DSC_BROWSER_CHANNEL`。`node --check` 通过两份 JS、三份测试和生成 bundle；`git diff --check` 通过。`git diff --name-only -- lib` 仅为 `lib/client.js`。项目无独立 lint 或 typecheck；npm 仅提示现有用户配置含未知键。
- **Verification（浏览器样本）:** 在 Chrome `158.0.8127.108` 中用 DSH ASAR 的真实 UI 原语和替身 RPC，录得浅、深色 900×640 视口中面板 420×154 CSS px，初始焦点为确认；300×210 窄窗面板 276×175 CSS px，无横向溢出。截图为夹具样本，采集时 DPR 和页面缩放均为 1，不是实机对照。
- **未验证:** 未使用日常 profile 或真实会话归档。未取得明确隔离的双桌面运行态对照，未验收同 DPI、同应用缩放的像素差、实机原生快捷键和叠层、减少动态效果、真实停止提供方／定时任务效果及其他宿主版本。这一阶段的文案指向旧侧栏入口，合并调整后改用插件设置路径；撤销只恢复归档标记，不会恢复工作、定时任务或置顶。宿主按确认时的活动处理，不提供活动版本的原子校验。

### 本地合并验证

- **目标：** `codex/codex-design-five-fixes` @ `e3c6e67` 与归档确认功能提交 `e72b722`。保留目标分支的插件设置、归档筛选及置顶会话摘要。
- **改动：** 确认框的中英文恢复指引改用已有插件设置路径；取消回焦用例通过真实设置开关启用归档显示。生成包重新构建，不引入旧侧栏复选框。
- **定向验证：** 旧 bundle 在新恢复路径断言处按预期失败；修订后中英文文案、弹窗几何、设置开关和归档键盘回归通过。侧栏、图标、主题组合回归 98 项通过。
- **全量验证：** 在隔离工作树对合并结果运行 `npm run build`、改动 JS 的 `node --check`、补丁空白检查，以及 `package.json` 的所有测试文件（`node --test --test-concurrency=1`）：409 项通过、0 失败、0 跳过。合并前首次并行复跑有一项未改动的正文动画时间阈值断言失败；单测及合并候选串行全量均通过，未修改该功能或测试。
- **仍未验证：** 双桌面运行态像素对照和真实归档停止提供方不在此次本地合并验证中。
