# Implementation Plan

- **主题：** Windows Codex 侧栏会话右键菜单与项目「…」菜单
- **版本与状态：** 2026-12-10 v2，已纳入用户确认方向的「复制」二级菜单。用户已批准 Coding Execution，并确认下文工作树基线及合并调整。
- **基线：** 内层仓库 `dsh-codex-style/`，`main` @ `bbacd66`；调查使用 DSH `0.2.2-rc.5` 和 Windows Codex `26.1120.6357.0`。以下均为仓库相对路径。
- **执行方式：** 用户明确批准后，用 Superpowers `executing-plans`、`test-driven-development` 按顺序执行。每项先写定向回归用例、确认预期失败，再做最小修改并重跑。技术栈保持 React `h()`、Cordis、CSS、Node.js `node:test` 与已有 Playwright 宿主夹具。

## 1. Goal

将**侧栏会话右键及其「复制」二级菜单**、**项目「…」菜单**对齐 Windows Codex 图二、图四和后补的「复制」面板参考；功能只对齐 DSH 已提供的能力。

| 对象 | 成功标准 |
| --- | --- |
| 会话右键 | 保持指针点及键盘触发锚点。呈现「重命名 R、置顶／取消置顶 P｜分叉对话｜复制组｜归档 A／取消归档」，仅非空组之间有分隔线。归档会话不显示置顶，取消归档不标 A。分叉、改名、置顶、归档及撤销沿用现有 DSH 流程。 |
| 会话「复制」 | 有两项或三项可用时，打开「复制 ▸」，子项依次为「复制会话 ID」「复制为 Markdown」「复制工作目录」中可用的项；仅一项时直接显示其动作，零项时省略整组。三项均指向右键行，不指向当前会话或项目根目录。父子菜单支持鼠标通行、键盘展开、逐层关闭及回焦，结果沿用宿主剪贴板和反馈。 |
| 项目「…」 | 保持独立按钮、内容测宽和边缘翻转。呈现「编辑 E｜在资源管理器中打开 O｜上移、下移｜移除项目」。只有宿主能打开目标目录时才使用「打开」文案；可确认原生入口缺失时，保留有能力执行的旧版「在文件资源管理器中显示」。排序属 DSH 保留项，不叫「置顶」。 |
| 外观与交互 | 同 Windows 缩放、应用缩放、语言、主题和背景下，逐项对照面板轮廓、行高、文字／图标／右列、分隔线、材质、锚点、焦点和碰撞处理。只对比共同支持的项目，不用占位补高度。打开菜单时浮动侧栏可操作；关闭后恢复原收起行为。 |
| 兼容与数据 | 三个面板复用插件现有浮层；只解析宿主动作，不调 `contextMenus.open`。权限、目标和路径变化不能触发过时动作；复制提供者缺失时按可用项数降级，既有业务命令不因该能力缺失而阻断。 |

**不包含：** 手动标记未读、Codex 项目／分区移动、分享或复制深度链接、新窗口打开指定会话、永久删除、项目置顶或项目级批量归档；不拿完成提醒、排序、单次归档模拟这些动作。不新增「项目」和「创建聊天分支」二级层，也不改变会话标题菜单。视图选项、项目／会话悬浮卡、导航轨道、通知、设置、选择器、宿主服务与全局快捷键不改，只回归。无新依赖、新业务 store、全局样式调整、范围外重构、版本更新或发布。

## 2. Current Understanding

| 链路 | 现状、数据所有权与下游 |
| --- | --- |
| 会话触发与状态 | `src/client.js:1176–1629` 的 `makeWorkspaceTree` 读取 `ctx.sessions.list`、`ctx.workspaces.list`、`ctx.uiSession.sessionStatus`、`ctx.layout.panelInfo` 和完成提醒。行右键／菜单键／Shift+F10 → `openThreadMenu` → 捕获会话和 `menuAnchor` → `Popover`（点定位，常规宽 228px）→ 四项 `Option`：重命名、置顶切换、分叉、归档切换。项目、置顶、最近和搜索可能出现同一个 ID，其触发 DOM 不同；`memberships` 及 `workspaceOf` 继续服务详情及搜索。 |
| 会话执行 | `src/client.js:1335–1367,1606–1610`：改名通过 `sessions.using(id, { source: 'workspaceOperation' }, …)` 调会话绑定；`uiWorkspace` 执行置顶、分叉和恢复；`archive.request` 保留活跃工作拒绝／确认、停止后归档、通知及撤销。目录变更被置顶／最近／搜索／归档视图、`src/notifications.js` 和 `src/session-summary.js` 消费。 |
| 项目触发与状态 | `src/client.js:1545–1629`：项目「…」保存项目对象和 `projectAnchor`，`Popover` 使用 `width: 'max-content'`、`placement: 'bottom-start'`。依次编辑、旧版路径 reveal、上移／下移、移除。旧路径经 `revealWorkspace` 调 `ctx.remote.session.openWorkspacePath({ path, action: 'reveal' })`，与项目悬浮卡共用。排序经 `moveMenuProject` / `workspaces.insertBefore`，按完整目录算落点；移除继续经确认和共享 `removalActions`，只移除注册，不清理文件或会话。 |
| 原生动作适配 | DSH `dsh-client-ui-context-menu/src/client/{types.ts,registry.ts}` 的 `ctx.contextMenus.resolve(target)` → `{ source, ready, select, dispose }`。注册表按贡献与动作生成 ID；`select` 拒绝禁用项及父项，成功分派时自行释放并由宿主执行与反馈。项目 `open-in-app.workspace/reveal` 实际调用 `directories.launch(manager, path)`，不同于旧版无应用参数的 reveal；不可用或加载失败不应绕过。 |
| 复制三条原生链路 | ① `dsh-client-ui-workspace/src/client/session-actions/context-menus.tsx:55–58`：`{ kind: 'session', value: { sessionId, displayTitle } }` → `session.id/copy`。② `dsh-session-log-export/src/client/index.ts:62–71`：`{ kind: 'sessionHeader', value: { sessionId } }` → `session-log-download.export/copy`。它现在属于会话标题菜单，不会从 `session` 类型解析得到；复用导出、忙碌状态、剪贴板和提示。③ `dsh-client-ui-open-in-app/src/client/context-menus.tsx:88–104`：`{ kind: 'directory', value: { sessionId, path: cwd } }` → `open-in-app.directory/copyPath`。`cwd` 取该会话在 `ctx.sessions.list` 的绝对路径；宿主 `dsh-client-ui-sidebar-files/src/client/FilesBody.tsx:75–76` 就用 `cwd` 打开该类菜单，`dsh-util-workspace-path/src/index.ts` 对绝对路径原样返回。缺目录、无贡献或禁用时不伪造复制项。 |
| 权限和快捷提示 | 宿主已有 `ctx.remoteAccess.source(kind, id, endpoint)` 状态源；会话原生贡献按权限、置顶和归档状态刷新，项目编辑／移除也按宿主检查。原生 `commandId` 可用于读取有效快捷键，但不是传目标或执行命令的接口。此次 R/P/A、E/O 是菜单内访问键，只在可见、可用的对应行上呈现和响应；不读取修改全局绑定来模拟这些字母。 |
| 门户和样式 | `src/client.js:431–436,487–735` 的 `Option` 没有独立右列；`Popover` 已负责定位、夹紧、滚动、外点、方向键及 Escape。 `src/chrome.js:239–278,371–604` 的浮动侧栏通过 `hold` 取消、`leave` 安排 140ms 自动收起；React portal 的捕获链已经用于外点判定。「视图选项 → 聊天排序方式」和「设置 → 帮助」提供现成的父子 `Popover` 引用、定位、ArrowLeft／Right 与回焦用法；只借用调用方式，不修改这两个入口。`src/style.css:819–826,945–980` 两菜单共用紧凑命令行，会话另有圆角和玻璃分支；生成客户端由 `scripts/build.mjs` 写入 `lib/client.js`。 |
| 对照与测试 | Windows 原版组装：`163341.a0e14d03d9.js`（项目）、`948973.ab8f9e03bc.js`（会话）；主面板以用户图二／四为目标，复制子面板对照后补截图（裁图 409×334，不是 CSS 尺寸）。[design.md](https://codex-design.beacon.host/design.md)、[CSS](https://codex-design.beacon.host/codex-design.css)、[markup](https://codex-design.beacon.host/app-markup.json) 与[审计](https://codex-design.beacon.host/audit/)只供通用尺寸和材质参考，不用 macOS 图例推定 Windows 顺序。现有宿主 ASAR Playwright 夹具及排序、移除、悬浮卡、归档回归均在 `scripts/test-client.mjs`。 |

**修改边界：** 只允许手改本文档、`src/client.js`、`src/chrome.js`、`src/style.css`、`scripts/test-client.mjs`，以及在两菜单确有缺失字形时补 `assets/icons.json` 对应资产；`lib/client.js` 仅由构建生成。其余文件如需内容差异，先走 Plan Adjustment。保留现有 `CHANGELOG.md`、`README.md`、`lib/client.js`、`package-lock.json`、`package.json` 的未提交改动及未跟踪的通知模板计划；`lib/client.js` 既有改动为版本字面量，生成后复核未被回退。禁止顺手暂存、重置或覆盖用户改动。

## 3. Implementation Steps

### Step 1 — 锁定基线、审批门和测试环境

#### Target

`package.json`、`scripts/build.mjs`、`scripts/test-client.mjs` 的 `workspaceOverlayFixture`、`archiveSettingsBrowser`、`modelPickerBrowserSkip`；仅核对，不改这些文件的基线。

#### Current Behavior

两个夹具读取 `lib/client.js`；仅改源码不会使浏览器用例读取到修改。构建重写多项 `lib/` 产物，而当前工作区已有未提交版本改动。

#### Change

- [ ] **获批后**重查 `git status --short --branch`、`git rev-parse --short HEAD`、`git diff --stat` 和 `git diff -- lib/client.js package.json`。按 `using-git-worktrees` 检查执行环境；不得通过重置或丢弃改动取得干净基线。若隔离基线无法保留获批的现有工作，暂停说明，等确认再切换。
- [ ] 在测试 shell 设置 `DSH_ASAR`（调查路径 `D:/Program Files/DeepSeekHarness/resources/app.asar`）、`DSC_PLAYWRIGHT_PATH`（实际可加载的 Playwright 模块路径）、`DSH_BROWSER_EXECUTABLE`（实际可启动的 Chromium/Edge 路径），并确认项目依赖已安装。记录已安装版本和 Windows 应用缩放；不修改本机永久配置。
- [ ] 在未改源码时运行下列基线命令，记录通过、失败、跳过数。若构建引入计划外的产物内容差异，先暂停，不还原他人文件：

  ```sh
  npm run build
  node --test --test-name-pattern='thread context menu keeps|project commands use menuitem|intrinsic project Popover' scripts/test-client.mjs
  ```

#### Reason

区分原有工作区、原有测试结果和本次改动，确保红／绿测试读的是对应生成包。

#### Risk

缺少宿主或浏览器会导致用例跳过；全体生成产物不等于全体内容变更。未核实成功的基线不得记作通过。

#### Verification

目标三条用例实际执行，记录命令、退出码及基线限制。用 `git diff --name-status` 确认源码仍未改动，且没有新增非预期生成内容。

### Step 2 — 分组会话动作与单项复制，建立原生动作解析

#### Target

`src/client.js` 的 `makeWorkspaceTree`、`openThreadMenu`、会话 `Popover`、`togglePin`、`toggleArchive`；`scripts/test-client.mjs` 的 `workspaceOverlayFixture`、`archiveRow`。

#### Current Behavior

四个动作连续渲染；回调直接捕获会话行数据；无宿主复制入口，也不按原生会话菜单的已归档置顶规则过滤。

#### Change

- [ ] 在夹具加可选 `ctx.get('contextMenus')` stub，记录 `resolve` 的 target、`select` 的 ID、`dispose` 和取消订阅次数。stub 区分同步条目、延迟发布、撤回条目和禁用；不注入新的全局 hook。新增 `sidebar thread menu uses captured target and host copy ID`：在 Markdown 和目录贡献均缺失的兼容场景，对非当前行打开菜单，直接点击「复制会话 ID」，断言解析目标为该行的 `{ kind: 'session', value: { sessionId, displayTitle } }`，选中 `session.id/copy` 且只调用一次；保持原当前会话。新增 `sidebar thread menu hides actions on archived or forbidden targets`，给 stub 注入归档与权限变化并断言置顶／权限不足项消失。
- [ ] `openThreadMenu` 保留点／键盘锚点；在每次打开存唯一 occurrence、会话 ID、触发 DOM、初始标题和点。不用当前选中会话代替捕获 ID。渲染和选择时从宿主最新快照检查目标；目录已 ready 且 ID 不存在、触发行断开、侧栏变为非活跃或连接重置时关闭，不导航或提交。避免旧 occurrence 的事件关闭后开的菜单。
- [ ] 在 `src/client.js` 加菜单专用 `useSidebarMenuResolution(ctx, occurrence, target)`：无目标、无可选服务时返回空状态；每次 occurrence 的每个固定 target 槽各调用一次 `ctx.get?.('contextMenus')?.resolve(target)`，不因悬停、焦点或普通重绘重建目标。返回 `{ items, select(id) }`，无有效目标时给空 items；`ready` 只表示初始准备结束，不表示条目存在或动作成功。读取 `source.getSnapshot()`，订阅后再读取；发布和选择绑定 occurrence 与 target。cleanup 先取消订阅，再 `dispose()`，忽略迟到发布。解析异常沿既有错误通道反馈。`select(id)` 再查该实例当前快照及最新业务目标；只在请求发给仍有效的实例时返回 `true`，并防止一次 occurrence 重复分派。调用方随后关闭，不得先关闭再 `select`。以 `canSelectNative(item)` 判断叶子；Step 2 只有会话 ID，Step 3 按同规则扩展：

  ```js
  const canSelectNative = item => Boolean(item && !item.disabled && item.children === undefined);
  const copyId = sessionResolution.items.find(item => item.id === 'session.id/copy');
  // 只在 canSelectNative(copyId) 时写出 ID 行；该行的 onClick：
  if (sessionResolution.select('session.id/copy')) closeThreadMenu();
  ```

- [ ] 保留重命名、置顶切换、分叉、归档切换的现有回调。对这些回调用 `remoteAccess.source('session', id, endpoint)` 的订阅和选择时检查，复用 `session/rename`、`session/fork`、`workspace/pinSession`／`unpinSession`、`workspace/archiveSession`／`unarchiveSession` 契约；服务缺失时保留当前宿主调用及错误提示，不把旧宿主视作明确拒绝。归档时过滤置顶。分组渲染在 `Popover` 内完成：组织、分支、复制、归档，过滤空组再插入 `role="separator"`。复制只用原生选择，不调用全局快捷键，不用复制链接替代。

#### Reason

补齐 DSH 已有的真实动作，同时保持原 Mini Plan 指定的业务权限、归档对话框和 Codex 分组。

#### Risk

会话在多组出现、权限回收、宿主重新载入时可能出现错目标或旧回调；原生规定的 `select` 自带释放，插件侧 cleanup 应幂等，不提前释放后再选择。

#### Verification

先运行、确认新增测试如预期失败，再修改并重跑：

```sh
npm run build
node --test --test-name-pattern='sidebar thread menu|archive dialog:' scripts/test-client.mjs
```

要求目录变化不串 ID，取消归档仍走宿主，运行中归档仍先确认；取消与撤销行为和既有用例一致。缺少 registry 的夹具无复制行且既有动作可用。

### Step 3 — 接入 Markdown 和工作目录，完成「复制」父子菜单

#### Target

`src/client.js` 的 `openThreadMenu`、`WorkspaceTree` 会话菜单分组、Step 2 的 `useSidebarMenuResolution`、`Popover`、`menuFocusItems`；新增会话复制触发行和子面板。`src/style.css` 加子层与箭头专用样式，统一校准在 Step 6。`scripts/test-client.mjs` 扩充 `workspaceOverlayFixture`。`src/chrome.js` 的视图选项和帮助菜单仅供复用参考，不改它们自身的交互。

#### Current Behavior

执行 Step 2 后，只会从 `session` 目标解析到「复制会话 ID」并直接呈现。宿主将复制 Markdown 放在 `sessionHeader`，复制目录放在 `directory`，不会自动并入侧栏会话菜单。插件已有父子 `Popover` 与局部方向键用法，但会话行尚未使用。

#### Change

- [ ] **先补回归用例。** `workspaceOverlayFixture(t, { nativeMenuTargets })` 可选按 `kind` 配置原生复制贡献，复用 Step 2 的解析、发布及清理桩；不传该选项保持旧宿主夹具。以 `s1` 为当前会话，右键 `s2`，其 `cwd` 为 `C:/test/session-beta`，不同于项目 B 的路径。记录 `calls.nativeMenuSelections` 中每项的 `{ target, actionId }`。`sidebar copy submenu uses the clicked session for each native action` 分三次打开，分别验证三项只调用正确的实例一次，不导航、不打开宿主原生菜单。Markdown 分支的断言形态：

  ```js
  const { page } = await workspaceOverlayFixture(t, {
    nativeMenuTargets: ['session', 'sessionHeader', 'directory']
  });
  await archiveRow(page, '会话摘要 Beta').click({ button: 'right' });
  const root = page.getByRole('menu', { name: '对话菜单', exact: true });
  await root.getByRole('menuitem', { name: '复制', exact: true }).press('ArrowRight');
  const child = page.getByRole('menu', { name: '复制', exact: true });
  await child.getByRole('menuitem', { name: '复制为 Markdown', exact: true }).click();
  assert.deepEqual(await page.evaluate(() => calls.nativeMenuSelections), [{
    target: { kind: 'sessionHeader', value: { sessionId: 's2' } },
    actionId: 'session-log-download.export/copy'
  }]);
  ```

- [ ] **按捕获目标解析。** 以右键行的 `sessionId` 为准，在打开时读取宿主快照的 `cwd`。保留原 `session` target，另建 `sessionHeader` target；仅真实绝对 cwd 才建 `directory` target。沿 DSH 的 POSIX、盘符和 UNC 识别规则，不改动字符串，不拼接项目根目录、不转成本机路径：

  ```js
  const isAbsoluteHostPath = path => typeof path === 'string' &&
    (path.startsWith('/') || /^[A-Za-z]:[/\\]/.test(path) || path.startsWith('\\\\'));
  const cwd = ctx.sessions.list.getSnapshot().byId[sessionId]?.cwd;
  const headerTarget = { kind: 'sessionHeader', value: { sessionId } };
  const directoryTarget = isAbsoluteHostPath(cwd)
    ? { kind: 'directory', value: { sessionId, path: cwd } }
    : null;
  ```

  对两个新 target 各复用一次 Step 2 的解析，不随悬停或打开子层重新 resolve。以下只取各自 `MenuResolution` 的可执行叶子，不带入下载、反馈、显示目录或其他贡献。无贡献、仍解析、Markdown 忙碌、禁用或撤回时省略对应项，主菜单其他组不等待。执行前按 Step 2 重查实例及会话；复制 cwd 还须读最新快照并与捕获值严格相同。工作目录变化或消失时撤下该项并释放目录解析；本次不换用新路径，重开才取新值。仅由宿主执行、写剪贴板和反馈，不自行拼 Markdown、调用导出 HTTP 或直接写浏览器剪贴板。

  | 顺序 | 文案 | 原生动作 |
  | --- | --- | --- |
  | 1 | 复制会话 ID | `session` → `session.id/copy` |
  | 2 | 复制为 Markdown | `sessionHeader` → `session-log-download.export/copy` |
  | 3 | 复制工作目录 | `directory` → `open-in-app.directory/copyPath` |

- [ ] **按可用项数渲染。** 0 项省略复制组和多余分隔线；1 项用已有 `Option` 直接执行；2–3 项显示可聚焦的「复制」按钮（`role="menuitem"`、`aria-haspopup="menu"`、`aria-expanded`、展开时 `aria-controls`），复用 `siteChevronRight`，不添加访问字母。子项仍用 `Option`。选中叶子才分派；按 Step 2 先选择，再关闭整个菜单并回到仍有效的原会话行，不把分派结果当作复制成功。列表可以从宿主结果派生：

  ```js
  const copyChoices = [
    [sessionResolution, 'session.id/copy', '复制会话 ID'],
    [headerResolution, 'session-log-download.export/copy', '复制为 Markdown'],
    [directoryResolution, 'open-in-app.directory/copyPath', '复制工作目录']
  ].flatMap(([resolution, id, title]) =>
    resolution.items.some(item => item.id === id && canSelectNative(item))
      ? [{ id, title, select: () => resolution.select(id) }]
      : []);
  ```

  `directoryResolution` 在捕获 cwd 不存在或失效时返回空 items。子 `Popover` 锚定「复制」行：`placement: 'right-start'`、`sideAlignRef`、`fitAnchorViewport` 和 `localKeys`。右侧不足则向左，两边都不够时沿用视口限位，允许局部覆盖但子项可操作、可返回；窗口短到不足一行时只关子层。父子用 `panelRef` 和 `extraRoots` 确认点内，父菜单位置不变。
- [ ] **定义交接与关闭顺序。** 鼠标悬停打开子层但不抢焦；在父子间隙保留约 `150ms` 的关闭缓冲，进入子层立即取消，纯悬停离开两者后只关子层。点击、Enter／Space（沿按钮默认激活）或 ArrowRight 打开并聚焦首个可用子项；已悬停打开时，显式激活只进入子层，不反向关闭。若子项已取得显式焦点，不因鼠标离开而撤掉焦点。ArrowLeft／子层 Escape 只关闭子层并回到「复制」；再按 Escape 关闭父层并返回原会话行。上下／Home／End 仅在当前层导航，Tab 离开整组、不在 portal 之间循环。外点、窗口失焦、目标切换、会话消失、断连或卸载关闭整组并清理各自的 timer、订阅和解析；外点不抢焦。可用项撤回造成降级时，只在原焦点位于被撤下的复制项时恢复到下一可用子项、父层直接复制项或可用父项；绝不把焦点从其他浮层拉回。
- [ ] **补边界与定位用例。** `sidebar copy submenu falls back and ignores stale native results`：覆盖无贡献、仅一项、Markdown 忙碌／撤下、无 cwd／相对 cwd、cwd 更改、旧选择和跨会话迟到发布，核对每实例 select／dispose。`sidebar copy submenu supports hover, keyboard and viewport collision`：覆盖悬停跨缝不复制、点击、逐层 Escape、回焦、外点、左右翻转及窄／短窗；复制组空时无多余分隔线。浮动侧栏父子 portal 保活并入 Step 5。

#### Reason

在 DSH 三项真实能力范围内复刻「复制」二级交互，复用宿主导出、剪贴板、路径原值和结果反馈；不改变会话标题菜单或扩展其他二级动作。

#### Risk

三个目标各有独立解析与生命周期，不能把 `sessionHeader` 或 `directory` 的动作 ID 交给 `session` 实例。目录解析可能迟到，Markdown 可能变为忙碌；切换目标、旧路径、重复激活与 Escape 传播需验证。宿主缺少已知贡献时按 0／1／多项规则降级，不升级宿主或绕过原生能力。

#### Verification

先观察新增用例预期失败，再实现并重跑；目标用例不得跳过。

```sh
npm run build
node --test --test-name-pattern='sidebar copy submenu|sidebar thread menu|settings launcher: brings the help row' scripts/test-client.mjs
```

Windows DSH 实机对非当前的测试会话逐项粘贴核对 ID、Markdown 和原样 cwd，验证宿主成功或失败提示。切换目标或断连后，未分派的旧动作不得再执行；已合法交给宿主的复制仍由其控制器完成，不承诺撤销已发出的请求。

### Step 4 — 重排项目菜单，区分打开目录与旧版 reveal

#### Target

`src/client.js` 的项目「…」、`projectMenu`、`projectMenuIndex`、`moveMenuProject`、`revealWorkspace`、`editWorkspace`、`removalActions`；`scripts/test-client.mjs` 的项目命令和移除用例。

#### Current Behavior

菜单握有打开瞬间的项目对象，使用既有揭示路径动作；排序用当前目录索引，末端落点用 `undefined`；移除有独立确认及 in-flight 去重。

#### Change

- [ ] 扩展 `project commands use menuitem semantics and forward the specific path and valid order`，保留旧 reveal 和排序分支；加 `sidebar project menu selects native folder action without revealing`、`sidebar project menu drops stale path actions` 两用例。原生 stub 先记录项目 B 的 `workspaceId` 和 `path`，分别模拟 B 与其他行之间切换、路径替换、目录加载失败和原生禁用。检查原生选择 ID 和旧 RPC 计数互斥，而不是只查文案。现有旧版无方法用例改为断言不显示路径项；另令已存在的旧版方法拒绝，验证既有错误回显仍有效。
- [ ] 项目 occurrence 存 `workspaceId`、触发器及打开时的路径；从 `workspaces.items` 取当前项目行，项目消失、path 变化或触发器移除时使 occurrence 失效。编辑／移除仍用既有对话框；以 `remoteAccess.source('workspace', id, 'workspace/rename' | 'workspace/delete')` 更新可用性并在提交入口重查。没有文件路径不意味着不能编辑或移除。
- [ ] 有非空路径才将以下目标交给 Step 2 的解析逻辑。不改 `revealWorkspace` 服务于悬浮卡的含义：

  ```js
  const target = { kind: 'workspace', value: { workspaceId, path, displayTitle } };
  const openFolder = nativeItems.find(item => item.id === 'open-in-app.workspace/reveal');
  ```

  - [ ] 原生动作存在且可执行：Windows 文案为「在资源管理器中打开」，选择传给该次解析的 ID，复用宿主打开和反馈；如果在其他平台运行，保留宿主相应的文件管理器用语。禁用则显示不可执行，不分配 O。尚未解析、解析失败、结果撤回不视作旧接口降级的依据。
  - [ ] 可确认没有 registry／对应项目贡献，且存在旧的 `openWorkspacePath` 时，显示「在文件资源管理器中显示」并沿现有 `{ path, action: 'reveal' }` 调用。仅凭异步动作列表为空不能证明贡献未安装；缺乏明确的宿主能力信号时，宁可省略该行，不发备用 RPC。只保留已知旧宿主兼容路径；若必须新增宿主接口来区分缺失与失败，停在 Plan Adjustment。
- [ ] 按「编辑｜打开或显示目录｜上移／下移｜移除」分组。复用 Step 2 的空组过滤；重算排序索引和相邻落点，首／尾禁用不改变。移除仍进 `setRemoving` 和共享 `removalActions`，确认前不写入；移除行按图四呈现，危险提示和结果反馈留在已有确认流。

#### Reason

项目菜单按 Windows 参考分组，并复用 DSH 原生目录打开语义，不拿旧 reveal、手动排序或逐条归档冒充其他能力。

#### Risk

同名项目、长路径、失效路径、顺序变化和重复确认都可能把动作发给错误目标；必须用捕获 ID、当前目录以及对应版本的服务能力检查。

#### Verification

```sh
npm run build
node --test --test-name-pattern='sidebar project menu|project commands use menuitem|project removal|reopening removal|intrinsic project Popover' scripts/test-client.mjs
```

验证长路径按原值传入，原生路径不走旧 reveal，明确旧版路径仍有既有功能，禁用不触发 RPC；上移 `b` 的调用是 `['b', 'a']`，末端下移以宿主预期的 `undefined` 落点处理；移除成功不连带删除会话，失败和取消不改变目录。

### Step 5 — 菜单内访问键、连接清理与浮动侧栏保活

#### Target

`src/client.js` 的 `Option`、`Popover`、`makeWorkspaceTree`；`src/chrome.js` 的 `makeSidebarChrome`、`leaveShell`；`scripts/test-client.mjs` 的 `workspaceOverlayFixture` 和浮动侧栏夹具 `archiveSettingsBrowser`。

#### Current Behavior

已有方向键、Home／End、Escape 及外点；没有附加右列和菜单内访问键。浮动侧栏对视图选项／通知保活，树内菜单没有同级保活标记。

#### Change

- [ ] 新增 `sidebar command access keys are local and honor disabled state`、`floating sidebar holds open command menu and releases on close`。前者在菜单内外、禁用、Ctrl/Alt/Meta/Shift、IME 与按键重复场景核对调用；后者以真实 `makeSidebarChrome` 和已有侧栏容器为夹具，指针从触发器移到主菜单 portal，再进「复制」子层，经过原收起延时仍可选；在项目菜单重复单层路径。子层 Escape 只回父层，父层 Escape 后回到原触发器，再移出则按原规则收起。
- [ ] 为 `Option` 增加可选 `accessKeyHint`，无该参数不动既有 DOM 与事件。非禁用行渲染的访问键使用普通 `data-dsc-menu-key`、`aria-keyshortcuts` 和 `aria-hidden` 的右列，不设置浏览器全局 `accessKey`。启用 map：会话 R/P/A，项目 E/O；旧版 reveal、取消归档、分叉、复制、排序、移除无字母。仅两个主 `Popover` 开启字母处理，复制子层不响应父层字母。与原有局部键盘处理组合，不替换 pinned 分支。复用 `menuFocusItems` 和按钮的既有 guard：

  ```js
  function handleSidebarMenuAccessKey(event) {
    const panel = event.currentTarget;
    if (event.defaultPrevented || event.isComposing || event.repeat ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        !panel.contains(document.activeElement) ||
        event.target.closest?.('input, textarea, [contenteditable="true"]') ||
        !/^[a-z]$/i.test(event.key)) return;
    const key = event.key.toUpperCase();
    const item = menuFocusItems(panel, []).find(node => node.dataset.dscMenuKey === key);
    if (!item) return;
    event.preventDefault();
    event.stopPropagation();
    item.click();
  }
  ```

- [ ] `WorkspaceTree` 只向外报告是否有有效命令菜单打开，例如 `onCommandMenuOpenChange(open)`；在菜单状态提交后更新，关闭／非活跃／卸载清理。 `SidebarChrome` 对该值复用现有 `sidebar.hold()`，`leaveShell` 仅多检查这一个开关。主菜单与复制子层共用一个保活信号，子层关闭不释放仍开的父层。保留 `insidePointer` 捕获链和外点、页面切换、窗口 blur 行为，不延长全侧栏计时。关闭后若指针和焦点已离开侧栏，恢复 `leave()`；仍在侧栏则等自然离开。旧触发器不在当前 DOM 时不回焦；后续打开确认框由确认流接管焦点。Escape 必须先由菜单消费，不能同时折叠侧栏或关闭独立对话框。
- [ ] 由树的现有 active／卸载及 `connection/reset` 生命周期关闭菜单并释放解析订阅。确保动作列表刷新不反复夺焦：只在焦点原先属于当前菜单且原焦点项被移除／禁用时回落到下一可用项或原触发器。

#### Reason

对齐原版菜单内的键盘访问习惯，并修复从按钮进入 portal 时的浮动侧栏提前收起；不为每个菜单引入新的定位、计时或焦点管理系统。

#### Risk

React 事件与 document capture 的执行顺序、Tab 外移和另一个浮层的 Escape 可能互相影响；应限定在两处菜单，不调整其他消费者的默认 `Popover` 行为。

#### Verification

```sh
npm run build
node --test --test-name-pattern='sidebar command access keys|floating sidebar holds open command menu|sidebar notifications.*floating sidebar|pending hover is canceled|archive dialog: cancellation' scripts/test-client.mjs
```

覆盖会话／项目主菜单互斥、复制父子层共存、右键菜单键、Enter／Space、方向键／Home／End、逐层 Escape、外点、窗口失焦、已移除锚点、权限撤回、IME 以及确认框焦点交接。

### Step 6 — 定向校准面板、文本、图标和分隔线

#### Target

`src/style.css` 的 `.dsc-command-menu` 与 `.dsc-thread-context-menu` 专用分支、`src/client.js` 两处主 `Popover` 和复制子 `Popover` 的 className／行与 icon 描述、`assets/icons.json`（仅确有字形缺口时）；`scripts/test-client.mjs` 的菜单几何测试。

#### Current Behavior

共享紧凑行用 24px 最小高度、13px/20px 字号行高、6px 面板内距；会话菜单有 90% 面色／8px blur 条件分支，项目用实色和内容测宽。会话分叉目前用聊天图标，不应依靠 `Icon` 的默认聊天路径表示新动作。

#### Change

- [ ] 同 DPI／缩放对照图二／四及复制补图量取面板盒体而非截图裁幅；核实实际密度、相对锚点和材质。保留会话点定位、项目 intrinsic 和复制子层右侧优先定位；在同一入口测值证明确有差异时只校准该入口的宽度、间隙或材质。若无法取得对应实机尺寸，先保留该项现状，在报告注明未独立验证，不从裁图像素倒推 CSS px。
- [ ] 在两个主菜单和复制子层添加共同的 `.dsc-sidebar-command-menu` 样式钩子，并保留项目专用钩子；复制子层加 `.dsc-sidebar-copy-menu`，复用会话菜单材质而非照搬会话固定宽度。复制行箭头与提示右列对齐；子层不为未绑定的字母加可见占位。使用 24px 行、6px 面板内距、16px 基础外角、16px 图标、14px/20px 文本、0.5px 外缘作为对齐起点；有宿主 superellipse 分支时按当前机制校准。长词可截断、右列不缩、不产生横滚；分隔线不参与键盘导航。仅以已有色彩、焦点、阴影变量绘制，不把会话 blur／宽度套给项目。三列布局的实现基线：

  ```css
  .dsc-sidebar-command-menu .dsc-option {
    display: grid;
    grid-template-columns: 16px minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px;
    min-height: 24px;
    padding: 0 8px;
    font-size: 14px;
    line-height: 20px;
  }
  .dsc-sidebar-command-menu .dsc-menu-key {
    color: var(--cx-text-3);
    text-align: end;
    white-space: nowrap;
  }
  ```

- [ ] 按图的图标语义复用 `Icon`、`PrototypeIcon` 及现有 `sitePin`、`sitePinFill`、`siteFolder`、`siteArchive`，编辑、关闭、排序优先复用已有路径。分支／复制先检查已有字形，确实无等价才加项目原创的 16px 分支线／双页图形，绝不填入会回落到 chat 的不存在 key，也不分发原版 SVG 或搬入整份站点 CSS。`assets/icons.json` 未改则不记为实际修改文件。
- [ ] 更新 `thread context menu keeps its own compact geometry`、`intrinsic project Popover keeps the anchor, flips and scrolls at viewport edges` 和 `sidebar copy submenu supports hover, keyboard and viewport collision`。用 `readOverlayGeometry` 和列位置／分隔线数量断言锁定已测的外观；核对复制子层跟随触发行及箭头对齐。保留覆盖其他原有弹层的公共样式断言。

#### Reason

让三个面板共享同类单行动作的布局，同时保留指针点、按钮和子菜单行三种触发锚点，不影响其他 `Option` 消费者。

#### Risk

全局 CSS 或宽度计算变化会波及工具菜单；门槛尺寸、系统缩放、圆角支持与主题会改变结果。自动测试不代替 Windows 实机对照。

#### Verification

```sh
npm run build
node --test --test-name-pattern='thread context menu keeps|intrinsic project Popover|sidebar copy submenu supports|project and thread hover cards|thread rename uses compact geometry' scripts/test-client.mjs
node --test scripts/test-icon-assets.mjs scripts/test-theme.mjs
```

对浅／深、窄／短窗、长标题与菜单靠四角做手工和 computed style 检查；确认悬浮卡、视图选项和其他命令菜单没有非预期样式差异。

### Step 7 — 完整回归与交付前核验

#### Target

本文档、`package.json` 的既有 build/test、`scripts/test-client.mjs`、`scripts/test-sidebar-pins.mjs`、`scripts/test-sidebar-recents.mjs` 和构建生成的 `lib/client.js`。本步骤不新增实现范围。

#### Current Behavior

全量 `npm test` 覆盖多个业务模块；宿主浏览器测试在环境不足时会跳过。仓库没有独立 lint 或 typecheck script。

#### Change

- [ ] 执行第 5 节 checklist。先构建，再全量测试，最后静态检查和 diff 核对；对定向用例与全量测试分别记通过／失败／跳过数。检查 `lib/client.js` 在工作树仅有本次生成变更；合回本地 `main` 后保留其未提交的版本提升，其余生成结果无新内容差异。
- [ ] 按步骤更新第 4 节和 Execution Log。视觉验收若只做了 fixture 而未对照运行中的 Windows Codex，报告实际覆盖，不宣称一比一通过。遇到失败按 Superpowers `systematic-debugging` 查证；若修复要越计划范围，先停等审批。

#### Reason

让交付能从源码、生成包、真实宿主和行为回归分别追溯，并保留未验证项。

#### Risk

错误地把跳过算通过、把预存差异计入本次改动，或把语法检查写成 lint/typecheck 已过，会导致错误交付结论。

#### Verification

按下表记录完整命令、退出码、实测环境与已知缺口。完成后按用户指定的 `Implementation Result`、`Changed Files`、`Completed Steps`、`Verification Result`、`Remaining Risks`、`Final Summary` 汇报，不自行提交或发布。

## 4. Changed Files Tracking

只记**本次实际发生**的文件改动。完成代码与验证后，根据实际 diff 汇总 `Add`／`Modify`／`Delete` 和真实内容变化，不把原有用户差异记入。此表也记录构建实际产生的内容差异，而非时间戳变化。已审批范围见第 2 节，不等于已修改。

| File | Action | Reason |
| ---- | ------ | ------ |
| `docs/plans/2026-12-10-codex-sidebar-context-menus-implementation-plan.md` | Add | 记录已批准的计划、调整、实际文件和验证结果。 |
| `lib/client.js` | Modify | 从集成后的源码和 0.5.6 清单重新生成，不手改。 |
| `scripts/test-client.mjs` | Modify | 覆盖三个菜单、原生分派、权限与过期状态、焦点、浮卡保活和布局。 |
| `scripts/test-sidebar-recents.mjs` | Modify | 按已批准调整补齐键盘归档夹具的事件、DOM 和回焦契约。 |
| `src/chrome.js` | Modify | 浮动侧栏和导航轨道尊重命令菜单的保活，并保留通知归档交接。 |
| `src/client.js` | Modify | 实现会话、复制和项目菜单，使用宿主动作并核对实时目标与权限。 |
| `src/style.css` | Modify | 限定三个侧栏菜单的紧凑行、图标、右列、分隔和面板材质。 |

## 5. Verification Checklist

- [ ] **会话主流程：** 项目、最近、固定和搜索结果入口；非当前会话触发且目标准确；重命名、置顶／取消置顶、分叉、复制组、归档／取消归档。运行中确认、取消不停止、成功撤销、失败回显。
- [ ] **复制主流程：** 多项进子层，单项直接执行，零项省略整组。分别验证右键会话 ID、该会话的 Markdown、原样 Windows／UNC／POSIX cwd，及宿主忙碌状态与成功／失败反馈；不能误写当前会话、项目路径、伪深链或迟到结果。
- [ ] **项目主流程：** 鼠标／键盘打开，编辑、原生打开准确目录、旧宿主 reveal、首／尾排序、移除确认／取消／重试与去重；项目移除只影响注册。
- [ ] **关联：** 置顶／最近／搜索／归档筛选一致；通知和摘要仍使用当前宿主目录；项目及会话拖拽、归档 Undo、视图选项、轨道、悬浮卡和通知浮层无回归。
- [ ] **边界：** 单项目、无路径、长标题、无宿主能力、权限撤回、原生禁用、RPC 或解析失败、迟到结果、目录重新排序、锚点断开、同一 ID 多触发源、连续切换、连接重置和卸载。
- [ ] **交互：** 鼠标／Shift+F10／菜单键、方向键、Home／End、Escape、外点、焦点回到实际触发器、确认流接管焦点、菜单字母只在相应主层打开并获得焦点时生效；复制跨间隙、ArrowRight 进入、ArrowLeft／Escape 逐层返回、Tab 和外点退出、浮动侧栏两层 portal 的指针／焦点交接。
- [ ] **视觉：** Windows 明／暗、同缩放和背景下对照图二／四及复制补图的锚点、轮廓、圆角、单行／左右列、图标、分隔线、边线／阴影／材质、悬停和焦点态；核对复制箭头、子层间距、边缘翻转和窄窗滚动。长标签及靠四角时无非预期裁切。未取得运行时对照的条件单列。
- [x] **Build：** `npm run build`；退出码 0，结果保持基线版本，`lib/client.js` 来自构建，计划外产物无内容变化。
- [x] **Test：** `npm test`；记录总数、失败、跳过。保证两菜单目标浏览器用例不因环境配置跳过，执行 Step 2–6 各定向命令确认回归。
- [x] **Lint：** 仓库无独立命令，不添加工具链；执行 `git diff --check`，并对 `src/client.js`、`src/chrome.js`、`scripts/test-client.mjs` 执行 `node --check <file>`；只报告空白及语法检查结果。
- [ ] **Typecheck：** 仓库无独立命令，不记「通过」。核对角色和参数契约（target、action ID、path、endpoint、回调与返回值），用宿主夹具验证运行行为。
- [ ] **范围检查：** `git status --short --branch`、`git diff --stat`、`git diff --name-status`，比对执行前基线、本文变更表及 Plan Adjustment；未暂存／覆盖用户原有改动。

## Plan Adjustment

### v2 — 会话右键「复制」二级面板

- **原计划：** 复制只有一级「复制会话 ID」，未覆盖后补图的二级面板。
- **新发现：** DSH 原生菜单接口支持子项；安装版还有 `sessionHeader` 的 Markdown 复制、`directory` 的路径复制，且会话目录提供 cwd。未核实到可重新打开指定会话的深度链接。
- **为什么调整：** 三项真实能力足够呈现原版的「复制」二级结构，同时可在宿主缺项时自动缩减，不必模拟动作。
- **新增修改范围：** Step 3 新增两路解析和复制子面板；Step 5／6 补保活及样式，Step 7 纳入完整回归。仍在既有文件范围内，不新增项目或分叉二级菜单，不改宿主包和会话标题入口。
- **审批状态：** 用户已同意该方向并要求重出完整方案；**本版执行计划已获批，执行以本文范围为准。**

### 工作树基线及本地合并（用户已确认）

- **原计划：** 隔离开发并保留主工作区 `lib/client.js` 的原有版本变化。
- **新发现：** `main` 的提交 `bbacd66` 是 `0.5.6`；主工作区有未提交的 `0.5.7` 版本改动，且本计划未跟踪。`lib/client.js` 与本计划同路径将阻止直接合并。
- **为什么调整：** 在新工作树以已提交版本构建、验证，只提交菜单工作及本文；合并前核对并备份重叠的两个路径，合并后从主工作区现有的 `0.5.7` 清单重新构建，确认其 `lib/client.js` 仅多出原有版本差异。
- **新增修改范围：** 无新项目路径；仅调整工作树基线与合并顺序，保留原有版本改动及通知模板计划，不提交这些本地改动、不推送。

### 最新 main 集成（用户已确认）

- **原计划：** 在 `bbacd66` 的 `0.5.6` 工作树完成验证，再与本地 `main` 合并。
- **新发现：** `main` 已前进到 `7510308`，包括通知模板与摘要修复。三方预检仅在 `src/chrome.js` 的浮动侧栏收起条件和生成的 `lib/client.js` 报冲突；直接选择一侧会丢失另一侧的行为。
- **为什么调整：** 先在原工作树构建并跑完全量回归；再在同一隔离工作树合入最新 `main`，保留通知归档和命令菜单各自的侧栏保活条件，以 `0.5.6` 清单从合并后的源码重生成客户端并验收。通过后将本地 `main` 快进，再按原约定重建其未提交的 `0.5.7`，复核未提交改动及其他计划。
- **新增修改范围：** 无新增手改文件，只解决上述重叠，不改变通知模板或摘要的业务行为，不推送。
- **审批状态：** 已通过交互确认「确认，继续」。

### 最近会话回归夹具（用户已确认）

- **原计划：** 将 `scripts/test-sidebar-recents.mjs` 作为只读回归入口。
- **新发现：** 原基线的功能分支首次全量运行时，键盘归档用例提供的模拟事件缺少 `target`，按钮缺少连接状态和焦点方法，无法通过实际触发器校验（506 通过、1 失败、0 跳过；真实浏览器的定向用例仍全部通过）。
- **为什么调整：** 补齐该用例所需的事件、DOM 和焦点契约，保留原有目标与归档确认断言，不弱化应用的触发器校验。
- **新增修改范围：** 仅 `scripts/test-sidebar-recents.mjs` 的该用例及其所需的 DOM 注入。用户已确认「确认，继续」。

执行中发现原计划不准确、范围扩大或需要未列文件时，**先停手**，按「原计划／新发现／为什么调整／新增修改范围」记录依据，等用户明确确认后才继续。

## Execution Log

### Step 1 Completed

- **Modified:** 无实现文件。
- **Changes:** 从提交 `bbacd66` 建立 `codex/sidebar-context-menus` 工作树，安装锁定依赖；隔离主工作区未提交的 `0.5.7`。
- **Reason:** 工作树以已提交的 `0.5.6` 为可复查基线。
- **Verification:** Windows、Node `24.19.0`、DSH `0.2.2-rc.5` ASAR、Playwright 与本机 Chrome。默认 Edge 通道缺失，首次全量有 19 条浏览器测试失败；指定 `DSC_BROWSER_CHANNEL=chrome` 后 `npm test` 为 498 通过、0 失败、0 跳过，退出 0。不据此推断 Windows 原版的应用缩放。

### Step 2 Completed

- **Modified:** `src/client.js`、`scripts/test-client.mjs`、生成的 `lib/client.js`。
- **Changes:** 捕获实际会话触发器和目标 ID；用宿主解析器执行 `session.id/copy`，分开组织、分叉、复制、归档组，订阅和重验权限。
- **Reason:** 不把当前会话当成被点击的会话；保留停止后归档、撤销及原权限规则。
- **Verification:** Step 2 定向红测 2 项按预期失败；构建后相同范围及归档对话框共 11 通过、0 失败、0 跳过。

### Step 3 Completed

- **Modified:** `src/client.js`、`src/style.css`、`scripts/test-client.mjs`、生成的 `lib/client.js`。
- **Changes:** 独立解析 Markdown 和该会话的 cwd 动作；按可用项数显示直达命令或复制子层，覆盖鼠标跨隙、键盘进退、边缘翻转及结果撤回。
- **Reason:** 让原生宿主继续负责导出、剪贴板和反馈，而不是构造替代动作或使用项目路径。
- **Verification:** 红测复现未出现「复制」父项；Step 3 定向范围含设置「帮助」子层 6 通过、0 失败、0 跳过。浏览器夹具断言目标和分派，不等同于实机粘贴。

### Step 4 Completed

- **Modified:** `src/client.js`、`scripts/test-client.mjs`、生成的 `lib/client.js`。
- **Changes:** 项目菜单按四组呈现，原生打开与旧版 reveal 严格区分；路径和排序使用实时目录，编辑和移除提交前重查权限。
- **Reason:** 装有原生入口时不可绕过拒绝、加载或失败；只以确实缺席作为旧版降级条件。
- **Verification:** 3 项红测按预期失败；Step 4 定向测试 12 通过、0 失败、0 跳过，包括排序、重复移除、焦点返回和边缘滚动。

### Step 5 Completed

- **Modified:** `src/client.js`、`src/chrome.js`、`scripts/test-client.mjs`、生成的 `lib/client.js`。
- **Changes:** 根菜单范围内的 R/P/A、E/O；浮动侧栏在项目菜单或会话及复制子层打开时保活，关闭按原规则释放。
- **Reason:** 避免触发其他层或全局快捷键，避免通过门户和跨空隙时侧栏提前收起。
- **Verification:** 缺访问键及浮动侧栏提前关闭的红测已复现；Step 5 定向测试 5 通过、0 失败、0 跳过，包括通知浮层和归档回焦。

### Step 6 Completed

- **Modified:** `src/client.js`、`src/style.css`、`scripts/test-client.mjs`、生成的 `lib/client.js`。
- **Changes:** 校准三个面板的 24px 行、16px 图标、14px／20px 文字、右列和分隔线；保留项目内容测宽、复制 4px 间隔及两种材质分支。
- **Reason:** 对齐单行动作布局，不改变其他浮层；隔离短窗口夹紧及入场动画对锚点的影响。
- **Verification:** 几何红测 3 项失败；构建后 Step 6 浏览器定向 5 通过，`node --test scripts/test-icon-assets.mjs scripts/test-theme.mjs` 32 通过，均无失败、跳过。Windows 同缩放实机未比对，保留宽度、间距和材质的现有值。

### Step 7 — 合并候选验收

- **Modified:** 本文及第 4 节列出的实际文件；通知模板和摘要相关文件与 `7510308` 相同。
- **Changes:** 在隔离工作树解决浮卡保活合并冲突并重生成客户端。补回归覆盖从导航轨道离开、通知归档等待和取消、空菜单键盘操作和隐藏触发器回焦、项目路径和 cwd 同批撤回又恢复、旧版 reveal 被原生能力取代、重命名提交时的权限和连接重验。
- **Verification:** Windows、Node `24.19.0`、DSH `0.2.2-rc.5` ASAR、Playwright、本机 Chrome（`DSC_BROWSER_CHANNEL=chrome`）。以下候选检查均退出 0：

  | 命令 | 结果 |
  | --- | --- |
  | `npm run build` | `0.5.6`，客户端 942182 字节；仅 `lib/client.js` 有生成产物内容差异。 |
  | `npm test` | 523 通过，0 失败，0 跳过。 |
  | `node --test --test-name-pattern='sidebar thread menu\|archive dialog:\|sidebar copy submenu\|settings launcher: brings the help row\|sidebar project menu\|project commands use menuitem\|project removal\|reopening removal\|intrinsic project Popover\|sidebar command access keys\|floating sidebar.*(command menu\|notification inbox)\|sidebar notifications.*floating sidebar\|sidebar notifications hands active archive\|pending hover is canceled\|thread context menu keeps\|project and thread hover cards\|thread rename (uses compact geometry\|rechecks)' scripts/test-client.mjs` | 38 通过，0 失败，0 跳过。 |
  | `node --test scripts/test-icon-assets.mjs scripts/test-theme.mjs scripts/test-sidebar-pins.mjs scripts/test-sidebar-recents.mjs` | 102 通过，0 失败，0 跳过。 |
  | `git diff --check main --`；对 `src/client.js`、`src/chrome.js`、`scripts/test-client.mjs`、`scripts/test-sidebar-recents.mjs`、`lib/client.js` 分别运行 `node --check` | 空白与语法检查通过；无独立 lint 或 typecheck 脚本。 |

- **范围:** 候选相对 `7510308` 仅第 4 节七个路径有差异。主工作区以原 `0.5.7` 清单重建和回归的结果在 Step 7 交付报告中单列。
- **未实测:** Windows Codex 与 DSH 同 DPI、应用缩放、语言、主题、背景下的逐项对照；真实剪贴板粘贴和宿主反馈；系统文件管理器打开。浏览器夹具验证菜单布局、状态与宿主分派，不作为逐像素或系统动作验收。
