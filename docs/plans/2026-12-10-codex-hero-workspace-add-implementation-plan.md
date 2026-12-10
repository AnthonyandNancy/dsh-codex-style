# Implementation Plan

> **Feature:** Codex 新建聊天项目菜单添加工作区。
>
> **For agentic workers:** REQUIRED SUB-SKILL: 使用 Superpowers `executing-plans` 按本文顺序实施；开始实现前加载 `using-git-worktrees` 与 `test-driven-development`，最终验收前加载 `verification-before-completion`。每项操作以复选框跟踪；已按用户批准执行。以下保留原计划与实际验收记录，未覆盖的实机场景不勾选。
>
> **状态：** Step 1–4 实现及审查修复已完成；Step 5 构建和自动回归通过。当前产物真实 Windows chooser 取消及再次打开通过，真实选择目录后的 adoption、重复目录和新目录草稿迁移尚未覆盖。执行记录区分代码验收、实机证据与本地集成，不将未完成的 native Choose 算作成功。

**Goal:** 在新建聊天现有项目选择入口中接入宿主的工作区添加能力，并局部对齐 Codex 外观。

**Architecture:** 保留插件现有 hero 项目按钮、灰条和 More / Forge 呈现，用持续挂载的宿主 `workspace.picker` 替代当前自绘项目菜单。目录选择、创建、去重、权限和错误重试仍由宿主处理；插件只适配本菜单的呈现，并将结果交回原有 `onPick`。

**Tech Stack:** JavaScript / React `h()` 与 hooks、Cordis slots、CSS 自定义属性、Node.js `>=20`、`node:test`、现有 Playwright / Chrome 与本机 DSH ASAR。

## Global Constraints

- 原范围为本文列出的六个仓库文件；用户另行批准仅增加 `src/client.js` 的 hero `sessions/layout` 注入声明及对应真实注册边界回归，最终为七个文件（含本文）。不新增依赖，不修改版本、锁文件、宿主 ASAR 或全局主题。
- 只复用公开 `renderFactorySlot('workspace.picker', input, options)`；不借用原 hero entry 的 `renderSlot`，不重复声明 `conversation.hero.workspace.directoryFlow`。
- `workspace.picker` 的公开输入仅为 `open、anchorRef、selectedId、onPick、onClose`。不传入未转发的 `addOnly、side、className`，不先点一个自绘添加入口再让用户重复操作宿主菜单。
- Factory 持续挂载，只改变其 `open`。关闭项目菜单不等于取消目录流，不以 `pane === 'project' && renderFactorySlot(...)` 条件卸载它。
- 不在插件新增 `pickDirectory → create → openWorkspace` 链；不再调用 `startSession()` 或侧栏 `openWorkspace()`。选择结果只调用宿主 hero `onPick` 一次。
- 不复制工作区存储，不手动插入新工作区，不按未规范化路径自行去重。
- 保留已选项目浅色 `#000` / 深色主前景、未选占位色、灰条 `40px` 高度、两侧 `12px` 收口、`-2px` 叠合、基础 `16px` / 支持时 `20px` 上角和 `0` 下角。
- 不改模型、预设、权限、编辑器、More / Forge 行尾挂载及原生分支菜单控制；它们只做关联回归。
- 不下载字体、图标库或新 SVG，不接触用户已登录 Firefox。文件夹图标复用现有 `PROTOTYPE_ICONS.projectFolderClosed`，入口继续使用 `siteFolder`。
- 只按当前已验证的 DSH `0.2.2-rc.5` 原生菜单签名进行 DOM 呈现适配；未知签名退回原生样式，不影响功能。
- 批准后才从届时最新 `main` 创建隔离 worktree。保留主工作区的他人修改，不清理、覆盖或自动 stash 它们；遇到冲突停止。
- 原计划要求即时维护 Changed Files Tracking；执行中用户明确改为最终完成时集中更新本文。逐步事实暂存于隔离临时 evidence ledger，最终记录实际文件及每个 Step，不能把预期结果记成已执行结果。
- 实施完成后沿用已确认的本地集成流程；不得推送、发布或改动日常 DSH profile。若无法安全集成，记录原因并停止，不能强行覆盖。

## 1. Goal

### 本次修改目标

1. 新建聊天的项目选择入口能够直接选择已有工作区，也能通过同一个菜单添加工作区。
2. 添加使用宿主的单目录选择流程：桌面为 NEXT / 原生 chooser，浏览器为宿主目录浏览器；可以使用宿主已有的新建文件夹功能，但不由本插件另造目录创建功能。
3. 添加成功后自动选择宿主返回的工作区，侧栏读取同一公开快照更新；仍走新建聊天的原选择与输入迁移流程。
4. 菜单保持 Codex 风格、现有入口几何和键盘可达性，不产生全局菜单外观变化。

### 不包含的内容

- 新工作区命名表单、项目搜索、排序、置顶、创建仓库、自动初始化 Git 或重新设计项目管理。
- ChatGPT 的 Create project / memory scope 表单；它不是本地目录工作区添加的证据。
- 第二个目录浏览器、第二个工作区模型、新 host 服务或扩展宿主 factory 接口。
- 全局 `Popover` / `Option` 重构、改变所有菜单角色或覆盖所有原生菜单。
- 修复独立的摘要、侧栏标题或窗口接缝任务；本任务与这些修改并存而不接管。
- 将已创建工作区或会话的删除视为选择失败回滚；不实现跨工作区、会话、草稿和附件的多步事务。

### 成功标准

- 有已有项目时，项目菜单显示现有列表与滚动区外的「＋ 添加工作区」；没有目录能力时不显示无法执行的添加动作。
- 空列表已 ready 时，遵守宿主直接进入目录流的行为；列表 pending 时不把暂时为空当成最终空列表。
- 选择目录只打开一次 chooser、只创建一次、只回调一次 `onPick`；取消不创建、不改变当前选择，失败可通过宿主错误表面重试。
- 规范化后的重复目录复用原工作区，保留原标题；不新增重复行。
- Factory 在目录流、创建等待和错误重试期间保持同一实例；菜单关闭不使这些阶段消失。
- 已卸载或已失去所属 hero 上下文的旧结果不抢回导航；连接 reset 后旧结果不进入新连接。
- 项目切换继续使用宿主待选标记与导航；符合宿主条件的未发送文本和附件迁移保持原样。
- 当前项目按钮、文件夹完整横线特征、灰条既有颜色与圆角、More / Forge 和键盘焦点无回退。
- 已配置的定向测试、全量 `npm test`、`npm run build`、语法与差异检查通过；缺失或跳过的实机场景须明确记录，不能冒充已通过。

## 2. Current Understanding

### 编制基线与并行修改

- 编制时：本地 `main@b0b8edc`，插件 `0.5.10`；本机 DSH `0.2.2-rc.5`。
- 当前主工作区已有摘要任务的未提交修改：`README.md`、`lib/client.js`、`locale/session-summary/en.json`、`locale/session-summary/zh.json`、`scripts/test-client.mjs`、`src/session-summary.js`，以及该任务的未跟踪计划文件。这些不是本任务产生的差异。
- 本任务与 `scripts/test-client.mjs`、`lib/client.js` 有文件级重叠。开工时重新核对，不复制他人的整文件修改，不在主工作区构建。
- 下文以函数和测试名称为定位依据。`scripts/test-client.mjs` 因并行修改已有行号漂移，不能使用调查时行号机械替换。
- 调查阶段只读复跑 `node --test --test-name-pattern='workspace add' scripts/test-sidebar-recents.mjs`：3 passed、0 failed、0 skipped。这仅验证侧栏现有复用基础，不是本功能验收。

### 当前实现与模块

| 位置 | 当前行为 / 本任务关系 |
| --- | --- |
| `src/client.js::apply`，hero 注册约 2744 行 | 注册 `makeHeroWorkspace(scope)`。框架自动给 entry 提供 `renderFactorySlot`；无需改通用 `register` helper。实机另发现 hero guard 读取未声明的 `sessions/layout`，按用户批准补齐注入声明，见 Plan Adjustment。 |
| `src/chrome.js::composerContextEntries` | 从 `ctx.workspaces.list.items` 按 `selectedId` 解析项目；标签按 title → path → 未命名项目回退。按钮没有项目时显示「选择项目」。 |
| `src/chrome.js::makeHeroWorkspace` | 管理 `pane`、项目按钮、More 与 Forge；项目菜单目前是 `Popover + Option`，只有已有列表，空列表提示「先在左侧添加项目」。 |
| `src/client.js::makeWorkspaces`，`addWorkspace` / `workspace.picker` 调用 | 桌面已有 NEXT bridge / `uiWorkspace.pickDirectory()`；浏览器目录浏览模式已有 factory 复用。侧栏的成功动作是 `openWorkspace`，不能直接用作 hero 成功动作。 |
| `src/chrome.js::isInsideHeroForgePortal` | 已通过公开 `data-menu-material`、CSS anchor 和 backing token 唯一识别原生菜单；新菜单可沿用判断方式，但不重构或改写 Forge helper。 |
| `src/style.css` | 保留灰条与按钮规则；新增规则必须以本菜单专属 marker 开头，不能扩到全部 `[role=menu]`。 |
| `scripts/test-client.mjs::chromeMenuFixture` | 当前 hero 只挂真实 React 和模拟项目数据，没有真实 renderer / workspace factory；需要仅增强 hero 分支。gear / view 分支保留。 |
| `scripts/test-sidebar-recents.mjs` | 已有 NEXT 单次调用、取消/错误重试、browser factory 三项回归；继续执行，但本任务不修改它。 |
| `scripts/test-theme.mjs`、`scripts/build.mjs` | 样式测试读取 bundle；原构建拼接源码生成 `lib/client.js`，不用改构建脚本。 |

### 宿主已核实契约

以下路径位于只读安装 ASAR 的 `dsh/node_modules/@deepseek-ai/` 下：

- `dsh-client-ui-workspace/src/client/contract/slots.ts:563–576`：`workspace.picker` 接收五项 owner 输入，目录成功或已有选择都经 `onPick(workspaceId)` 返回；`onClose` 也会在目录流开启前触发。
- `dsh-client-ui-workspace/src/client/WorkspacePicker.tsx:79–242,251–295`：列表、底部添加、busy、empty / pending、目录 adoption 和错误重试共用 core；factory 不转发 core 的 `addOnly`、`side`、样式参数。
- `dsh-client-ui-workspace/src/client/index.ts:409–426`：原 hero entry 和 factory 分别拥有自己的 directoryFlow child；不能重复声明或借用原 entry 的渲染权限。
- `dsh-client-ui-renderer/src/client/scoped-slots.tsx:602–625,1017–1034`：所有 entry 自动拥有 `renderFactorySlot`；factory 缺失时渲染 options.fallback。该 fallback 不代表 factory 内部运行错误的自动兜底。
- `dsh-client-ui-directory-picker-native/src/client/flow.ts:25–64`：每个 open 上升沿只 pick 一次，卸载会忽略 chooser 迟到结果；这不覆盖已经开始的 workspace adoption 迟到回调。
- `dsh-client-ui-directory-picker-browse/src/client/flow.ts:33–42`：直接适配宿主 DirectoryBrowser，浏览与新建文件夹错误留在原对话框内。
- `dsh-api-workspace-controller/src/client/service.ts:130–134`、`model.ts:98–101,384–397`：`workspaces.create({path})` 解包为 WorkspaceView 并立即 upsert；upsert 不强行把 phase 改 ready。
- `dsh-api-workspace-controller/src/commands.ts:45–63`、`dsh-workspace/src/paths.ts:16–22,39–56`：宿主使用 fully-qualified / realpath 的 canonical 路径查重，命中复用原工作区，否则创建。
- `dsh-client-ui-conversation/src/client/skeleton/ConversationContent.tsx:119–130`：hero `onPick` 关闭菜单、写 pendingWorkspaceId、调用 selectWorkspace；失败仅清对应 pending 标记。
- `dsh-client-ui-conversation/src/client/apply.ts:367–392`：旧输入为 plain / claimed，且目标接受附件时才迁移草稿及附件；不能绕开此回调。
- `dsh-client-ui-workspace/src/client/navigation.ts:305–322,523–552`：导航 supersession 保护已发起的连接与 selection/reference，但不能阻止晚 adoption 重新发起一个新的旧上下文选择。

### 数据流 / 调用链

```text
侧栏 / 折叠入口 / 快捷键 → 宿主 startSession → hero
    → 项目按钮 / 宿主输入区请求
    → 持续挂载的 workspace.picker（open 由 pane 控制）
        ├─ 已有工作区 → workspaceId
        └─ 底部添加 → 宿主 native / browse directoryFlow
                     → 宿主 create({path}) / canonical 复用
                     → WorkspaceView + 公开快照 upsert
                     → workspaceId
    → 插件所属上下文检查 → choose(workspaceId)
    → 宿主 hero onPick → pendingWorkspaceId / selectWorkspace
    → 空白会话连接 → 符合条件的草稿和附件迁移 → 当前选择

ctx.workspaces.list → hero 标签 / 原生 picker 列表 / 插件侧栏
```

状态所有权：宿主持有工作区、directoryFlow、adoption / error、会话导航、输入和权限；插件仅持有原来的 `pane`、展示标记与旧结果的回调归属，不建立第二个添加状态机。

### 设计参考与证据边界

已核对：

- https://codex-design.beacon.host/?utm_source=chatgpt.com#cards
- https://codex-design.beacon.host/design.md
- https://codex-design.beacon.host/codex-design.css
- https://codex-design.beacon.host/tokens.json
- https://codex-design.beacon.host/components/
- https://codex-design.beacon.host/real/
- https://codex-design.beacon.host/audit/
- https://codex-design.beacon.host/app-markup.json
- https://codex-design.beacon.host/app-markup-report.md
- https://codex-design.beacon.host/icons-real.json
- https://codex-design.beacon.host/lottie-icons.json
- https://codex-design.beacon.host/app/app-initial.css
- https://codex-design.beacon.host/app/app-primary.css

项目选择恢复 markup 证实滚动列表外可以接 separator / footer，但动态 footer 内容及事件处理器未恢复。搜索不是本次需求，不新增。参考站的 24 / 28 / 32px 密度、6px gutter 与 11px separator 是重建 gallery 的具体值，并非全部原 compiled 组件的实测值；本计划选择 28px 单行动作作为 Codex 化取舍。Create project / memory form 不用于本地目录流程。行为以当前本地宿主契约为准，不承诺无证据的 1:1。

### 已确认文件范围

| 文件 | 计划动作 | 责任 |
| --- | --- | --- |
| `docs/plans/2026-12-10-codex-hero-workspace-add-implementation-plan.md` | Add / Modify | 本计划、逐文件实际记录、执行日志、调整与验收证据。 |
| `scripts/test-client.mjs` | Modify | hero 真宿主夹具、功能/呈现/生命周期测试与原断言适配。 |
| `scripts/test-theme.mjs` | Modify | 专属 marker 样式范围、bundle 和原灰条回归。 |
| `src/chrome.js` | Modify | factory 接入、本菜单展示适配、上下文归属保护；不改 Forge helper。 |
| `src/style.css` | Modify | 只限 hero workspace picker 的新增局部规则。 |
| `lib/client.js` | Modify | 由现有构建生成。 |
| `src/client.js` | Modify（后续获批） | 仅将 hero 注册注入声明补为 workspaces/sessions/layout；brand 仍 workspaces-only。 |

## 3. Implementation Steps

### Step 1

#### Target

- 批准后的隔离工作区准备与基线。
- `scripts/test-client.mjs::chromeMenuFixture(t, mode)`：仅增强 hero 分支。
- 同文件新增 `bootHeroWorkspaceFixture` 测试 bootstrap 与 hero workspace add 契约测试。

#### Current Behavior

hero 夹具直接调用 `makeHeroWorkspace`，只提供固定列表，无法证明 factory child 的所有权、持续挂载、原生菜单、目录流及创建结果。本轮主工作区有他人修改，不能在这里构建或执行实现。

#### Change

- [x] 获得批准后，重新核对 `git status --short --branch`、`git log -1 --oneline`、`git worktree list` 和本文的函数锚点。按 Superpowers 从届时最新 `main` 创建隔离 worktree；新计划仅带入本文，不带入其他未提交文件。不在本阶段预先创建它。
- [x] 设置已有测试环境，先执行下方定向基线；若出现与本任务无关的失败，记录而不顺手修改。
- [x] 用 `openModelPickerAsar()` 读取真实 renderer、workspace、native / browse 客户端 bundle、host / vendor CSS；测试内按已有 export 暴露方式取真实 WorkspacePickerFactory，不把修改写回 ASAR。
- [x] 将 `chromeMenuFixture` 签名扩展为 `chromeMenuFixture(t, mode, options = {})`。hero 默认使用真实 registry / factory；`options.factory = false` 用于降级测试。gear / view 加载和状态保留。
- [x] 在新 bootstrap 中安装真实 renderer、root workspaces hook 与 locale，声明 hero slot；模拟原 hero entry 声明其 directoryFlow，再以低 priority 注册实际插件 `makeHeroWorkspace`。测试 factory 拥有独立 `workspace.picker.directoryFlow`。不得用假的 renderer 替代这一所有权测试。

测试专用的 factory 注册形状如下；`WorkspacePickerFactory` 必须来自当前 ASAR 的实际实现，`list`、`createWorkspace`、`slots` 均为夹具已安装对象：

```js
const hole = 'workspace.picker.directoryFlow';
const directoryFlow = {
  getSnapshot: () => ctx.slots.entries(hole).length > 0,
  subscribe: listener => ctx.slots.subscribe(hole, listener)
};
ctx.slots.provideRoot({ hooks: { workspaces: list } });
ctx.slots.registerFactory({
  name: 'workspace.picker',
  scope: 'root',
  locale: 'workspace',
  children: { [hole]: { kind: 'single', scope: 'root' } },
  inject: () => ({ createWorkspace, hooks: { directoryFlow } })
}, WorkspacePickerFactory);
```

- [x] 目录 occupant 使用 ASAR 的真实 NativeDirectoryFlow / BrowseDirectoryFlow；可在测试导出中暴露，不在生产引用它们的内部符号。只模拟 pick、listDirectory、createDirectory 和 createWorkspace 返回，使用内存 deferred promise，不操作真实目录。
- [x] 夹具公开 `window.heroWorkspaceFixture`，固定以下测试接口；变量与存储仅在 bootstrap 内定义，不新增生产状态：

| 方法 / 数据 | 明确行为 |
| --- | --- |
| `calls` | 顺序保存 `{kind:'pick'}`、`{kind:'create',path}`、`{kind:'onPick',workspaceId}`，便于断言一次性。 |
| `setItems(items)` / `setPhase(phase)` | 更新相同 workspaces snapshot store；不重建 factory。 |
| `setSelectedId(id)` | 更新宿主 owner 状态；保持原 `setHeroFixtureSelection` 别名。 |
| `resolveDirectory(path)` / `rejectDirectory(message)` | 完成当前 pick deferred；null 表示取消。 |
| `resolveCreateWorkspace(workspace)` / `rejectCreateWorkspace(message)` | 完成当前 adoption deferred；成功模拟真实 client 的 upsert，再返回 WorkspaceView。 |
| `setDirectoryMode('native'|'browse'|'none')` | 装卸当前 factory 的真实 occupant；不重注册 factory。 |
| `setLanguage('zh'|'en')` | 更新已安装 locale 的 active / revision。 |
| `setPanelId(id)` / `setMainSessionId(id)` | 更新公共 panelInfo 和 sessions.list 中 retainedBy.mainView 的归属，非私有 selection。 |
| `resetConnection()` / `showHero(false)` / `remountHero()` | 发出连接 reset / 卸载 hero / 挂新实例，供迟到结果测试。 |

- [x] 加入以下 core 红测。menu 的通用获取可先用 role 和添加动作定位，不能依赖新 CSS marker 才使契约红测成立：

```js
test('hero workspace add delegates once to the persistent host factory',
  { skip: modelPickerBrowserSkip }, async t => {
    const page = await chromeMenuFixture(t, 'hero');
    const trigger = page.locator('[data-dsc-composer-context] > button');
    await trigger.click();
    const menu = page.getByRole('menu').filter({
      has: page.getByRole('menuitem', { name: '添加工作区', exact: true })
    });
    await menu.waitFor();
    await menu.getByRole('menuitem', { name: '添加工作区', exact: true }).click();
    await menu.waitFor({ state: 'detached' });
    await page.waitForFunction(() =>
      window.heroWorkspaceFixture.calls.filter(x => x.kind === 'pick').length === 1);
    await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/new'));
    await page.waitForFunction(() =>
      window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
    await page.evaluate(() => window.heroWorkspaceFixture.resolveCreateWorkspace({
      workspaceId: 'new', path: 'D:/fixture/new', title: '新工作区',
      sessionIds: [], createdAt: 1, updatedAt: 1
    }));
    await page.getByRole('button', { name: '新工作区', exact: true }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.heroWorkspaceFixture.calls), [
      { kind: 'pick' },
      { kind: 'create', path: 'D:/fixture/new' },
      { kind: 'onPick', workspaceId: 'new' }
    ]);
  });
```

- [x] 补一个宿主输入请求 `open=true` 的红测和一个已有工作区选择的回归：调用唯一 onPick、不调用插件侧栏导航。测试外壳中这些禁止调用函数直接 `throw new Error('unexpected plugin navigation')`，不能默默 noop 掩盖错误。
- [x] 执行 core 红测，确认因当前菜单缺少 factory / 添加而失败，不是因 fixture 载入错误失败。记录实际失败信息；本 Step 不改生产代码。

#### Reason

先把目录添加与 slot / factory 持久性纳入真实宿主回归，避免写出看似可点但在 onClose 后消失的功能，或者重复声明 child 导致整块 hero 崩溃。

#### Risk

实际 renderer 对 locale、standard sources 和声明所有权有严格校验；fixture 失败不能当作 feature 红测。并行修改已使测试行号变化，必须按函数定位；不得改变 gear / view 的加载逻辑。

#### Verification

环境配置（在批准后实际 worktree 中使用，路径可核对本机现有安装，不安装新依赖）：

```bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-cli/node_modules/playwright'
export DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
export DSC_BROWSER_CHANNEL=chrome
node --test --test-name-pattern='hero|project visual parity|workspace add' \
  scripts/test-client.mjs scripts/test-sidebar-recents.mjs
node --test scripts/test-theme.mjs
node --test --test-name-pattern='hero workspace add' scripts/test-client.mjs
```

预期：原定向基线可解释；新 core 测试在旧 bundle 上出现功能性失败，fixture 无 pageerror / 外部请求。生产和 bundle 在本 Step 仍未修改。

### Step 2

#### Target

- `src/chrome.js::makeHeroWorkspace` 的 props、菜单构建与回调。
- `scripts/test-client.mjs` 中 core factory / fallback 测试及原静态菜单断言。
- 按原构建生成 `lib/client.js`。

#### Current Behavior

项目菜单为条件挂载的自绘 Popover；不接收 renderFactorySlot。`choose()` 已关闭 pane、恢复项目按钮焦点并调用宿主 onPick，这个成功出口需要保留。

#### Change

- [x] 将组件 props 扩展为含 `renderFactorySlot`；此 Step 不改注册。后续获批的最小注入修复另记：

```js
return function HeroWorkspace({ open, anchorRef, selectedId, onPick, onClose, renderFactorySlot }) {
```

- [x] 把原项目 Popover 保存为 `fallbackMenu`，保留已有条目选择逻辑与文件夹图标；仅将空提示改为「当前宿主未提供目录选择器」，不增加一个无法执行的添加按钮。
- [x] 使用以下单一 factory 调用替换原 menu 变量。保持 factory 在 closed、more、目录选择、adoption、error 期间持续挂载，不为 open 或 selectedId 添加 React key：

```js
const menu = typeof renderFactorySlot === 'function'
  ? renderFactorySlot('workspace.picker', {
      open: pane === 'project',
      anchorRef: projectAnchor,
      selectedId,
      onPick: choose,
      onClose: closeProject
    }, { fallback: fallbackMenu })
  : fallbackMenu;
```

上述为 Step 2 原始接入形状。最终 `onClose` 改用 stable factory-only `closeNativeProject`，其内部调用 `closeProject` 并记录真实 Add/retry 的 callback lineage；五项输入、持续挂载和宿主业务所有权不变。具体见 Step 4 最终审查修复。

- [x] 保留宿主输入请求与项目按钮对 `pane` 的开关，保留 return 中 `menu` 的同一位置；不条件包裹 factory，不另造 busy / error / create 状态。
- [x] 保留 `choose` 到宿主 onPick 的唯一出口；不向 factory 传 `addOnly、side、className`，不改共享 helper，也不调用任何新增工作区 RPC。
- [x] 更新静态测试，明确断言 factory 输入及 More 的独立 dialog；原 `anchor: projectAnchor, label: '选择项目'` 仅属于 fallback，不再作为主流程存在的唯一证据。
- [x] 针对 `renderFactorySlot` 缺失和 factory 未定义两种情况，断言只显示已有项目降级菜单、仍能选择、无添加动作；不能把 factory 内部 crash 当成这两种缺失场景。
- [x] 在 worktree 执行 `npm run build`，立即记录实际 bundle 文件；运行 core 测试至绿。

#### Reason

复用宿主已具备的完整选择/添加流程，避免重复状态；同时不损坏简化宿主的已有选择能力。

#### Risk

宿主菜单角色为 menuitem，选中通过 native check 呈现；不能继续用旧 menuitemradio 定位主流程。`onClose` 可能先于创建发生，不能清除添加回调所属请求或卸载 factory。未提供目录流时仍有原生已有列表，不能误判为整个 factory 缺失。

#### Verification

```bash
npm run build
node --test --test-name-pattern='hero workspace add|hero workspace separates' scripts/test-client.mjs
node --test --test-name-pattern='workspace add' scripts/test-sidebar-recents.mjs
node --check src/chrome.js
node --check lib/client.js
git diff --check
```

预期：Step 1 core 测试通过；选择已有/新增都只回调一次，onClose 后 pick/create 仍完成；两种降级保持可选已有项目。此时视觉与迟到响应验收尚未完成，不宣称全部功能已验收。

### Step 3

#### Target

- `src/chrome.js` 内新增本功能专用 `findHeroWorkspaceMenu` 与 `HeroWorkspaceMenuPresentation`。
- `src/style.css` 内本菜单专属标记规则。
- `scripts/test-client.mjs` 的 menu ownership / glyph / geometry 测试。
- `scripts/test-theme.mjs` 的局部样式与 bundle 测试。

#### Current Behavior

Factory 不提供样式、label 或 side 的输入。原生 Menu portal 到 body，无法通过 hero 祖先 CSS 限定；原生 folder 图标与现有完整横线 SVG 不同。不能将全部原生菜单改成 Codex 项目菜单。

#### Change

- [x] 先新增红测：匹配唯一所属菜单、拒绝其他菜单与歧义；浅深色和 280px / 窄视口几何；底部动作在列表滚动后仍可见；保留项目完整横线图标特征。
- [x] 添加独立匹配 helper，不改 Forge helper，匹配当前按钮的 CSS anchor。具体判断：

```js
function findHeroWorkspaceMenu(anchor, body = document.body) {
  const name = anchor?.style.anchorName;
  if (!/^--dsh-menu-trigger-[\w-]+$/.test(name || '')) return null;
  const menus = Array.from(body.children).filter(node =>
    node.hasAttribute('data-menu-material') &&
    node.getAttribute('role') === 'menu' &&
    node.style.positionAnchor === name);
  return menus.length === 1 ? menus[0] : null;
}
```

- [x] `HeroWorkspaceMenuPresentation({ anchor, open })` 只在 `data-dsc-host-windows="0.2.2-rc.5"` 且唯一菜单匹配时启用。它使用一个受组件 cleanup 管理的 observer，等待原生 anchor / portal 出现，不用定时猜测、不按文案或 hash 类匹配。
- [x] 按以下专属属性管理呈现；使用 `setHeroAttribute()` 保存并恢复原值。关闭、换菜单、匹配歧义、签名不符、卸载时立即释放。

| 标记 / 属性 | 目标与作用 |
| --- | --- |
| `data-dsc-hero-workspace-menu` | 唯一匹配的 menu 根；局部 CSS 范围。 |
| `aria-label="选择项目"` | 只给本 menu 补可访问名称，不改变它的 role。 |
| `data-anchor-side="top"` | 当前 rc.5 的公开 portal 几何属性；恢复原值，以保留原入口上方优先和宿主 viewport fallback。 |
| `data-dsc-hero-workspace-list` | menu 内原有的滚动 presentation 容器；不包新层，不移动宿主节点。 |
| `data-dsc-hero-workspace-footer` / `data-dsc-hero-workspace-add` | 原 footer / plus 命令；按 `svg[data-icon="dsw-icon-plus-outline-regular"]` 和实际原 footer 结构唯一确认。无 footer 时不制造它。 |
| `data-dsc-hero-project-native-glyph` | 仅已核对的原 folder svg `data-icon="dsw-icon-folder-close-regular"`；只在自有替代图标挂载成功时隐藏。 |
| `data-dsc-hero-project-glyph-seat` | 原 decorative icon 容器中由插件插入的自有座位；用 createPortal 渲染现有 PrototypeIcon，不改原 button、label、check 或 click。 |

- [x] 对每个原 folder 图标只创建一个自有座位，渲染 `h(PrototypeIcon, { name: 'projectFolderClosed', className: 'dsc-project-picker-icon' })`。原 svg 留在原父节点；cleanup 移除自有座位并恢复原 svg。observer 必须忽略自身 marker / portal 更新导致的重复认领，反复开关不增加座位。
- [x] 菜单 selectedId 仍由 factory 决定；测试改为真实 menuitem 与 native check 验证，不强行把 host 按钮改成 menuitemradio。可访问名称补充只限本 menu，原条目和所有键盘处理保持宿主控制。
- [x] 在 factory 相邻位置持续渲染 presentation component，仅通过其 open 控制观察。它不控制目录或导航，也不成为第二个菜单 owner。
- [x] 添加局部 CSS。下列为确定的基础值，不扩写为全局菜单主题：

```css
body[data-dsh-codex-style] [data-dsc-hero-workspace-menu] {
  box-sizing: border-box;
  width: 280px;
  min-width: 0;
  max-width: calc(100vw - 24px);
  padding: 6px;
  border: 0;
  border-radius: var(--cx-radius-2xl);
  color: var(--cx-text);
  box-shadow: var(--cx-elevation-menu);
  --dsw-menu-surface-fill: var(--cx-popover-fill);
  --dsw-menu-backdrop-filter: none;
}
@supports (corner-shape: superellipse(1.5)) {
  body[data-dsh-codex-style] [data-dsc-hero-workspace-menu] {
    border-radius: calc(var(--cx-radius-2xl) * 1.25);
    corner-shape: superellipse(1.5);
  }
}
body[data-dsh-codex-style] [data-dsc-hero-workspace-menu] button[role="menuitem"] {
  min-height: 28px;
  padding: 4px 8px;
  gap: 8px;
  border-radius: var(--cx-radius-md);
  font: 13px/20px var(--cx-font-sans);
}
body[data-dsh-codex-style] [data-dsc-hero-workspace-menu] svg {
  flex: none;
  width: 16px;
  height: 16px;
}
body[data-dsh-codex-style] [data-dsc-hero-workspace-menu] [data-dsc-hero-project-native-glyph] {
  display: none;
}
body[data-dsh-codex-style] [data-dsc-hero-workspace-footer] {
  flex: none;
}
```

列表 scroll 与 footer 的 flex / overflow 继续由原生 Menu 管理；不得把 menu 整根改成 overflow:auto 使 footer 一起滚走。若已有同名项目路径 suffix 为双行，允许条目自然增高，不强压所有条目 28px。

- [x] 添加 theme 静态断言：所有新规则由专属 marker 限定、基础与增强圆角进入 bundle、没有修改灰条和全局 token。完成构建后跑几何和图标绿测。

#### Reason

只投影本菜单的可比视觉，保持宿主交互所有权；同时保留前一任务已验证的完整横线图标与可访问菜单名称。

#### Risk

Native menu 的 anchor 和公开 DOM 签名具有版本边界，必须 fail closed。observer 若未释放或被自身变化循环驱动，会泄漏和破坏焦点；不能替换或 reparent 宿主 button / root。顶部方向仅属于当前 rc.5 的展示属性，不可作为 factory 新参数。匹配不到时保持原生菜单，不制造功能性空白。

#### Verification

- 唯一匹配、其他原生菜单、两个同 anchor 菜单、关闭/卸载恢复四类 ownership 测试。
- `.dsc-project-picker-icon` 内原 SVG path 完整横线：在 x=4、8、12，y=7.35 的 `isPointInStroke` 均为 true；viewBox 16、实际图标 16px、stroke 1px。
- 浅 / 深色下 menu 计算材质为现有 `--cx-popover-fill`、阴影为现有 token；不承诺未知系统 blur 的一致性。
- 900px、375px、760×600 与 150% 内容缩放下无水平溢出；多项目列表滚动后 footer 可达。
- 未标记的侧栏/Forge/模型菜单样式和原生节点父子关系保持原样。

```bash
npm run build
node --test --test-name-pattern='hero workspace|hero project strip|project visual parity' scripts/test-client.mjs
node --test scripts/test-theme.mjs
node --check src/chrome.js
git diff --check
```

### Step 4

#### Target

- `src/chrome.js::makeHeroWorkspace` 的请求上下文与 `choose` 边界。
- `scripts/test-client.mjs` 的 cancel / retry / capability / stale result 测试。

#### Current Behavior

已有 choose 不检查所属 hero 是否失效。原生 chooser 在卸载后不回调，但宿主 WorkspacePickFlow 已开始的 create adoption 没有相同 alive 检查；晚结果可能重新导航。仅看 selectedId 不能覆盖同工作区下不同会话、离开后返回或连接 reset。

#### Change

- [x] 先补红测：目录取消、picker 错误、create 错误与重试、ready 空列表、pending 空列表、原生/browse/no-flow、连续请求、external navigation 和 unmount 后迟到创建结果。
- [x] 在 `makeHeroWorkspace` 内添加局部 request-owner ref 和组件存活 ref，不增业务 store，不重注册 factory。项目按钮或宿主 `open=true` 开始一次请求时捕获：
  - 本次 owner token；
  - 当前 selectedId；
  - 当前 `data-conversation-content` 根节点；
  - 当前公开 `ctx.layout.panelInfo.activePanelId`；
  - `ctx.sessions.list` 中唯一 `retainedBy.mainView > 0` 的 Session id；多个主归属时不认领。
- [x] 对 selectedId 变化、main Session 归属变化、panel 切换、connection/reset、组件卸载撤销 owner；不因 workspaces.list upsert、无关 Session 更新或正常 closeProject 撤销 owner。
- [x] 公共主 Session 读取限定为现有宿主同样使用的 snapshot 字段；不探测私有 uiWorkspace.selection。取值代码：

```js
function heroWorkspaceMainSession(ctx) {
  const rows = Object.values(ctx.sessions?.list?.getSnapshot()?.byId || {});
  const owners = rows.filter(row => (row.retainedBy?.mainView || 0) > 0);
  return owners.length > 1 ? null : owners[0]?.id;
}
```

- [x] `choose` 接收结果前验证组件 alive、token、content/hero、选中/主会话/面板归属。实际 NativeDirectoryFlow 使用最新 callback，故另以目录操作 ref 与 React state 保存 immutable callback lineage；ref 仅区分普通同步选择是否清 pin，回调只能读取本次 render 捕获的身份，不能借未来 owner。通过后消费 owner，仅调用原宿主 onPick 一次。详见最终审查修复记录。
- [x] `closeProject` 仅关闭 pane 与宿主 picker 状态，不撤销目录流 owner。重复 render 不创建新 token；新项目请求生成新 token，但不为 factory 添加 key。
- [x] native / browse busy、取消、错误文案、重新选择、目录权限与 occupant 卸载全部沿用宿主；不新增另一份 adding / error 状态。无流时已有项目仍可选；取消返回后下一次打开重新建立 owner。
- [x] 阻止旧结果只保护 UI 回调；已经在宿主成功创建的工作区仍存在并通过公开 snapshot 被侧栏看到。不能为测试“恢复原状”自动删除它。
- [ ] 正常 upsert 不误失效已通过真实 ASAR 回归；未发送 plain 文本及真实 txt 附件的已有项目切换已实测。claimed、提交中、目标拒绝附件及 native 新目录迁移未覆盖，不勾选此组合项。仍只交回原 onPick，不直接调用 openWorkspace。

迟到结果验收示例（夹具接口在 Step 1 定义）：

```js
test('hero workspace add rejects an adoption from an unmounted occurrence',
  { skip: modelPickerBrowserSkip }, async t => {
    const page = await chromeMenuFixture(t, 'hero');
    await page.locator('[data-dsc-composer-context] > button').click();
    await page.getByRole('menuitem', { name: '添加工作区', exact: true }).click();
    await page.waitForFunction(() =>
      window.heroWorkspaceFixture.calls.some(x => x.kind === 'pick'));
    await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/late'));
    await page.waitForFunction(() =>
      window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
    await page.evaluate(() => window.heroWorkspaceFixture.showHero(false));
    await page.locator('[data-dsc-composer-context]').waitFor({ state: 'detached' });
    await page.evaluate(() => window.heroWorkspaceFixture.resolveCreateWorkspace({
      workspaceId: 'late', path: 'D:/fixture/late', title: '晚返回工作区',
      sessionIds: [], createdAt: 1, updatedAt: 1
    }));
    await page.evaluate(() => window.heroWorkspaceFixture.remountHero());
    await page.locator('[data-dsc-composer-context]').waitFor();
    assert.deepEqual(await page.evaluate(() =>
      window.heroWorkspaceFixture.calls.filter(x => x.kind === 'onPick')), []);
  });
```

除卸载用例外，必须分别覆盖：同工作区另一个主 Session、panel 离开再返回、selectedId 改变再返回、connection reset、新请求取代旧请求。不能用一个 selectedId 测试宣称所有异步边界已覆盖。

#### Reason

宿主的创建与导航有不同生命周期。插件需要在回调边界拒绝旧 UI 上下文，而不是复制宿主目录状态或错误流程。

#### Risk

过度失效会阻止正常添加；只看当前值会漏掉离开后返回。公共 Session snapshot 更新需按主归属变化而不是任意更新失效。原生 Modal 已拥有 Escape 和焦点，本插件不能再加抢占键盘的全局监听。若当前公共 snapshot 无法可靠表示要求的上下文，记录 Plan Adjustment 后暂停，不补私有选择读取。

#### Verification

```bash
npm run build
node --test --test-name-pattern='hero workspace add|hero workspace|hero project strip' scripts/test-client.mjs
node --test --test-name-pattern='workspace add' scripts/test-sidebar-recents.mjs
node --check src/chrome.js
node --check scripts/test-client.mjs
git diff --check
```

预期：所有成功/取消/重试和迟到结果测试通过；正常 upsert 后选择不被误拦；没有重复 chooser / create / onPick，没有 pageerror。记录各场景实际结果，不将模拟权限当成真实 liveshare 实机验证。

### Step 5

#### Target

- 允许范围内的全部实现和回归。
- `lib/client.js` 的最终构建。
- 本文 Verification Checklist、Changed Files Tracking、Execution Log 与 Remaining Risks。

#### Current Behavior

局部实现与定向绿测不能证明完整新建聊天、真实桌面、浏览器目录浏览或并行修改后的集成正确。仓库没有独立 lint / typecheck script。

#### Change

- [x] 保留并适配旧项目图标、菜单切换、颜色、灰条圆角、More / Forge 相关测试；不能删除用例以适应新实现。
- [x] 核对允许文件与实际差异、无全局 token / 新 SVG / 新 dependency / ASAR 修改，再做最终构建。
- [x] 执行全部定向、theme、host-signature 和全量测试，记录实际 passed / failed / skipped；若缺环境造成跳过，先补已有环境路径，不安装新工具绕过。
- [x] 进行隔离真实 DSH smoke：临时 profile / user-data-dir、临时目录、合成 workspaces 与测试模型；日常 profile、真实工作区和登录态不动。证据保存系统临时目录，不新增仓库截图或 harness 文件。
- [ ] 当前桌面产物真实 chooser Cancel/reopen 通过；Choose 的受限真实键盘操作未使原 dialog 返回，故 native adoption/重复目录未验收。已有项目切换与浏览器真实 ASAR DirectoryBrowser 确认/取消/错误重试/新建文件夹通过，不能代替未完成的 native Choose。
- [ ] 检查浅/深色、长标题、同名项目、760×600、375px宽度、150% 内容缩放、列表滚动、键盘 Arrow / Home / End / Enter / Escape / Tab，以及 More / Forge 嵌套 Escape 与焦点。
- [ ] 真实新建聊天中放入未发送草稿与附件，添加/切换后核对符合宿主条件的迁移；选择失败只验证 selection/reference 行为，不声称工作区或草稿事务回滚。
- [x] 最新 main 的重叠文件在隔离候选无冲突集成；最终代码 commit f35af18 已用 --ff-only 本地集成到 main。main 原 task-owned untracked plan 保留，未 stash/reset/force；合并后 build/hash/其它摘要文件精确比较通过，main 回归结果另记。
- [x] 每完成 Step 记录 Execution Log；最终对本文进行一次完整自审，给出实际文件、完成步骤、验证和未覆盖风险。未经验证的场景保持未勾选。

#### Reason

确认“新建聊天可以添加”在真实上下文成立，同时证明既有功能和并行工作未被破坏；保证生成产物和源码一致。

#### Risk

系统 chooser 无法仅靠网页 fixture 完整验证，真实系统 DPI 与内容缩放也不同。主工作区摘要任务可能改变 bundle 与测试；不能拿旧 worktree 的绿测冒充集成后验收。若需要新增仓库文件或改变批准目标，进入 Plan Adjustment 并等待确认。

#### Verification

```bash
npm run build
node --test --test-name-pattern='hero|project visual parity|workspace add' \
  scripts/test-client.mjs scripts/test-sidebar-recents.mjs
node --test scripts/test-theme.mjs scripts/test-host-signatures.mjs
npm test
node --check src/chrome.js
node --check scripts/test-client.mjs
node --check scripts/test-theme.mjs
node --check lib/client.js
git diff --check
git diff --name-only
git status --short --branch
```

预期：已配置测试和构建通过，实际文件不超出允许范围，无新增语法/空白错误。`node --check` 与 `git diff --check` 是语法/差异检查，不称为完整 lint；lint / typecheck 标为未配置。真实 smoke 独立记录通过、失败或未覆盖。

## 4. Changed Files Tracking

下表是相对最新 `main@ef124d1` 的本任务实际差异。main 已提交的摘要分离任务通过无冲突集成保留，不列为本任务修改。

| File | Action | Reason |
| ---- | ------ | ------ |
| `docs/plans/2026-12-10-codex-hero-workspace-add-implementation-plan.md` | Add | 原批准计划及最终逐文件、审查修复、验证、实机限制和安全本地集成记录。 |
| `src/chrome.js` | Modify | 单一持续 `workspace.picker` 委托、唯一所属 native portal 的 Codex 呈现、旧结果上下文和 immutable directory callback lineage guard。 |
| `src/style.css` | Modify | 仅 hero workspace menu marker 下的 280px/6px/28px、材质与 glyph seat 规则；灰条和全局 token 不改。 |
| `src/client.js` | Modify | 用户新增批准的最小修复：brand 保留 workspaces-only，hero 单独 inject workspaces/sessions/layout。 |
| `scripts/test-client.mjs` | Modify | 真 renderer/factory/native/browse 夹具、生产 sibling-provider 注册回归、呈现和上下文边界、pending chooser 与 factory withdrawal 后完整 A/B 回归。 |
| `scripts/test-theme.mjs` | Modify | marker-scoped CSS、bundle 材质/几何及原灰条静态回归。 |
| `lib/client.js` | Modify | `npm run build` 生成；最终 990782 bytes，SHA256 `522cab93c32fc88ece2b65778e0631e59e6985175d5b039b2989f35872603d8f`。 |

## 5. Verification Checklist

勾选表示下述明确证据层级已通过；真实 ASAR 组件加 deferred transport 的测试不是 Windows chooser 完整 Choose 验收。

### 主流程验证

- [x] 项目按钮与宿主 `open=true` 均打开同一持续 factory，已有工作区选择只回调一次。
- [x] 真 native / NEXT 与 browse factory 组件测试：pick/create/onPick 单次、菜单 close 后流和 adoption 持续存在；禁止插件导航调用直接 throw。
- [x] 真 ASAR DirectoryBrowser 确认、取消、create adoption 重试、新建文件夹及 listing/new-folder 错误恢复通过。
- [x] 创建的公开 snapshot upsert 驱动 hero 数据；旧结果被拒绝时已创建对象仍保留，无插件手工重复行。
- [x] Factory 在菜单关闭、More、目录流、adoption 和 error retry 期间持续挂载，不加 key 或第六项输入。
- [x] 当前产物真实 Windows chooser Cancel 不创建、不改变 seed 选择，随后能再次打开。
- [ ] 当前产物真实 Windows Choose 返回目录并完成创建、hero/sidebar 同步。受控真实键盘输入后 original dialog 仍 pending，未取得此证据。

### 关联流程验证

- [x] 侧栏原三项 workspace add 测试仍通过；本任务未修改其文件或调用侧栏 openWorkspace。
- [x] 完整横线 glyph、native plus/check 像素、resolved/placeholder ink、灰条 40px/12px/-2px/上角/下角回归通过。
- [x] More/Forge/模型/预设/权限、活动会话和非 hero 布局的既有全量回归通过；未标记菜单未被新 CSS 规则改写。
- [x] 先前实机已有项目切换保留 plain 未发送文本及实际 Temp txt file token；该证据属于先前产物，最终代码未改宿主迁移路径。
- [ ] claimed、正在提交、目标拒绝附件，以及通过 native Add 新目录的 plain/attachment migration 实机验收；未覆盖。

### 边界情况验证

- [x] native/browse/no-flow、ready/pending empty、目录 capability 卸载/恢复及 host error retry 的真实 ASAR 回归通过。
- [x] Native chooser 尚 pending 时，主 Session 变化、panel/selected away-and-back、同上下文新请求均拒绝旧结果；cancel 后 same-menu fresh Add/ordinary existing selection 正常。
- [x] Factory 在 adoption A 开始后撤出/恢复，再发 fresh B：A 不抢 UI，snapshot 保留 A；B 能唯一成功。immutable callback lineage 回归通过。
- [x] 卸载、connection/reset、hero phase withdrawal、多 main owner、旧 adoption replacement 拒绝；正常 upsert/无关 Session/稳定 connection 更新不误拒绝。
- [x] 唯一 anchor ownership、歧义/缺签名/未知 host marker、关闭/卸载均释放 observer/seats/attributes；native button/role/listener/父子关系保留。
- [x] 同名长标题 suffix、900/375 CSS viewport、长列表滚动/footer、等价 150% CDP 几何的组件回归通过。
- [ ] 真实 Windows canonical 重复目录复用和保留原标题；仅核对宿主原实现，实机未到达。
- [ ] 完整实机浅/深菜单几何、全部 Arrow/Home/End/Enter/Escape/Tab，以及系统级 Windows 150% DPI；仅部分 fixture、先前 Electron zoom1.5/More/Escape 和 dark 初始化证据，不能概括全矩阵。
- [x] 已创建工作区不是选择失败事务回滚；旧 UI 回调只做拒绝，不自动删除宿主对象。

### Test / Build

- [x] 功能、呈现、迟到回调和两个审查缺陷均取得实际可解释 RED→GREEN；并非把 fixture 装配错误计作 RED。
- [x] 当前源码 fresh targeted：**69 passed / 0 failed / 0 skipped**，`127278.0563 ms`。
- [x] 当前源码 theme + host-signatures：**26 passed / 0 failed / 0 skipped**，`440.245 ms`。
- [x] 当前源码 full `npm test`：**637 passed / 0 failed / 0 skipped / 0 cancelled**，`382003.767 ms`。
- [x] 当前 `npm run build`、五个修改 JS/MJS/bundle 的逐项 `node --check` 与 `git diff --check` 均通过。
- [x] `lib/client.js` 由源码构建，非手改；无其它生成产物变化。
- [x] 最新 main 的无冲突隔离集成候选已经重建并重新运行上述验证；旧 623/636 通过记录不冒充最终 637 结果。
- [x] 实机结果和浏览器组件结果独立记录，通过/未覆盖不混淆。

### Lint / Typecheck

- [x] 核对 package.json：只有 build/test，无 lint 或独立 typecheck script。记录“未配置”，不安装新工具。
- [x] `node --check` 与 `git diff --check` 仅是语法/空白检查，不称作完整 lint/typecheck。
- [x] 五输入接口和 Cordis 注入通过实际 renderer/factory/生产注册边界验证，不新增 TypeScript 链。

### 范围与集成

- [x] 实际七文件符合原计划及用户新增的最小注入授权；无版本/锁/依赖/全局 token/ASAR/daily profile 改动。
- [x] main 的摘要分离任务已经在隔离候选无冲突保留；未 stash/reset/force、未改他人工作。
- [x] 通过审查的代码 commit `f35af18` 已安全 fast-forward 到 main；文档仍在 feature 完成，合并后 build/hash/摘要保留核对通过。完整 main 回归与文档合并结果见后续记录。
- [x] 未推送、未发布、未创建 PR。

## Plan Adjustment

### 已批准：hero 生产注册注入声明修复

- 原计划：Step 2 不修改 `src/client.js` 注册，六文件范围。
- 新发现：实机日志 `cannot get property "sessions" without inject`、`slot entry crashed in 'conversation.hero.workspace'`。原 scope 仅 inject workspaces，Step 4 guard 实际读取 sessions/layout，Cordis 撤出插件 hero 后显示 native fallback，导致用户看到灰条消失；不是 CSS 灰条回归。
- 用户明确批准：只修复 hero 所需注入声明并添加真实注册边界回归。
- 实际修复：brand 独立保留 `ctx.inject(['workspaces'])`，hero 独立 `ctx.inject(['workspaces', 'sessions', 'layout'])`。不改 register helper、样式或宿主。
- 新增范围：`src/client.js` Modify；已有 `scripts/test-client.mjs` / `lib/client.js` 对应回归和生成产物。
- 回归：真实生产 bundle apply + real Cordis sibling service provider，防止 root service inheritance 掩盖漏声明。RED 1 fail（undeclared sessions），GREEN 1 pass，相关 hero 45/0/0；实机 gray strip 恢复。
- 证据：`hero-injection-adjustment-report.md`、`hero-injection-red.log`、`hero-injection-green.log`、`hero-injection-review.md`。

### 执行记录方式确认

用户将原“每次文件修改立即改计划”调整为最终完成时集中更新；中途 evidence/progress 保存在 Temp，未把他人文件列为本任务修改。

### 未扩大范围：审查发现的 callback lineage 修复

两项 P2 均属于原 Step 4 的旧结果归属保护。修复仅在 `src/chrome.js`、既有测试和生成 bundle 内，没有增加 factory 输入、第二 picker、私有服务、业务 adding/error store 或宿主导航链。

真实 Windows Choose 未完成是验收限制，不是已经证明的宿主/插件 bug；不为“强行绿测”修改生产流或伪造 chooser 返回。保留未覆盖项，不增加范围。

## Execution Log

### Phase 1 — Implementation Plan Created

Modified:

- `docs/plans/2026-12-10-codex-hero-workspace-add-implementation-plan.md`

Changes:

- 将已确认的 Mini Plan 转为五个顺序执行 Step。
- 固定 factory 持续挂载、宿主状态所有权、局部呈现、迟到结果边界和六文件范围。
- 初始化实际文件记录、验证清单、调整流程和执行日志。

Reason:

- 用户要求先审阅正式执行文档，再授权 Coding。

Verification:

- 已通过文档结构自检：五个 Step 均包含 Target / Current Behavior / Change / Reason / Risk / Verification，代码围栏成对，无未完成占位符；Changed Files Tracking 仅记录实际新增的本文。
- 已核对允许的六文件范围、factory 持续挂载、无 child 重复声明、宿主状态所有权与迟到结果边界；所有 Coding / 验收项保持未勾选。
- `git diff --check` 通过；`git status --short --branch` 显示主分支仍为 `main@b0b8edc`，原有摘要脏文件保留，本轮仅新增本文。
- 当前阶段没有运行构建或功能测试，没有创建 worktree、提交或合并；Step 1–5 尚未开始。

### Step 1 Completed — 真实宿主 RED 夹具（commit `bf7aea4`）

- Modified：`scripts/test-client.mjs`。
- Changes：hero 分支使用真实 renderer、WorkspacePickerFactory、native/browse occupant 与 locale/snapshot/deferred transport；只增强 hero，gear/view 原 loader 保留。禁止插件导航动作直接 throw。
- Reason：证明 factory child 所有权、持续挂载和实际 Add 路径，而非自绘菜单假成功。
- Verification：初始 core **0 pass / 2 intended fail / 0 skip**（缺 Add），已有选择通过；fixture smoke 7/0/0、gear/view 11/0/0、theme 20/0/0。review Spec/Quality Approved。缺依赖 junction、最小 session adapter、path accessible name 装配问题先修复，不计作功能 RED。
- Evidence：`step-1-report.md`、`step-1-core-red.log`、`step-1-fixture-smoke-final.log`、`step-1-review.md`。

### Step 2 Completed — 单一持续 factory 委托（commit `cac4330`）

- Modified：`src/chrome.js`、`scripts/test-client.mjs`、生成 `lib/client.js`。
- Changes：`renderFactorySlot('workspace.picker', { open, anchorRef, selectedId, onPick, onClose }, { fallback })` 常驻；两种缺失场景仅保留 existing selection fallback，More 独立。
- Reason：目录权限、cancel/busy/error/create/canonical/upsert 均留给宿主，成功只交回 hero onPick。
- Verification：core RED 1 positive/2 missing-Add fail → GREEN 3/0/0；core/fallback/static 6/0/0；侧栏 3/0/0；More/Forge 4/0/0，build/syntax/diff check 通过；review Approved。
- Evidence：`step-2-report.md`、`step-2-core-red.log`、`step-2-core-green.log`、`step-2-review.md`。

### Step 3 Completed — 仅所属 native menu 的 Codex 呈现（commit `84de3bb`）

- Modified：`src/chrome.js`、`src/style.css`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`、生成 bundle。
- Changes：rc.5 marker + 唯一 CSS anchor + native DOM signature fail-closed；280px/6px/28px、footer 在 native scroll 外、现有材质/阴影；createPortal 复用 PrototypeIcon seat，保留 native SVG/button/label/role/listener。
- Reason：仅投影此菜单，不扩大到未标记 native/Forge/模型菜单，不改变灰条。
- Verification：owner/glyph/static RED 0/4fail，geometry RED 0/1fail → helper/ownership 7/0/0、geometry 1/0/0、target 20/0/0、theme 21/0/0、More 4/0/0、side 3/0/0。x4/8/12、y7.35 stroke 验证保留。最初 body zoom 几何错误改为 CDP 等价 CSS507×400/DPR1.5，不声称系统 DPI。review Approved。
- Evidence：`step-3-report.md`、`step-3-owner-glyph-static-red.log`、`step-3-geometry-red.log`、`step-3-targeted-green.log`、`step-3-review.md`。

### Step 4 Completed — 公共上下文 guard（commit `5ceedad`，最终审查修复另记）

- Modified：`src/chrome.js`、`scripts/test-client.mjs`、生成 bundle。
- Changes：alive/token/selected/content/mainView session/panel/reset/hero phase 归属；正常 close、upsert、无关 session/稳定 connection 不撤销；稳定 close callback 防止 empty ready/pending React185 loop。
- Reason：拒绝旧 UI 结果，不复制宿主 flow/error/navigation，不删除已创建对象。
- Verification：late RED 2 positive/6 fail → targeted 43/0/0、theme21/0/0、side3/0/0、关联7/0/0。stable connection positive RED 后撤掉误失效订阅。review 指出误插入无关 host geometry fixture 两行，已恢复并独立回归1/0/0；最终 Spec/Quality Approved。
- Evidence：`step-4-report.md`、`step-4-late-red.log`、`step-4-connection-red.log`、`step-4-targeted-final.log`、`step-4-review.md`。

### Approved Injection Repair Completed（commit `49a52fb`）

- Modified：`src/client.js`、`scripts/test-client.mjs`、生成 bundle。
- Changes：只补 hero sessions/layout 注入、brand scope 不变；真实 sibling-provider 生产注册边界回归。
- Reason：用户实机灰条缺失由 Cordis undeclared service 导致，必须按新增授权修复。
- Verification：RED1/GREEN1、hero45/0/0；实机恢复 40px/rgb243/12px/-2px/20px20px00，focused Spec/Quality PASS。
- Evidence：上方 Plan Adjustment 与 injection report/review。

### Latest-main Integrated Candidate（checkpoint `ee34cab`）

- Modified：无新功能范围；`main@ef124d1` 的摘要分离提交通过 `git merge --no-commit --no-ff main` 无冲突纳入 feature，并保存 merge checkpoint。
- Changes：保留另一任务 README/locales/session-summary source/style/plan；相对 main 本任务仅六 code/test/generated 文件及本文。
- Verification：集成 build 987948 bytes、target55/0/0、theme/signature26/0/0、full623/0/0。这些是后续 P2 修复前历史记录，不用作最终验收。

### Final Review Fixes Completed — pending chooser 与 surviving adoption lineage（commit `f35af18`）

- Modified：`src/chrome.js`、`scripts/test-client.mjs`、生成 `lib/client.js`。
- Finding 1：真实 NativeDirectoryFlow 用最新 outcome callback，pending chooser A → main/panel/new UI request B → A settlement 会借 B token。严格生产 scope 独立 RED：stable1pass/3fail；repo RED8tests/2pass/6fail。
- Initial repair：观察唯一所属 enabled native menu command 固定 directory operation pin；ready empty/error retry 由 stable factory-only onClose 识别，ordinary existing/fallback 清 pin。没有 stop/prevent/reparent/global keydown。
- Finding 2：初版在 choose settlement 读取 mutable owner，factory 撤出后 surviving create A 可借 fresh B owner。真实 current/base 对照：新代码 fail/base pass；新增完整 A/B repo RED1fail。
- Final repair：真正 Add/retry pin 同步发布 React state，callback 只使用本 render immutable directory/request snapshot；ref 仅作 ordinary selection 清 pin 的 presence，不读未来身份。factory withdrawal A 不抢 UI、snapshot 保留 A，B 唯一合法成功。
- Verification：全部 retained pending/cancel/same-menu freshAdd/ordinary/fallback/empty/retry/native/browse/keyboard tests GREEN；implementer target65/0/0。独立原4probe 4/4 PASS、factory lifetime probe PASS、正常选择/full A-B focused3/3 PASS；最终 scoped Spec/Quality PASS，见 `hero-lineage-final-review.md`。历史 HOLD 结论不冒充最终 gate。
- Evidence：`whole-branch-final-review.md`、`hero-pending-picker-review-report.md`、`hero-pending-picker-lineage-report.md`、`hero-pending-picker-lineage-red.log`、`hero-lineage-review-original-probe.log`、`hero-lineage-review-factory-probe.log`、`hero-lineage-final-review.md`。

### Step 5 Verification Recorded — 当前自动验收通过，native Choose 未覆盖

- Modified：最终生成 bundle 与本文；实际文件见 Changed Files Tracking。
- Environment：Node v24.19.0；插件0.5.10；DSH0.2.2-rc.5。使用已有 `DSH_ASAR=D:/Program Files/DeepSeekHarness/resources/app.asar`、`DSC_PLAYWRIGHT_PATH=D:/Develop/playwright-cli/node_modules/playwright`、`DSH_BROWSER_EXECUTABLE=C:/Program Files/Google/Chrome/Application/chrome.exe`、`DSC_BROWSER_CHANNEL=chrome`，未安装新工具。
- Commands / results：
  - `npm run build`：PASS，client990782 bytes；SHA256 `522cab93c32fc88ece2b65778e0631e59e6985175d5b039b2989f35872603d8f`。
  - `node --test --test-name-pattern='hero|project visual parity|workspace add|host window geometry: real directory' scripts/test-client.mjs scripts/test-sidebar-recents.mjs`：69/0/0，127278.0563ms。
  - `node --test scripts/test-theme.mjs scripts/test-host-signatures.mjs`：26/0/0，440.245ms。
  - `npm test`：637/0/0、cancelled0，382003.767ms。
  - `node --check` 逐项覆盖 src/client.js、src/chrome.js、scripts/test-client.mjs、scripts/test-theme.mjs、lib/client.js；`git diff --check` PASS。lint/typecheck 未配置。
- Current native smoke：Temp root `C:/Users/guojl/AppData/Local/Temp/dsc-hero-workspace-electron.6Q1Wjr`，actual main PID65456/launcher47404，同一 final SHA。原样 public dialog.showOpenDialog 调用返回 canceled:true/filePaths[]，seed Workspace Add QA 不变；Cancel 后真实 nested #32770 chooser 再次打开。
- Native limitation：exact ownedPID/HWND/class/foreground + ownTemp path guard 下真实 Alt+d/path/Enter/Alt+s 已发送，original dialog 未返回。仅证明操作未完成，不诊断插件/宿主 bug，不 claim Choose/adoption/duplicate/native draftcopy成功。未伪造 bridge、返回值或 private IPC；app close/PID exit 确认。
- Prior independent smoke：light灰条、plain unsent existing switch、actual txt attachment existing switch、760×600实体窗 Electron zoom1.5→CSS507×400/DPR1.5、280pxmenu/check/plus/Escape/More PASS；dark Temp profile scheme=dark初始化。属于先前产物证据，不冒充当前 full dark/claimed/OS DPI验收。
- Evidence：`final-lineage-build.log`、`final-lineage-targeted.log`、`final-lineage-theme.log`、`final-lineage-full-test.log`、`final-automated-verification-manifest.json`、`desktop-final-report.md`，均在 `C:/Users/guojl/AppData/Local/Temp/dsc-hero-workspace-exec-h2prieus/`；native root含keyboard-results/cancel-proof/native JSON。
- 最终代码 `f35af18` 已在2026-12-11通过 `git merge --ff-only f35af18` 集成到 main；无 push/publish/PR。最终文档提交和合并后的测试实际结果另记。

### Local Code Integration Completed — main `ef124d1 → f35af18`

- Preconditions：main branch、HEAD ef124d1、tracked/index clean、唯一 untracked 为本任务原 hero plan；该 plan 与事前 Temp backup byte-for-byte 相同。
- Scope：`git diff ef124d1 f35af18 --name-only` 精确为六个 reviewed code/test/generated 文件；`main` 是 f35af18 ancestor，允许安全 FF。
- Command：`git merge --ff-only f35af18` 成功。没有 pull/push/PR、stash/reset/force、清理或覆盖他人文件。
- Post-merge build：`npm run build` 成功，990782bytes，SHA仍522cab93c32fc88ece2b65778e0631e59e6985175d5b039b2989f35872603d8f；五 JS/MJS syntax及diffcheck通过，build未产生tracked diff。
- Retention：README、session-summary locales/source/style及其计划相对 ef124d1 `git diff --exit-code` 为零；摘要任务测试与hero测试共同通过先前final637套，main重跑完成：full637/0/0、target69/0/0、theme26/0/0，具体见下项。
- 合并后实际重新执行：`npm test` **637 passed / 0 failed / 0 skipped / 0 cancelled**，363244.9041ms；target **69/0/0**，121307.2189ms；theme/signatures **26/0/0**，596.4139ms。证据 `final-main-full-test.log`、`final-main-targeted.log`、`final-main-theme.log`、`final-main-verification-manifest.json`。
- 文档在feature中完成，main原untracked计划一直未动；随后只归档已验证的本任务原文并FF仅文档提交。此文为该文档提交的最终执行记录；git revision可由包含本文的提交确定。

## Remaining Risks

- **真实 native Choose/adoption 未覆盖。** 当前 artifact Cancel/reopen 已通过，目录路径键盘动作后 original dialog 仍 pending；不能将 passing deferred-transport fixtures 当 Windows chooser 完整成功，也不能据此判定生产 bug。
- Native duplicate canonical directory/title retention、新目录 plain/claimed draft+attachment、submitting/rejected target、完整实机 dark/Tab/keyboard矩阵未覆盖；继续沿宿主行为，无插件业务绕行。
- 只验证当前 rc.5 DOM/menu签名；未知宿主呈现 fail closed。真实 liveshare 权限、其它宿主版本和 Windows 系统150%DPI未实测，CDP CSS几何/Electron内容zoom不是系统DPI。
- workspace创建与会话/输入迁移不是事务；guard拒绝 UI回调不删除已创建宿主对象，不承诺全链路回滚。
- 审查两项 P2 已按真实 fixture RED→GREEN修复；最终自动637/69/26全部0fail0skip。最终 scoped Spec/Quality PASS，main已FF到f35af18；main重跑637/69/26全部0fail0skip按实际日志记录，不依据历史623/636或中间HOLD承诺。
- Temp证据用于复核而非仓库新harness/assets；会随系统清理失效，因此本文保留命令、计数、artifact hash、实际未覆盖条件。未对本地功能宣称无证据 Codex1:1。

## Approval Gate

原正式计划与 minimal hero injection adjustment 已获用户批准；Step1–4及其审查修复已执行，Step5自动验收已执行，真实nativeChoose与其它组合场景保持未勾选。

本地合并沿用用户既有明确授权。Independent scoped Spec/Quality PASS 与当前自动验收通过后，代码已安全 FF 到 main@f35af18；main重跑637/69/26全部0fail0skip；最终文档仅记录本文，由本地git提交/FF集成。绝不push/publish/PR、stash/reset/force或覆盖他人文件。
