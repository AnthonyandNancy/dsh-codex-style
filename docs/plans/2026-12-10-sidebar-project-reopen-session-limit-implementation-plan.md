# Implementation Plan

- **主题：** 左侧栏单个项目重开时恢复默认五条会话
- **状态：** 已获执行和本地合并授权；工作树实施和验证已完成。
- **基线：** 调查时内层仓库 `main` 为 `84fecfd`。下文路径均相对包含 `package.json` 的仓库根目录。
- **执行方式：** Superpowers `writing-plans`；获批后使用 `executing-plans` 按顺序执行，按 `test-driven-development` 先红后绿。从本地 `main` 创建隔离工作树，先执行和验证，再一次性登记实际改动及各步骤证据。仅合并回本地 `main`，不推送或发布；范围变化须重新审批。
- **技术栈：** DSH/Cordis 插槽、React 本地状态、Node.js ≥20 / `node:test`、现有客户端构建脚本。

## 1. Goal

在分项目显示的左侧栏中，点某个项目的「展开显示」，再点该项目文件夹关闭并重开时，只显示该项目当前可见顺序的前五条会话（不足五条则显示全部）。超过五条时重新显示「展开显示」，点击仍按现有规则每次多显示 20 条。

**不包含：** 修改「项目」总区或「最近」的开合与分页、其他项目的条数、原生 DSH 或其持久化设置、排序／归档／置顶／搜索规则、会话选中与导航、图标、样式、动效或文案。不引入原生因当前、运行中或待定位会话而抬高展示条数的规则。不引入新依赖、抽象、发布动作或无关重构。

**成功标准：** 单个项目从部分或全部展开状态关闭并重开，第一帧即恢复到前五条；超出的会话仍可再次展开，其他项目和「最近」的条数不变。五条及以下不显示多余按钮，不切换当前会话。

## 2. Current Understanding

- `src/client.js:2712` 注册 `sidebar.workspaces`；`src/chrome.js:379–389,634` 的 `makeSidebarChrome` 为停靠和浮动侧栏共用同一个 `WorkspaceTree` 实现，并传入归档过滤及视图排序配置。
- `src/client.js:1412–1423,1617–1687`：树订阅宿主 `ctx.workspaces.list`（项目、会话归属、归档和置顶 ID）和 `ctx.sessions.list`（会话详情）。项目成员先按当前自动/手动规则排序，再过滤为 `groups.projects`；`activeProjectOrders` 不受显示条数影响，供完整排序与拖拽使用。
- `src/client.js:1688–1700,1906–1965`：`open` 来自 `expanded[workspaceId]`，无记录时沿用当前会话的项目归属；显式收起优先。项目行用 `projectLimits[workspaceId] ?? PROJECT_SESSION_LIMIT` 裁剪 `children`，基线为 5。文件夹点击只写 `expanded`；项目内「展开显示」增加 20 条，项目内「收起」恢复 5 条。
- `src/client.js:1116–1128,2078–2094`：`ProjectFold` 折叠时立即让子树不可交互，正常保留行约 180 ms 播放过渡，再卸载。两个状态都属于父级 `WorkspaceTree`，因此卸载行不会复位条数。「项目」总区和「最近」复用折叠组件但使用独立状态。
- 已只读用发布产物复现 `5 → 25 → 关闭 → 重开 25`；预期是重开 5。现有 `scripts/test-sidebar-recents.mjs` 基线 65 通过，已有分页和「最近」重开保留页数用例，但无单项目重开复位用例。该夹具读取的是 `lib/client.js`，不是源码。
- 本机原生 DSH `0.2.2-rc.5` 的工作区代码在折叠时清除手动展开量，基础值为 5；它还可能因活动会话提高基线。本次只恢复确认的五条行为。直接改动仅限单项目点击回调、定向测试和生成产物；上述其他模块均只检查、不改。

## 3. Implementation Steps

### Step 1

#### Target

`scripts/test-sidebar-recents.mjs`：在现有项目分页用例旁增加一个 `node:test` 回归，复用 `fixture`、`paginationData`、`openProject` 和树查询帮助函数。

#### Current Behavior

现有项目分页用例检查 `5 → 25 → 45 → 47` 和列表底部「收起」，没有走文件夹的关闭、重开路径。

#### Change

- [x] 在现有项目分页用例后追加以下用例。第二个项目仅扩充本用例的输入，不改共享 fixture。关闭和重开之间重新渲染，避免重复调用旧的按钮回调。

```js
test('reopening a project resets only its own session limit', async () => {
  const data = paginationData();
  const otherIds = ['project-2-only', ...data.main.slice(1)];
  const f = await fixture({
    ...data,
    workspaces: {
      ...data.workspaces,
      items: data.workspaces.items.map(workspace => workspace.workspaceId === 'p2'
        ? { ...workspace, sessionIds: otherIds }
        : workspace)
    }
  });
  const toggle = tree => all(project(tree, 'p1'), byClass('dsc-project-main'))[0];
  let tree = f.render();

  openProject(tree, 'p2');
  tree = f.render();
  moreButton(project(tree, 'p2'), 'project').props.onClick();
  tree = f.render();
  assert.deepEqual(ids(project(tree, 'p2')), otherIds.slice(0, 25));
  assert.deepEqual(ids(project(tree, 'p1')), data.main.slice(0, 5));

  for (const pageSizes of [[25], [25, 45, 47]]) {
    for (const size of pageSizes) {
      moreButton(project(tree, 'p1'), 'project').props.onClick();
      tree = f.render();
      assert.deepEqual(ids(project(tree, 'p1')), data.main.slice(0, size));
    }

    toggle(tree).props.onClick();
    tree = f.render();
    assert.equal(toggle(tree).props['aria-expanded'], false);
    assert.deepEqual(ids(project(tree, 'p1')), []);

    toggle(tree).props.onClick();
    tree = f.render();
    assert.equal(toggle(tree).props['aria-expanded'], true);
    const reopened = ids(project(tree, 'p1'));
    assert.equal(reopened.length, 5, 'reopened project shows its first five sessions');
    assert.deepEqual(reopened, data.main.slice(0, 5));
    assert.ok(moreButton(project(tree, 'p1'), 'project'));
    assert.deepEqual(ids(project(tree, 'p2')), otherIds.slice(0, 25));
  }
});
```

#### Reason

先在未修复的产物上证明用例能捕捉问题，并锁住部分/全部展开、二次展开和项目隔离。断言会话 ID 而非只测数量，保护前五条的顺序。

#### Risk

夹具的 `all()` 只模拟折叠完成的树，不验证动画；动画按 Step 3 单独验证。若 `DSH_RECENTS_BUNDLE` 指向其他产物，测试会读错对象。

#### Verification

- [x] 在未改源码、未重新构建且未设置 `DSH_RECENTS_BUNDLE` 时，运行 `node --test --test-name-pattern="reopening a project resets only its own session limit" scripts/test-sidebar-recents.mjs`。
- [x] 预期定向用例只在「reopened project shows its first five sessions」断言失败，实际 25、预期 5。若通过或因夹具错误失败，不进入 Step 2。

### Step 2

#### Target

`src/client.js:1957`：`makeWorkspaceTree` 内 `projectRow` 的 `.dsc-project-main` 按钮，只改 `onClick`。

#### Current Behavior

点击时清理悬浮卡、会话菜单和项目菜单，然后切换 `expanded`；项目的 `projectLimits` 仍保留上次值。

#### Change

- [x] 用以下处理替换按钮的现有 `onClick`。保留按钮其他 props、子节点、`open` 的计算和现有展开更新逻辑。

```js
onClick: () => {
  hideHover();
  setMenu(null);
  setProjectMenu(null);
  if (!open) {
    setProjectLimits(previous => {
      if (!Object.hasOwn(previous, w.workspaceId)) return previous;
      const next = { ...previous };
      delete next[w.workspaceId];
      return next;
    });
  }
  setExpanded(previous => ({
    ...previous,
    [w.workspaceId]: !(previous[w.workspaceId] ?? w.sessionIds.includes(currentId))
  }));
},
```

#### Reason

当前项目由关转开时，只删除自己的条数记录，同一次点击同时更新展开状态。渲染自然回退到已有的 `PROJECT_SESSION_LIMIT`，无需更改分页、数据、组件生命周期或添加 effect。尚无记录的项目不产生多余更新。

#### Risk

在关闭时复位会提前裁剪动画中的长列表；全量清空则会影响其他项目。此处只在重开分支按 `workspaceId` 复位，并让两份状态更新各自保持纯函数。

#### Verification

- [x] 运行 `node --check src/client.js` 并检查 diff，仅单个按钮回调变化。此步只验证源码语法和范围；功能通过以 Step 3 构建后的绿测为准。

### Step 3

#### Target

用 `scripts/build.mjs` 生成 `lib/client.js`，验证新产物；不修改构建脚本、`package.json` 或浏览器测试文件。

#### Current Behavior

`package.json` 把客户端入口指向 `lib/client.js`；Step 2 修改源码后，磁盘上的旧产物仍会保留重开 25 条的行为。

#### Change

- [x] 构建前运行 `git status --short -- lib`；若已有未授权改动，先暂停、保护现有差异，走 `Plan Adjustment`。否则运行 `npm run build` 同步生成产物，不直接编辑 `lib/client.js`。
- [x] 检查生成差异只涉及 `lib/client.js`；构建脚本虽会重写其他 `lib/` 文件，预期它们没有内容变化。若出现额外差异，暂停并走 `Plan Adjustment`，不把其他变化并入此次修复。

#### Reason

客户端发布入口和测试都消费生成产物。用同一个构建产物验证可防止出现源码修好、安装包仍保留旧行为的情况。

#### Risk

浏览器依赖不可用时，已有用例会跳过；`node:test` 的树测试不能证明过渡动画效果。不要把跳过或未做的实机检查记成通过。

#### Verification

- [x] 运行 Step 1 的同一条定向命令，期望新增用例通过；再运行 `node --test scripts/test-sidebar-recents.mjs`（以当前基线预计 66 通过）和 `npm test`，记录实际通过、失败、跳过数。
- [x] 执行 §5 的浏览器或桌面交互检查；运行 `git diff --check`、`git status --short`，核对范围与 §4 一致。

## 4. Changed Files Tracking

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-10-sidebar-project-reopen-session-limit-implementation-plan.md` | Add | 新增审批计划，并集中记录实际改动、验证和步骤结果。 |
| `lib/client.js` | Modify | 用现有构建脚本同步单项目重开复位逻辑。 |
| `scripts/test-sidebar-recents.mjs` | Modify | 覆盖部分/全部展开后的重开、再次展开及另一项目不受影响。 |
| `src/client.js` | Modify | 只在单个项目重开时清除它的条数覆盖，恢复默认五条。 |

## 5. Verification Checklist

- [x] **主流程：** 项目超过 5 条时，首次打开显示前 5 条；分别在只展开一批和全部展开后关闭、重开，均恢复前 5 条，能继续点「展开显示」，每次仍多显示 20 条。
- [x] **关联流程：** 另一个项目已展开的条数不变；「项目」总区折叠和项目数量分页保持原行为；「最近」重开保留页数。当前会话不被切换；搜索能找到未显示的会话。用已有用例检查按最近更新/手动排序、置顶/归档过滤及拖拽保存完整顺序。
- [x] **边界：** 0 条显示原有空态；少于或恰好 5 条没有「展开显示」；6 条时默认 5 条、可展开到 6，重开仍为 5。正常动画下关闭长列表不先跳短；180 ms 内快速重开不闪出旧条数。开启减少动态效果时，等价交互仍正确。
- [x] **Test：** Step 1 在旧产物红测；Step 3 在新产物绿测。运行 `node --test scripts/test-sidebar-recents.mjs`、`npm test`。有 DSH ASAR 与 Playwright/Chromium 时运行下方开合浏览器用例；既有用例覆盖图标和可见性；另用同一宿主 ASAR 的 React/CSS 及 Chromium 夹具验证长列表保留和快速重开。
- [ ] **独立 DSH Desktop 复核：** 未装入日常 DSH 配置，也未做完整 DSH Desktop 应用手测。
- [x] **Build：** `npm run build` 成功；核对生成差异限于 `lib/client.js`。
- [x] **Lint：** `package.json` 无独立 lint 脚本，不新增；运行 `git diff --check` 检查差异格式。
- [x] **Typecheck：** 本改动为 JavaScript，`package.json` 无独立 typecheck；不新增。运行 `node --check src/client.js`，构建另有 bundle 语法检查，不将两者记成类型检查。

Git Bash 下的既有浏览器用例（`DSH_ASAR` 按本机安装调整；若未探测到浏览器依赖，用既有 `DSC_PLAYWRIGHT_PATH`／`DSH_BROWSER_EXECUTABLE` 指定）：

```bash
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
  node --test --test-name-pattern='project visual parity: hover heading and folder states' scripts/test-client.mjs
```

## Plan Adjustment

执行未调整实现方案，也未扩大文件范围。执行中发现原方案不准确、影响范围扩大或需修改额外文件时，立即暂停，在此记录**原计划、新发现、调整原因、新增修改范围**，用户确认后才继续。

## Execution Log

从本地 `main@84fecfd` 建立隔离工作树；`npm ci --no-audit --no-fund` 安装依赖。改前 `npm test`：387 通过、0 失败、160 跳过。

### Step 1 Completed

- **Modified:** `scripts/test-sidebar-recents.mjs`。
- **Changes:** 新增部分/全部展开后重开、再次展开与项目隔离测试。
- **Reason:** 已有测试只检查会话列表末尾的「收起」，没有点文件夹关闭重开。
- **Verification:** 源码和产物均未修改时，定向回归在目标断言失败：实际 25 条、预期 5 条。

### Step 2 Completed

- **Modified:** `src/client.js`。
- **Changes:** 仅在 `.dsc-project-main` 将文件夹由关切换为开时，删除当前项目的条数记录。
- **Reason:** 重开首帧回到五条；关闭过渡、其他项目和「最近」行为不变。
- **Verification:** `node --check src/client.js` 和 `git diff --check` 通过，差异仅为目标回调。

### Step 3 Completed

- **Modified:** `lib/client.js`；此文档于验收后一次性回填。
- **Changes:** 用现有构建同步客户端入口，其他生成文件无内容变化。
- **Reason:** 侧栏运行和测试读取同一构建产物。
- **Verification:** 构建、客户端产物语法检查、新增定向绿测、66 项侧栏测试和差异检查通过。初次全量为 388 通过、0 失败、160 跳过。既有 ASAR + Chromium 文件夹开合用例通过；临时内存夹具 2 项通过，验证总区/「最近」与搜索的独立性，以及关闭时保留 25 条、约 4 ms 快速重开首帧为 5 条、正常/减少动态效果、0/3/5/6 条边界和未切换当前会话。未新增验证文件，未做完整 DSH Desktop 应用手测。

### Integration Checkpoint

- 执行期间本地 `main` 前移到 `3bd5b3c`（通知历史）。该提交不改变项目点击、分页夹具和构建脚本；在隔离工作树同步后复验，不将通知相关改动计入此次修复。
- 重新构建后的客户端产物与 Git 自动合并结果字节一致；`node --check`（源码和 bundle）及 66 项侧栏测试通过。使用已安装 DSH ASAR + Chromium 实跑文件夹开合与新增的两个通知作用域用例：3 通过、0 跳过。
- 合并前在最新基线上运行 `npm test`：388 通过、0 失败、162 跳过；默认跳过由现有环境/配置条件决定。合并后在本地 `main` 复跑，结果见最终交付报告。
