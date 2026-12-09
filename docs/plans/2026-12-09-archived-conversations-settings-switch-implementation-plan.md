# Implementation Plan

- **主题：** 将「显示已归档对话」从侧栏迁移到插件详情设置
- **状态：** Steps 1–5 已执行，构建及定向/基线配置全量测试通过；桌面实机项目见验证清单。
- **基线：** Git 根目录 `D:/code/ai/dsh-codex-style/dsh-codex-style`，分支 `codex/codex-design-five-fixes`，`9dc4945`（已合入会话摘要与 Todo 进度）。以下路径均相对于该根目录。
- **执行工作树：** `D:/code/ai/dsh-codex-style/worktrees/archived-conversations-settings-switch`，分支 `codex/archived-conversations-settings-switch`，未提交。
- **执行方式：** 审批后使用 Superpowers `executing-plans`，按步骤用 `test-driven-development` 验证。步骤内代码块是实施规格，不在审批前应用。未获明确授权不委派、不提交。
- **技术栈：** DSH 客户端插槽和可观察 store、React `createElement` / `useSyncExternalStore`、原生 `Switch`、作用域 CSS、Node.js ≥20、`node:test` 与已有 Playwright 夹具。

## 1. Goal

- **目标：** 将「显示已归档对话」移到「自定义 → 插件 → DSH Codex Style → 设置」。设置紧随本包介绍、位于「包含的组件」之前。同一设置只出现一次；删除侧栏底部的旧复选框及样式，不留占位或第二入口。
- **成功标准：** 复用详情页已有开关所用的 DSH `Switch`。开启显示普通及已归档对话，关闭隐藏已归档对话；宿主已有的 `only` 保持「仅归档」，开关显示为开启，打开详情不改写状态。手动切换和宿主外部写入都使两处状态一致；同一客户端重载保留宿主已持久化的模式。排序、分组、搜索、归档和撤销仍走原链路。
- **视觉标准：** 只校准新增设置区。以 [design.md](https://codex-design.beacon.host/design.md)、[原版 CSS 示例](https://codex-design.beacon.host/real/)和[实机裁图](https://codex-design.beacon.host/audit/#toggle)为准，核对 Codex 设置行、开关大小、轨道与滑块、深浅主题和焦点。使用同一组件，但不把相邻 DSH 开关改成 Codex 尺寸。
- **不包含：** 改动归档归属、会话列表算法、支持区/来源顺序、会话摘要或其他组件开关；不新增通用设置页、第三种 UI 选项、Host/RPC、配置文件、运行依赖、持久化键或图标资源。不引入设计站整套 CSS，不用 DOM 注入补挂设置。

## 2. Current Understanding

| 模块 | 当前实现和数据所有者 | 本次影响 |
| --- | --- | --- |
| 视图实例 | `src/chrome.js::workspaceViewStore/makeSidebarChrome` 一次性通过 `entriesOfSlot('sidebar.workspaces')[0]` 取 store，再把 `getSnapshot()` 的结果传给 `WorkspaceTree`。宿主原生条目注册在同一个单插槽，被本插件覆盖时可能不在 `entriesOfSlot()` 的返回结果里。 | 用 `entries()` 读取实际注册项，选中宿主视图实例；随插槽版本变更重绑。快照只读，动作留在实例。 |
| 归档筛选 | `src/client.js::makeWorkspaceTree` 内的旧复选框先更新自己的 `showArchived`，再尝试调用 `view.actions.setArchivedFilter`。已用本机宿主运行时的内存探针复现：有视图快照时，快照没有 `actions`，旧写入报错；没有快照时，组件本地态可以变，但不持久化。 | 新入口直接写宿主实例。只在可识别的旧宿主原生条目没有归档动作时，用插件本次激活范围的内存降级。 |
| 宿主所有权 | 已查阅本机 `dsh-client-ui-workspace/src/client/{index,stores}.ts`。原生条目的 `store.create()` 返回已存在的 `viewInstance`；`setArchivedFilter` 更新、通知并通过现有 `dsh.workspace.view.v5` 持久化。原生视图选择与归档提示的「显示已归档」也能写该实例。 | 不直接访问 `localStorage`，不另行创建/重置宿主 store。默认 `default`，另有 `show` 与 `only`。 |
| 列表及归档状态 | `workspaces.list` 的 `archivedSessionIds` 表示归档归属；`WorkspaceTree` 根据目录快照、项目归属、归档模式和搜索词计算 `visible`，供侧栏搜索、合并列表、置顶、项目和最近使用。`uiWorkspace.archiveSession/unarchiveSession` 与 `createArchiveNotice` 的撤销是另一条写链路。 | 只替换 `archivedFilter` 的输入和旧控件；不动筛选谓词、归属、排序、拖拽算法或归档写入。 |
| 插件详情 | 当前没有本包自有的「设置」区块。`PluginSupportSection` 用的 `plugins.detail.section` 是靠后的扩展点；现有「包含的组件」开关写各组件启停，不是筛选偏好。宿主 `PluginManagerPage.tsx:803–840` 在介绍后用包名渲染 keyed `plugins.bundle.config`，然后才渲染组件列表。 | 为本包注册 `plugins.bundle.config` 的 `page` 视图；保留支持区、来源和包括会话摘要在内的组件开关。 |
| 样式与交付 | 本机 DSH `Switch` 是 `button[role=switch]`，接收 `checked/onChange/label/disabled/className`；默认轨道 36×20 px、滑块 16 px，开色走宿主品牌令牌。`src/style.css` 有旧 `.dsc-archive-toggle` 样式；`scripts/test-theme.mjs` 还断言其黑色复选框。`scripts/build.mjs` 将源码/CSS 组装到已跟踪的 `lib/client.js`。 | 保留宿主按钮语义，只校准新增行；更新旧断言，重新生成而非手改 bundle。 |

**迁移后的调用链：** 详情 `Switch.onChange(boolean)` → 同一宿主实例 `actions.setArchivedFilter('show' | 'default')` → 宿主通知与持久化 → 设置和侧栏分别通过 `useSource()` 读快照 → `WorkspaceTree` 仍用现有可见性算法。仅降级路径用 `createSnapshotStore(undefined)`，初次写入后在本次插件激活内共享，不写回宿主。

## 3. Implementation Steps

**开工门槛：** 先取得明确审批，再检查 `git status --short --branch`、`git rev-parse --short HEAD` 与第 4 节文件的现有差异。保护其他工作，不做无关重构，不提前抽象或改变现有架构。若前提不成立、范围扩大、或需要额外文件，按 `Plan Adjustment` 流程停下来等确认。按步骤报告；执行结束后一次性按实际差异更新第 4 节及 `Execution Log`。测试从 `lib/client.js` 加载；试写红测时可以先使用当前 bundle，改源码后用 `npm run build` 刷新再验绿，最终在 Step 5 核对全部产物。

### Step 1 — 解析宿主实例并跟随插槽生命周期

#### Target

`src/chrome.js::workspaceViewStore`、`useWorkspaceView`（新增）、`makeSidebarChrome`；`scripts/test-client.mjs::loadClientExports`；阶段构建刷新 `lib/client.js`。

#### Current Behavior

侧栏工厂创建时取一次获胜条目并手动订阅快照。原生条目被替换或晚到时不会重新绑定；条目缺失时没有可用实例。分组、排序和对话拖拽应继续使用实例动作，而不是快照上的字段。

#### Change

- [x] 用现有 `loadClientExports('workspaceViewStore')` 加一条 `workspace view resolves the shadowed native store` 测试。夹具模拟实际条目形状：`{ options, locale, children, store }`，而不是给生效的插件覆写条目挂上假 store。先运行红测。

  ```js
  const replacement = { options: { priority: -1 } };
  const nativeStore = {
    getSnapshot: () => ({ groupBy: 'workspace', orderBy: 'updated', archivedFilter: 'default' }),
    subscribe: () => () => {},
    actions: { setArchivedFilter() {} }
  };
  const native = {
    options: {},
    locale: 'workspace',
    children: { 'sidebar.workspaces.directoryFlow': { kind: 'single', scope: 'root' } },
    store: { create: () => nativeStore }
  };
  let entries = [replacement, native];
  const ctx = { slots: { entries: () => entries, entriesOfSlot: () => [replacement] } };
  const bound = workspaceViewStore(ctx);
  assert.equal(bound?.ready, true);
  assert.equal(bound.store, nativeStore);
  assert.equal(bound.store.getSnapshot().actions, undefined);
  entries = [replacement];
  assert.equal(workspaceViewStore(ctx).ready, false);
  const { store: _handle, ...legacyNative } = native;
  entries = [replacement, legacyNative];
  assert.equal(workspaceViewStore(ctx).ready, true);
  assert.equal(workspaceViewStore(ctx).store, undefined);
  ```

- [x] 枚举 `ctx.slots.entries('sidebar.workspaces')`。用已验证的 `entry.locale === 'workspace'` 和该条目声明的 `sidebar.workspaces.directoryFlow` 确认宿主所有者，不读取任意第三方的 store。已识别、注册完成但没有 handle 是旧宿主兼容分支；未找到原生条目、handle 不兼容或创建抛错为尚不可用，不开放写入口。

  ```js
  const EMPTY_WORKSPACE_VIEW_SOURCE = {
    getSnapshot: () => undefined,
    subscribe: () => () => {}
  };
  function workspaceViewStore(ctx) {
    const unavailable = { ready: false, store: undefined };
    try {
      const entry = ctx.slots.entries('sidebar.workspaces').find(entry =>
        entry.locale === 'workspace' &&
        Object.hasOwn(entry.children ?? {}, 'sidebar.workspaces.directoryFlow'));
      if (!entry) return unavailable;
      if (entry.store == null) return { ready: true, store: undefined };
      const store = entry.store.create?.();
      if (typeof store?.getSnapshot !== 'function' || typeof store.subscribe !== 'function') return unavailable;
      return { ready: true, store };
    } catch (_error) {
      return unavailable;
    }
  }
  function useWorkspaceView(ctx) {
    const version = useSlotVersion(ctx, ['sidebar.workspaces']);
    const { ready, store } = useMemo(() => workspaceViewStore(ctx), [ctx, version]);
    const snapshot = useSource(store ?? EMPTY_WORKSPACE_VIEW_SOURCE);
    return { ready, store, snapshot };
  }
  ```

- [x] 在 `SidebarChrome` 渲染内读取 `const { store: view, snapshot: viewState } = useWorkspaceView(ctx);`；删去工厂捕获的 `view`、本地 `viewSnapshot` 和空依赖手动订阅。仍传 `view: viewState` 给树。视图菜单在现有分组/排序动作可调用时开放；无实例时不保留开启态。只在 `typeof view?.actions?.setSessionOrder === 'function'` 时下传原来的 `onSessionOrder` 回调。归档动作不能成为分组或排序的启用条件。此步不迁移复选框；紧接 Step 2 完成写入替换，不单独交付中间状态。

#### Reason

避免在被覆写的条目上寻找原生 owner，复用宿主视图实例和现有 `useSlotVersion/useSource` 清理机制，不因组件挂载时机改变状态所有权。

#### Risk

原生条目标记在旧宿主可能不同；遇到无法识别的候选不猜测、不写入。槽位消失或改绑期间不能让旧视图订阅继续驱动侧栏，也不能显示一个已无动作的视图菜单。

#### Verification

`node --test --test-name-pattern="workspace view resolves the shadowed native store" scripts/test-client.mjs`：基线因原生实例未找到失败，构建后通过。补一个同形态的可读旧实例（保留分组/排序，去掉 `setArchivedFilter`）和一个 `store.create()` 抛错变体，验证解析不混淆。运行 `node --test scripts/test-sidebar-recents.mjs` 核对已有分组/排序用例；真实订阅切换在 Step 4 验证。

### Step 2 — 注册配置开关，替换侧栏的归档模式来源

#### Target

`src/client.js::apply`、`registerArchiveSettings` / `ArchiveSettingsSection`（新增）、`makeWorkspaceTree`；`src/chrome.js::useArchiveVisibility`（新增）、`makeSidebarChrome`；`scripts/test-sidebar-recents.mjs::fixture` 与旧归档场景；阶段构建刷新 `lib/client.js`。

#### Current Behavior

旧 checkbox 在 `.dsc-tree-scroll` 后面，持有组件内 `showArchived`；`apply()` 只注册本包支持区，没有可写配置槽。

#### Change

- [x] 在 `scripts/test-sidebar-recents.mjs` 用现有 VM 和 `all/ids/recent` 助手加 `archived settings switch writes the host mode and changes sidebar visibility`。增加 VM 导出 `ArchiveSettingsSection/useWorkspaceView/useArchiveVisibility`，红测用 `typeof` 守卫以失败在「新入口缺失」而不是 VM 语法错误。保留现有会话/工作区夹具，补一份宿主形态的 `entries()/subscribe()/getVersion()` 和模拟 `Switch` 类型。分别渲染设置和树，分别重置模拟 Hook 游标并隔离其状态；`renderArchiveSwitch()` 返回实际设置组件产出的 `Switch` 节点，`renderArchiveTree({ query })` 通过实际公共 hook 读取 host mode 后渲染真实 WorkspaceTree。`viewActions.setArchivedFilter` 发布更新并记录模式到 `archiveWrites`，快照不含 actions。VM 只断言手动重渲染的读写语义，不冒充 React 订阅测试。

  ```js
  const f = await fixture();
  const sw = () => f.renderArchiveSwitch();
  const search = () => ids(f.renderArchiveTree({ query: 'Archived' }));
  assert.equal(sw().props.checked, false);
  assert.deepEqual(search(), []);
  await sw().props.onChange(true);
  assert.equal(f.view.archivedFilter, 'show');
  assert.equal(sw().props.checked, true);
  assert.deepEqual(search(), ['archived']);
  await sw().props.onChange(false);
  assert.equal(f.view.archivedFilter, 'default');
  assert.deepEqual(f.archiveWrites, ['show', 'default']);
  f.viewActions.setArchivedFilter('only');
  assert.equal(sw().props.checked, true);
  assert.deepEqual(ids(recent(f.renderArchiveTree())), ['archived']);
  assert.deepEqual(f.archiveWrites, ['show', 'default', 'only'], 'rendering only must not write show');
  await sw().props.onChange(false);
  assert.equal(f.view.archivedFilter, 'default');
  ```

- [x] 在 `apply()` 创建 **一个** `const archiveFallback = createSnapshotStore(undefined);`，随本次激活存活，不放模块全局。由 `registerArchiveSettings(ctx, archiveFallback)` 和 `makeSidebarChrome(scope, sidebar, archiveNotice, archiveFallback)` 共用。使用已有 `useSource`；正常宿主路径不订阅或更新降级值。

  ```js
  function useArchiveVisibility({ ready, store, snapshot }, archiveFallback) {
    const hostCanWrite = typeof store?.actions?.setArchivedFilter === 'function';
    const localMode = useSource(ready && !hostCanWrite ? archiveFallback : EMPTY_WORKSPACE_VIEW_SOURCE);
    const mode = localMode ?? snapshot?.archivedFilter ?? 'default';
    const write = !ready ? undefined
      : hostCanWrite ? mode => store.actions.setArchivedFilter(mode)
      : mode => archiveFallback.set(mode);
    return { mode, write };
  }
  ```

- [x] 从现有 `@deepseek-ai/dsh-client-ui-primitives` 解构 `Switch`。在 `PluginSupportSection` 附近定义贡献组件；在 `apply` 现有支持区注册附近调用。只有 keyed 本包 `page` 视图渲染；不注册一个新的组件启停开关，不使用用于覆盖单插槽的 `register()` 包装。

  ```js
  function registerArchiveSettings(ctx, archiveFallback) {
    if (!Switch) return undefined;
    return ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
      name: 'plugins.bundle.config',
      key: PLUGIN_PACKAGE
    }, function PluginArchiveSettings({ view } = {}) {
      if (view !== 'page') return null;
      return h(ArchiveSettingsSection, { ctx, archiveFallback });
    }));
  }

  function ArchiveSettingsSection({ ctx, archiveFallback }) {
    const { mode, write } = useArchiveVisibility(useWorkspaceView(ctx), archiveFallback);
    const [message, setMessage] = useState('');
    const titleId = useId();
    const label = '显示已归档对话';
    const onChange = async next => {
      if (!write) return;
      setMessage('');
      try { await write(next ? 'show' : 'default'); }
      catch (error) { setMessage('无法更改归档显示：' + errorText(error)); }
    };
    return h('section', { className: 'dsc-archive-settings', 'aria-labelledby': titleId },
      h('h4', { id: titleId }, '设置'),
      h('div', { className: 'dsc-archive-settings__card' },
        h('div', { className: 'dsc-archive-settings__row' },
          h('span', { className: 'dsc-archive-settings__label' }, label),
          h(Switch, { checked: mode !== 'default', disabled: !write, label, className: 'dsc-archive-settings__switch', onChange })),
        h(ErrorLine, { text: message })));
  }
  ```

- [x] 改 `SidebarChrome` 为 `const workspaceView = useWorkspaceView(ctx); const { store: view, snapshot: viewState } = workspaceView; const { mode: archivedFilter } = useArchiveVisibility(workspaceView, archiveFallback);`，给 `Tree` 同时传 `view: viewState` 和 `archivedFilter`。让 `WorkspaceTree` 参数接收 `archivedFilter = 'default'`；删除 `showArchived` state、旧 `archivedFilter` 局部派生和完整 checkbox 节点。保留 `onlyArchived / showArchivedRows` 与 `visible` 谓词，不写 `archivedSessionIds`。`fixture.render()` 给原有列表测试传入 `archivedFilter: (props?.view ?? view).archivedFilter`，再展开 `props`；将 `recent follows rename, activity, timestamps, archive visibility and removals` 里的点击替换为 `f.viewActions.setArchivedFilter('show')`，另用新回归测真实设置动作。加断言 `all(tree, byClass('dsc-archive-toggle')).length === 0`。

#### Reason

把唯一入口挂到介绍下方的官方配置槽，复用原生 `Switch` 和 `ErrorLine`。把本地降级的作用域提到插件激活层，消除详情与树的两份可写状态。

#### Risk

不能把 `only` 在读时变成 `show`，不能因为打开或关闭详情而写入设置。旧宿主只在可识别的原生条目就绪后允许内存降级；条目到达前开关禁用。原生动作恢复时以宿主当前值为准，不把降级态迁移进持久化。缺失配置槽或 `Switch` 时不做伪开关或改宿主 DOM。

#### Verification

先运行 `node --test --test-name-pattern="archived settings switch writes" scripts/test-sidebar-recents.mjs` 确认基线红测，构建后运行完整 `node --test scripts/test-sidebar-recents.mjs`。用同一夹具追加三项：未就绪的禁用开关不写值；旧实例无归档动作时设置和树跟随激活期内存值且宿主无写入；原生动作抛错时 `ErrorLine` 显示错误，开关继续反映已接受的快照，重试后清除。为归档/取消归档动作保留调用计数，点击新开关不增加计数。此阶段主题测试的旧复选框断言在 Step 3 处理。

### Step 3 — 用作用域样式匹配 Codex 设置行

#### Target

`src/style.css`（旧 `.dsc-archive-toggle` 与新增 `.dsc-archive-settings` 区域）、`scripts/test-theme.mjs`（解析 `CSS_TEXT` 的主题断言）；阶段构建刷新 `lib/client.js`。

#### Current Behavior

旧 checkbox 使用 11 px 文字和黑色 `accent-color`。宿主 `Switch` 语义可复用，但几何和默认 ON 色与 Codex 不同。`.dsc-ui button` 有通用 reset，不能让它成为此开关的样式依据。

#### Change

- [x] 先在 `scripts/test-theme.mjs` 的现有 `CSS_TEXT` 断言区域用以下断言替换旧 checkbox 的 `accent-color` 断言，保留全局 `--dsw-alias-brand-primary` 断言和其他颜色检查。

  ```js
  assert.doesNotMatch(css, /\.dsc-archive-toggle\b/);
  assert.match(css, /body\[data-dsh-codex-style\] \.dsc-archive-settings button\.dsc-archive-settings__switch\s*\{[^}]*width:\s*28px[^}]*height:\s*16px/);
  assert.match(css, /\.dsc-archive-settings button\.dsc-archive-settings__switch\[aria-checked="true"\]\s*\{[^}]*background:\s*#3a83f7/);
  assert.match(css, /\.dsc-archive-settings__switch > span:only-child\s*\{[^}]*width:\s*12px[^}]*height:\s*12px/);
  ```

- [x] 删除 `.dsc-archive-toggle` 及其 `input` 规则，保留 `.dsc-tree-scroll` 和支持区/来源顺序规则。在现有详情页样式附近加以下局部规则；沿用 `--cx-*` 令牌与 host 主题标记，不引用哈希类名，不给新设置区加 `.dsc-ui`。Codex 参考行是约 60 px 带说明的设置行（原版 markup 也有 64 px 最小行高的变体）；本次按 60 px、16 px 横向内边距还原单项设置，不抄原版其他页面高度。

  ```css
  .dsc-archive-settings {
    --dsc-archive-track-off: var(--cx-border-l3);
    color: var(--cx-text);
    font: 14px/20px var(--cx-font-sans);
  }
  body[data-dsh-codex-style][data-dsc-color-scheme="light"] .dsc-archive-settings {
    --dsc-archive-track-off: var(--cx-border-l1);
  }
  .dsc-archive-settings > h4 { margin: 0 0 12px; font: inherit; font-weight: 500; }
  .dsc-archive-settings__card {
    background: var(--cx-nested);
    border-radius: var(--cx-radius-2xl);
    box-shadow: inset 0 0 0 .5px var(--cx-border-l1);
  }
  .dsc-archive-settings__row {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 60px;
    padding: 12px 16px;
    gap: 16px;
  }
  .dsc-archive-settings__label { min-width: 0; overflow-wrap: anywhere; }
  body[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch {
    box-sizing: border-box;
    flex: none;
    width: 28px;
    height: 16px;
    padding: 2px;
    border-radius: var(--cx-radius-full);
    background: var(--dsc-archive-track-off);
    transition: background .15s ease;
  }
  body[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch[aria-checked="true"] { background: #3a83f7; }
  body[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch > span:only-child {
    width: 12px;
    height: 12px;
    background: #fff;
    transition: transform .15s cubic-bezier(.23, 1, .32, 1);
  }
  body[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch[aria-checked="true"] > span:only-child { transform: translateX(12px); }
  body[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch:focus-visible {
    outline: 2px solid var(--cx-focus);
    outline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    body[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch,
    body[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch > span:only-child { transition: none; }
  }
  ```

#### Reason

复用同一个宿主控件的语义和键盘行为，只对本行校准 Codex 28×16 px 轨道、12 px 白色滑块、12 px 滑移、ON 蓝色，以及随主题的 OFF 色；无需 SVG，也不改全局品牌色。

#### Risk

宿主更新可能改变滑块 DOM；选择器依赖当前已核对的单子元素，不依赖打包哈希。需用实际宿主 CSS 验证深浅色、缩放、焦点与禁用态，防止样式覆盖不生效或作用到其他开关。视觉相似度不是静态 CSS 测试能证明的。

#### Verification

`node --test scripts/test-theme.mjs` 在旧 bundle 中因旧 checkbox 仍存在而失败；构建后应通过。用 Step 4 的真实浏览器检查 `button` 计算尺寸、滑块、颜色和 `prefers-reduced-motion`；保留邻近组件开关的默认计算样式。

### Step 4 — 验证详情注册、联动和换绑

#### Target

`scripts/test-client.mjs::openModelPickerAsar`、`summaryBrowser`（复用其加载方式，不改摘要行为）；新增 `archiveSettingsBrowser` 和关联测试。补充 `scripts/test-sidebar-recents.mjs` 归档模式断言，仅在前述覆盖不足时补同范围测试。

#### Current Behavior

列表测试主要操作夹具动作和直接渲染，不能证明真实 React 订阅、键盘行为或宿主描述顺序。已有 Playwright 用例能加载安装包里的真实 React、DSH primitives 和 CSS。

#### Change

- [x] 增加 Node 注册测试 `archived settings registers only the bundle config page`：从真实 bundle 用 `loadClientExports` 暴露 `registerArchiveSettings`，覆盖注册键、槽名及 disposers；只在测试 require resolver 注入 `Switch` 哨兵（可扩展该 helper 的可选覆盖参数，其他调用照旧）。测试只注册一个 keyed 项，`component({ view: 'summary' })` 是 `null`，`page` 返回设置组件；调用释放后不留条目。无 `Switch` 的变体不注册，避免生出空配置区。在现有真实 `apply` 测试的 require resolver 中也提供 `Switch` 哨兵，并在 `slots.register` 记录里增加对 `{ name: 'plugins.bundle.config', key: '@xinxing1708/dsh-codex-style' }` 恰出现一次的断言，保留原测试关于支持区/更新入口的边界。
- [x] 加一个 `archived settings follows the real switch and host view subscription` 浏览器用例，沿用 `openModelPickerAsar`/`summaryBrowser` 的隔离路由，加载 host 模块、CSS 和构建后的插件 bundle。测试只暴露 `registerArchiveSettings/makeSidebarChrome/createSidebarPresentation/CSS_TEXT`，用生产设置贡献、真实 `Switch` 和实际 SidebarChrome；准备简化的介绍、`data-plugin-config` 以及相邻原生 `Switch`。用安装包提供的 `@deepseek-ai/dsh-client-ui-slots.SlotCore` 注册 root 的 `sidebar.workspaces`（single）、`main` 和 `plugins.bundle.config`（keyed），先放 `{ name: 'sidebar.workspaces', priority: -1 }` 覆盖条目；在测试中只为已声明的槽位加 `inject: (_name, mount) => mount()` 薄适配。随后注册带 Step 1 owner 标记的原生条目，用其 disposer 模拟移除、替换；`entriesOfSlot()` 仍只返回获胜条目，`getVersion/subscribe` 由真实目录发布。准备一个普通和一个归档 ID 的可观察目录（空项目与置顶，便于准确计数），以及有订阅计数的视图实例；保持快照与 actions 分离，在已登录实机之外不读写真实用户数据。
- [x] 在两处都挂载的情况下，验证：无原生实例时禁用 → 原生实例晚到自动启用 → 键盘切换只写一次并自动更新旁边侧栏 → 外部设为 `only` 时侧栏只剩归档且开关不回写 → 移除旧实例后不再接收它的更新 → 替换原生实例后读取新快照，旧实例订阅归零。测试销毁页面/卸载后解除自己新增的订阅。测试中的介绍/配置布局由夹具模拟，真实插件详情顺序仍须按第 5 节实机核验。

  ```js
  const toggle = page.getByRole('switch', { name: '显示已归档对话', exact: true });
  assert.equal(await toggle.count(), 1);
  await toggle.focus();
  await page.keyboard.press('Space');
  await page.waitForFunction(() => document.querySelector('.dsc-archive-settings__switch')?.getAttribute('aria-checked') === 'true');
  assert.deepEqual(await page.evaluate(() => window.archiveWrites), ['show']);
  assert.equal(await page.locator('.dsc-workspaces .dsc-thread.is-archived').count(), 1);
  const box = await toggle.boundingBox();
  assert.deepEqual([box.width, box.height], [28, 16]);
  ```

#### Reason

证明真实按钮与侧栏通过通知联动，而不是手动重渲染或点一下后只改复选框外观；同时确认没有劫持其他插件或组件的配置权。

#### Risk

浏览器夹具的跳过条件不能当成验证通过。保持隔离，不借用用户 Firefox。不要把模拟详情的顺序当成已完成实机验收；实机与本机环境版本需如实记录。

#### Verification

`node --test --test-name-pattern="archived settings" scripts/test-client.mjs scripts/test-sidebar-recents.mjs` 运行 Node 路径。为可选浏览器用例在 Git Bash 中设置 `DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'`，需要时按现有夹具配置 `DSC_PLAYWRIGHT_PATH`、`DSH_BROWSER_EXECUTABLE`，再运行 `node --test --test-name-pattern="archived settings follows" scripts/test-client.mjs`；记录实际 passed/failed/skipped。用 `page.emulateMedia({ reducedMotion: 'reduce' })` 和主题 body 标记验证关闭轨道、滑块及无 transition，继续保留相邻原生开关尺寸与颜色。

### Step 5 — 构建产物并完成范围检查

#### Target

`lib/client.js`；调用现有 `scripts/build.mjs` 与 `package.json` 的 `build/test` 命令，这两个文件不修改。更新本计划的 `Changed Files Tracking`、验证清单和执行日志。

#### Current Behavior

客户端发布和多项测试读已跟踪的 `lib/client.js`。构建脚本也会重写其他 Host/兼容文件；正常情况下无本次源码改动的生成文件不产生 diff。

#### Change

- [x] 用现有构建生成客户端；不手编辑 bundle，不提升版本，不改依赖锁。检查变更仅在第 4 节清单内；若构建带出未计划的内容，先停下记录差异和成因，不用重置去覆盖他人的修改。
- [x] 按下面顺序运行验证，保留退出码、通过/失败/跳过计数和实机说明，再据此填写执行日志和最终报告。

  ```sh
  npm run build
  node --test scripts/test-sidebar-recents.mjs scripts/test-client.mjs scripts/test-theme.mjs
  npm test
  node --check src/chrome.js
  node --check src/client.js
  node --check lib/client.js
  git diff --check
  git status --short
  ```

#### Reason

确保宿主真正加载新的设置入口、状态接线与样式；以最终生成物而不是只用源码 snippets 判定交付。

#### Risk

本地 ASAR、Playwright、浏览器未安装会导致视觉/键盘用例无法执行；版本并行变更可能影响 bundle diff。缺失的验证如实记为未执行，不以语法检查冒充 lint/typecheck。

#### Verification

构建、定向测试和全套测试退出 0，检查是否有失败或未执行项；`git diff --check` 无输出，工作区不出现额外修改。按第 5 节完成可用的实机验证，否则明确列出未覆盖场景。

## 4. Changed Files Tracking

以下 8 项与执行工作树的已跟踪差异和未跟踪计划文件一致。

| File | Action | Change |
| --- | --- | --- |
| `docs/plans/2026-12-09-archived-conversations-settings-switch-implementation-plan.md` | Add | 记录已批准的字段层级修正、实际变更和验证结果。 |
| `src/chrome.js` | Modify | 识别并订阅被覆盖的原生视图实例；共享归档模式，保留视图分组/排序。 |
| `src/client.js` | Modify | 在本包配置槽挂载原生 Switch，移除侧栏复选框，保留归档与撤销动作。 |
| `src/style.css` | Modify | 移除旧复选框规则，局部校准设置行与原生 Switch 的几何、配色及焦点。 |
| `scripts/test-sidebar-recents.mjs` | Modify | 覆盖三态筛选、写入异常、晚到禁用、激活期降级及不修改归档归属。 |
| `scripts/test-client.mjs` | Modify | 验证原生所有者、配置登记/清理、真实键盘行为、联动和重绑。 |
| `scripts/test-theme.mjs` | Modify | 验证局部开关样式及全局品牌色不变。 |
| `lib/client.js` | Modify | 用现有构建生成发布 bundle。 |

## 5. Verification Checklist

- [ ] **主流程（夹具通过；待桌面实机）：** 实机路径「自定义 → 插件 → DSH Codex Style → 设置」，介绍之后、组件列表之前，开关唯一；侧栏底部无复选框或空白占位。普通及归档夹具验证 `default → show → default`；点击开关不触发归档/取消归档。
- [ ] **关联流程（现有列表/注册测试通过；实机归档、取消归档与撤销未跑）：** 依次检查侧栏搜索、项目、置顶、最近、合并列表，以及排序/分组、归档、取消归档与撤销；会话摘要等现有组件开关、支持区和来源顺序不变。第三方包和非 `page` 没有此设置。
- [ ] **边界（除真实客户端重载持久化外，已做自动化验证）：** 宿主 preset `only`、外部写入、晚到、替换、缺动作、写入失败与重试。关闭/重开详情或收起/重开侧栏不重置；同一客户端重载沿用宿主持久化，旧宿主降级仅本次激活有效。
- [ ] **交互和视觉（夹具通过；同缩放对照、长标签与窄窗未做实机验收）：** Tab 可达、Space/Enter 单次切换、可访问名称与状态完整、焦点明显。用同一缩放对照 [Toggle](https://codex-design.beacon.host/audit/#toggle) 与 [Settings group](https://codex-design.beacon.host/audit/#settings-group)；记录深浅主题、开/关/禁用/减少动态效果、标签长短和窄窗。宿主原有开关不得改变。样式图形不需要 SVG，不使用 Firefox。
- [x] **Test：** 定向 `node --test scripts/test-sidebar-recents.mjs scripts/test-client.mjs scripts/test-theme.mjs`；全量 `npm test`。浏览器实跑和跳过项分别记录。
- [x] **Build：** `npm run build`；核对 `lib/client.js`、构建范围、`git diff --check` 和 `node --check` 结果。
- [x] **Lint（不适用）：** 基线无独立 lint 脚本；标记不适用，不新增工具链。
- [x] **Typecheck（不适用）：** 基线为 JS，无独立 typecheck 脚本；标记不适用，包内语法检查不等于类型检查。

## Plan Adjustment

### 宿主条目字段层级（已批准）

- **原计划：** Step 1 以 `options.locale`、`options.children` 识别原生工作区视图；夹具按该结构构造条目。
- **新发现：** 对本机安装包真实 `SlotCore` 做的只读探针显示，原生条目键是 `component, options, children, store, locale`，`options` 没有后两项识别字段；`entries()` 返回两项，`entriesOfSlot()` 只返回获胜的一项。原谓词未匹配，顶层谓词命中原生条目。
- **为什么调整：** 原谓词会让设置按钮持续禁用，并让侧栏无法绑定宿主实例；模拟成错误结构还会掩盖生产问题。
- **新增修改范围：** 无。仅在原定 `src/chrome.js`、`scripts/test-client.mjs` 和 `scripts/test-sidebar-recents.mjs` 中按真实顶层字段实现／验证，保持原生 `store.create()`、配置挂载与其余行为不变。

若后续发现原计划不准确、影响扩大或必须增加文件，暂停编码，记录原计划、新发现、调整原因和新增范围，等待确认后继续。

## Execution Log

### 基线

从 `codex/codex-design-five-fixes` 的 `9dc4945` 建立隔离工作树，复制本计划，执行 `npm ci`。设置 `DSH_ASAR` 后，未改代码的 `npm test` 退出 0：335 通过、0 失败、19 跳过（未显式配置 Playwright 的正文平滑用例）。

### Step 1 Completed

- **Modified:** `src/chrome.js`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes / Reason:** 按已批准的顶层字段识别原生所有者；复用并订阅宿主 store，不依赖覆盖条目或快照上的 actions。
- **Verification:** 原生所有者回归先在旧 bundle 上失败，构建后 1 通过；`scripts/test-sidebar-recents.mjs` 与 `scripts/test-sidebar-pins.mjs` 共 33 通过、0 失败。

### Step 2 Completed

- **Modified:** `src/client.js`、`src/chrome.js`、`scripts/test-sidebar-recents.mjs`、`lib/client.js`。
- **Changes / Reason:** 为本包配置页挂载原生 `Switch`，移除侧栏复选框；两处共享宿主模式，仅在已识别的旧宿主上使用激活期内存降级。没有修改归档归属或归档/撤销动作。
- **Verification:** 4 条归档设置用例先因入口缺失失败；构建后，列表与置顶测试共 37 通过、0 失败。验证了三态行为、未就绪禁用、降级、错误和重试。

### Step 3 Completed

- **Modified:** `src/style.css`、`scripts/test-theme.mjs`、`lib/client.js`。
- **Changes / Reason:** 只为新设置行应用 Codex 几何与色彩，清理旧复选框规则，不修改全局品牌色。
- **Verification:** 新主题断言先因旧规则仍在而失败；构建后 `node --test scripts/test-theme.mjs`：17 通过、0 失败。

### Step 4 Completed

- **Modified:** `scripts/test-client.mjs`。
- **Changes / Reason:** 验证包名限定的 `page` 配置贡献、卸载与无 Switch 分支；隔离浏览器加载 DSH `0.2.2-rc.5` ASAR 的 React、Switch、SlotCore 和 CSS，用合成目录核验两处真正订阅。
- **Verification:** 按 `archived settings` 筛选的 Node 轮次 5 通过、0 失败、1 跳过；提供 ASAR 后浏览器用例单独实跑 1 通过、0 跳过。覆盖 Tab/Space/Enter、单次写入、只读 `only`、外部更新、晚到和替换、订阅清理、侧栏/详情重新打开、深浅主题、减少动态效果及相邻开关不变。

### Step 5 Completed

- **Modified:** `lib/client.js` 由构建刷新；本计划记录实际变更及验证。
- **Build:** `npm run build` 退出 0。`lib/client.js` 由现有构建生成；其余生成物、版本、依赖、配置与原工作树未被本轮修改。
- **Targeted:** `node --test scripts/test-sidebar-recents.mjs scripts/test-client.mjs scripts/test-theme.mjs` 退出 0，110 通过、0 失败、0 跳过；使用本机 ASAR 与 Chromium。
- **Full:** 与基线相同配置（仅设置 `DSH_ASAR`）的 `npm test` 退出 0，342 通过、0 失败、19 跳过；归档设置的浏览器用例实际运行并通过。
- **Optional browser runs:** 首次全量显式启用 Playwright 时 341 通过、20 失败：19 个正文平滑用例找不到默认 Edge，另 1 个正文工具详情用例未捕获到动画，隔离复跑通过。设 `DSC_BROWSER_CHANNEL=chromium` 后全量 360 通过、1 失败、0 跳过，19 个正文平滑用例均通过；唯一失败的既有 Markdown 流式时序用例在隔离复跑所属文件时 2 项全通过。上述正文实现和测试未修改，未将并发失败隐藏为跳过。
- **Scope / syntax:** `node --check` 对 `src/chrome.js`、`src/client.js`、`lib/client.js` 和 3 个修改的测试文件均退出 0；`git diff --check` 无输出；实际变更与第 4 节一致。无独立 lint/typecheck。未提交、推送或合并。
- **Desktop acceptance:** 已只读核对安装包 `PluginManagerPage.tsx` 中介绍 → 本包配置 → 组件列表的渲染顺序，浏览器夹具使用简化的详情布局。未运行真实桌面验收，也未读写日常配置或真实会话；真实路径与布局、重启后持久化、实机归档/撤销和窄窗视觉仍待验证。
