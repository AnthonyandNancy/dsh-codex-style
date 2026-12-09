# Implementation Plan

**主题：** 输入框上方的 Codex Todo 与摘要面板同级开关
**状态：** 已批准在独立工作树执行；Todo 真机视觉验收由用户完成。
**基线：** `codex/codex-design-five-fixes` @ `2893f1d`，插件 `0.5.4`，已调查宿主 DSH `0.2.2-rc.5`。本文路径相对于内层 Git 仓库。
**执行方式：** 明确获批后按 Superpowers `executing-plans` 顺序执行；行为改动先写红测，再做最小实现和绿测。完成后按实际差异更新第 4 节；每步完成时记录结果，不为逐文件记账打断编码。
**技术栈：** DSH/Cordis 公开客户端槽位、React `h()` 和 portal、CSS、Node.js ≥20、`node:test`、现有 Playwright/Chromium 夹具。

## 1. Goal

| 目标 | 成功标准 |
| --- | --- |
| 优先解决 Todo 底色 | 收起时触发器背景透明，不铺胶囊底色；展开时明暗分别匹配 Codex **任务浮层**的实际底色，包括透明度与背景合成。先锁定两主题实测值，再写 Todo 专属 CSS。`#262626` / `#FAFAFA` 是当前 DSH 的 dock 颜色，不是目标；Goal、Queue 和其他浮层用色不变。 |
| 复刻输入框上方 Todo | 同主题、缩放及任务数据下，对齐 Codex 的步数入口、浮层结构、三态图形、文字、定位、滚动及动效。复用 DSH `todos` 投影，回合结束保留清单、下一回合清空；不出现原生与插件两套 Todo。 |
| 摘要面板可独立启停 | 「自定义 → 插件 → 本插件详情 → 包含的组件」出现与现有开关同级的「摘要面板」组件。宿主持久化状态；有效关闭时移除真实面板、入口及私有订阅，不影响 Todo 或其他开关。没有真实面板挂载就不交付空开关。 |

**不包含：** 不改 `todo_write`、会话日志、任务历史节点、宿主 `app.asar`、编辑器、发送/停止、Goal/Queue、共享 dock 几何或共享浮层样式。不改思考摘要、会话悬停卡、性能用量、右栏和 `/body`、`/header` 兼容入口。不新增 Host RPC、第二套设置存储、运行时依赖或完整 Summary 面板；完整面板有独立计划和审批边界。

## 2. Current Understanding

| 模块 | 当前调用链与所有者 | 变更边界 |
| --- | --- | --- |
| Todo 数据 | 宿主 `dsh-tool-todo`：`todo_write` → 会话 `todo/write` 全量快照 → `todos` 投影最后一次写入生效；`turn/end` 保留，下一次 `turn/start` 清空。正文任务工具记录是独立消费方。 | 继续通过槽位 `useProjection('todos')` 取数；不缓存或写回任务，不联动正文记录。 |
| Todo 槽位 | `ConversationContent` → `conversation.input.dock`（Session list）→ `TodoDock`（`id: 'todo'`，`order: 0`）→ `TodoPanel`。同槽 Goal `order: 10`、Queue `order: 20`。宿主公开列表规则允许同 `id` 以更小的 `priority` 遮蔽单个 cell。 | 只替换 `todo`，作用域卸载后恢复原生条目。不要注册另一个 ID 再隐藏原生节点。 |
| Todo 展示 | 宿主默认收起，点击改变 `aria-expanded`，收起立即卸载 `ul`；清单为零不渲染。`src/style.css:13–33` 将它改为 32px 起的胶囊及较宽内联卡；状态点、箭头、计数仍来自宿主；有单行省略、删除线和箭头透明度过渡。`assets/tokens.css` 深/浅 `--cx-dock-surface` 为 `#262626` / `#FAFAFA`。 | 移除 Todo 专属旧规则。其他槽位占用项、`--cx-dock-*` 和宽度轴不改。 |
| Codex Todo 参照 | [公开设计站](https://codex-design.beacon.host/?utm_source=chatgpt.com#cards) 的指南、token、组件标记及图标目录给出通用视觉基准，未完整覆盖 Todo。Windows Codex `26.1120.6357.0` 的 `761057.71d417d957.js`（输入区进度入口）、`407859.bb57f12697.js`（`codex.todoPlan.pillProgress`）、`49792.d8d33ace73.js`（实际 Tooltip）给出组件专属证据。 | 入口是 12px 环和 `Step X / Y`；上方可交互浮层间距 8px、外壳宽度上限 384px。不用站点通用时长推断浮层动效，不移植 Codex 的运行态门槛。 |
| 摘要面板 | Codex `ThreadSummaryPanel` 是顶部 Summary 控件的独立界面。当前源码和已装 `0.5.4` 未发现同一挂载；`src/chrome.js:829` 的 `Summary` 注释指会话 `cwd`。思考摘要、ThreadHoverCard 和宿主 StatsPills 都不是目标。 | 已有未跟踪的[独立摘要面板计划](2026-12-09-codex-session-summary-implementation-plan.md)，其 `codex-style-session-summary` / `/session-summary` 已包含同级开关设计；它不是已实施代码，也不随本文获批而自动获批。两份计划不得重复注册。 |
| 设置 → 前端 | 原生 `RowSwitch` → 宿主 `pluginManager.setPluginEnabled(entryId, enabled)` → profile patch 与 `plugin-manager/changed` → `src/body.js::watchCodexPresentation` 重新查询 `pluginInventory.list()`，按 `enabled && fiberPhase === 'active'` 装卸可选子作用域。重连时同样重新读取。 | 沿用 `/navigation` 和 `/image-annotations` 的组件清单与生命周期。`plugins.detail.section` 是支持信息区，不用它自绘开关。 |
| 构建和分发 | `scripts/build.mjs` 将客户端源文件、CSS、`assets/icons.json` 拼进已跟踪的 `lib/client.js`；`package.json` 发布 `lib`、`locale`，`scripts/install.mjs` 使用显式复制清单。 | 只走既有构建链。不手改 `lib/`；摘要有真实接入时才新增组件标记产物和对应语言文件。 |

**状态边界：** Todo 步数、完成比和列表由当前投影派生；插件只持有浮层开闭、定位、焦点及动效。摘要开关的持久值归宿主，有效挂载归可选子作用域，不与 Todo 共享状态。

## 3. Implementation Steps

**开工门槛：** 收到明确确认后复核 `git status --short --branch`、`git rev-parse --short HEAD` 和第 4 节文件差异，保留已有未跟踪计划。其他计划若已改动同一文件，先复核本计划的契约与范围，否则进入 Plan Adjustment。验证使用测试会话或临时 profile，不改日常 DSH 配置。不顺带重构、添加依赖或提前抽象。下列代码块是执行规格，审批前不应用。

### Step 1 — 先核准 Todo 底色和桌面参照

#### Target

当前计划的取证记录；只读对照 `src/style.css:13–33`、`assets/tokens.css`、Codex 任务入口及其 `Tooltip-FE0nMY` 浮层，不改产品或测试代码。

#### Current Behavior

DSH 收起和展开共用 dock 实色。Codex 收起入口无底；展开面板的 `--tooltip-background-color` 经主题及窗口级联计算，设计站没有给出这块面板的两个最终色号。

#### Change

- [ ] 同任务、窗口宽度、系统 DPI 和应用缩放下，在本机 Codex 分别打开深、浅色的真实 Todo。每主题记录收起、悬停、浮层静止态与版本/窗口类型；中心取样避开文字、边框、投影和动效帧。截图保存在非发行位置。
- [ ] 用可用的只读检查方式记录浮层外壳 computed `background-color`、`opacity`、`border`、`box-shadow`、`backdrop-filter` 和变量来源，与截图比对。有 alpha 时分别记录源 RGBA、下层表面及合成色，不用截图像素替换半透明源值。确认触发器无实色底，并记录浮层进出、跨 8px 空隙、点击/键盘聚焦以及减弱动效的实际表现。
- [ ] 在本步 Execution Log 锁定两主题数值及动效，作为 Step 3 输入。无法证实实际浮层底色或目标变体时暂停，记录缺失证据并等待确认，不拿共享 dock 色、通用菜单色或别的 Tooltip 动画值顶替。

#### Reason

底色是优先项；先确认实际层叠结果，避免把现有共享表面误当成 Codex 的任务浮层表面。

#### Risk

Goal、旧 Tooltip、阴影或透明度合成均可能被误取样。RGBA 相同也不保证两应用合成像素相同；差异在 Todo 作用域定位，不能调全局表面。

#### Verification

深、浅主题各有真实 Todo 入口和打开浮层截图、底色/材质数据与动效证据，能区分运行时实测和静态推断。两主题未锁定前不进入实现步骤。

### Step 2 — 定点接管 Todo 槽位和进度入口

#### Target

新增 `src/todo.js::deriveTodoProgress/mountCodexTodo`；修改 `src/client.js::apply`、`scripts/build.mjs`、`scripts/test-client.mjs::loadClientExports` 及 Todo 注册夹具；构建更新 `lib/client.js`。

#### Current Behavior

宿主 `TodoDock` 同时读投影和渲染点击折叠卡。插件目前无 Todo 槽位贡献，已有 list/keyed 覆盖、生命周期和 locale 服务可复用。

#### Change

- [ ] 先用 `loadClientExports` 从实际 bundle 暴露 Todo 函数，断言空值返回 `null`，`[pending, in_progress, completed, completed]` 返回 `{ step: 2, total: 4, percent: 50 }`；无进行中选首个未完成，全完成选末项。多个进行中取首项，不在 UI 强制唯一。
- [ ] 任务投影只读。进度纯推导如下，组件不保存第二份任务数组，也不添加 Codex 的运行态显隐门槛：

  ```js
  function deriveTodoProgress(todos) {
    const total = todos?.length ?? 0;
    if (!total) return null;
    const active = todos.findIndex(item => item.status === 'in_progress');
    const next = todos.findIndex(item => item.status !== 'completed');
    const done = todos.filter(item => item.status === 'completed').length;
    return { step: (active >= 0 ? active : next >= 0 ? next : total - 1) + 1, total, percent: 100 * done / total };
  }
  ```

- [ ] `mountCodexTodo(ctx)` 只查同一 `todo` cell 的竞争项，沿用 `mountCodexBody` 的优先级模式。`makeCodexTodoDock(ctx)` 返回接收 `{ useProjection, sessionId, t }` 的组件；`t` 复用 `todo.title`、`todo.status.*`。新增步数文案留在 `src/todo.js`，用 `useSource(ctx.locale).active` 响应宿主语言切换，中文「第 X 步 / 共 Y 步」、英文 `Step X / Y`。

  ```js
  const name = 'conversation.input.dock';
  const TodoDock = makeCodexTodoDock(ctx);
  ctx.slots.inject(name, () => {
    const priorities = ctx.slots.entries(name)
      .filter(entry => entry.options.id === 'todo')
      .map(entry => entry.options.priority ?? 0);
    return ctx.slots.register({ name, id: 'todo', order: 0, priority: Math.min(0, ...priorities) - 1, locale: 'conversation' }, TodoDock);
  });
  ```

- [ ] `apply` 随主插件通过 `ctx.inject(['slots', 'locale'], mountCodexTodo)` 启用；构建器只读入并拼接 `src/todo.js`，不新增 Host 服务。`CodexTodoProgress` 仅在非空时挂载，按 `sessionId` 隔离呈现状态；实时快照不重建同一会话触发器。用自有 `data-dsc-todo-trigger`，不伪装成旧原生测试标记。
- [ ] 注册测试断言同 ID、`order: 0`、优先级胜出及释放后原生仍在；Goal/Queue 的 ID、顺序与注册数不变。真实宿主验收再确认只有一个实际渲染胜者。

#### Reason

原生折叠 DOM 生命周期不能支撑独立浮层。公开同 ID 覆盖只接管展示，不搬 DOM、不换整块输入区、不复制业务状态。

#### Risk

宿主版本兼容声明不限，但已调查的是 rc.5；槽位未就绪由 `inject` 等待，不能靠私有选择器模拟同 ID 覆盖。已知兼容边界记入验证结果。

#### Verification

新增用例先跑 `node --test --test-name-pattern='Todo' scripts/test-client.mjs`，应因无新接口/注册而红；最小实现后 `npm run build && node --test --test-name-pattern='Todo' scripts/test-client.mjs` 通过。核对生成的跟踪产物只有 `lib/client.js` 的预期变化。

### Step 3 — 还原透明入口、列表浮层和动效

#### Target

`src/todo.js::CodexTodoProgress/TodoTaskPopover`、`src/style.css` 的 Todo 专属规则、`assets/icons.json`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`、`scripts/test-icon-assets.mjs`；构建更新 `lib/client.js`。复用 `createPortal`、`useId`、`PrototypeIcon` 及面板测量和清理方式，不改公共 `Popover` 行为。

#### Current Behavior

旧样式靠 `:has(ul)` 切卡宽、靠 `nth-child` 装饰原生 header；`ul` 上限 160px，单行省略，完成项删除线。收起即卸载，没有独立浮层进出生命周期。

#### Change

- [ ] 先写 DOM/主题红测：入口无底、列表在 body portal、打开不撑宽或撑高 dock、三态 glyph 及完成项无删除线。移除仅锁定旧 Todo 结构的断言；保留既有 Goal/Queue 断言。以自有 `data-dsc-todo-trigger` / `data-dsc-todo-popover` 定位：

  ```js
  assert.equal(await trigger.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
  assert.equal(await panel.evaluate(el => document.body.contains(el) && !el.closest('[data-slot="conversation.input.dock"]')), true);
  assert.equal(await completedText.evaluate(el => getComputedStyle(el).textDecorationLine), 'none');
  ```

- [ ] 替换原 Todo 专属 CSS。入口两主题均 `background: transparent`；12px 环用 2px stroke，轨道透明度 `0.16`，进度从顶部起，数字等宽。面板 `background: var(--dsc-todo-popover-fill)`，用既有 `data-dsc-color-scheme` 只在 Todo portal 上绑定 Step 1 锁定的两主题值。描边、圆角、投影及对比度按同组件实测校准。不改 `assets/tokens.css` 或共享 `--cx-popover-fill`。
- [ ] 用 `createPortal` 将 `TodoTaskPopover` 渲染到 `document.body`。复用已有锚点 rect 测量与监听清理方式，但不套用公共菜单默认宽度和角色。浮层优先在触发器上方居中，间距 8px，外壳上限 384px、列表内容上限 320px；按视口可用空间碰边、限高，内层滚动。打开前首测，以免从视口角落闪入；仅在打开时监听锚点及面板尺寸、滚动和窗口变化。锚点从 DOM 移除即关闭。
- [ ] 每项用 `li`，图文间距 8px、16px 状态位。正文可换行，完成项降对比不加删除线；装饰 SVG 置为 `aria-hidden`，用宿主状态文案提供非视觉状态信息。沿用 `PrototypeIcon` 与 `assets/icons.json` 增加自绘的 `todoPending`、`todoInProgress`、`todoCompleted`，分别为空心圆、转动的环和圆形勾选。保留原版光学比例和 `currentColor`，不分发未获许可的官方 SVG、不新增外链。资产测试覆盖新键、网格、引用及已有安全约束。
- [ ] 鼠标悬停或键盘焦点打开；让指针能跨 8px 空隙进入面板而不退出，不扩大触发器到输入区。按钮使用 `aria-expanded`、`aria-controls`；面板用有名称的非模态区域及可聚焦的滚动容器，而非菜单。Tab/Shift+Tab 能进入和离开；Escape 关闭并在必要时回焦，且不因回焦立刻重开；外点关闭不夺取焦点。点击和触摸按 Step 1 证据定案；任一方案都不得破坏已有键盘路径。会话变化、任务清空或插件卸载时释放 portal、监听、observer 和挂起回调。
- [ ] 入口淡入/出 150ms；环首填延迟 150ms、持续 300ms，更新 120ms `ease-out`；进行中图标旋转周期 2s。浮层进出采用 Step 1 确认的实际表现，不添加内联高度动画。有退场时仅在 Todo 局部保留动效所需节点，退场内容不可交互，重开取消旧退场，不显示上一会话的任务。 `prefers-reduced-motion: reduce` 下关闭旋转、位移、缩放和进度插值，仍显示正确终态。
- [ ] 以 Step 1 记录的值检查两主题底色，同时保存前后状态截图。除背景外还核对边缘、透明度合成及 hover 时是否引入新底色，不以“颜色近似”替换证据。

#### Reason

将贴近输入框的进度入口与状态列表分开，修正底色和布局；portal 避免裁切和输入高度跳动，不把 Todo 体验强加给公共菜单。

#### Risk

交互式浮层跨越 portal，要防止鼠标跨缝关闭、焦点回送重开、退场和重开竞争，以及过时定位监听。半透明底与下层表面的合成可能不同，不通过调整共享颜色消除差异。

#### Verification

用 `node --test --test-name-pattern='Todo' scripts/test-client.mjs` 和相关主题/图标断言确认红测的问题来自旧呈现，实施后执行 `npm run build && node --test scripts/test-client.mjs scripts/test-theme.mjs scripts/test-icon-assets.mjs`。两主题分别将计算底色和截图与 Step 1 对照，用第 5 节实际走鼠标、键盘、减弱动效、任务更新及同槽回退流程；不能以静态 CSS 通过代替视觉验收。

### Step 4 — 核验真实摘要挂载并接入同级开关

#### Target

`src/body.js::watchCodexPresentation`、预期挂载函数 `mountCodexSessionSummary`、`src/session-summary.mjs`、`locale/session-summary/{zh,en}.json`、`cordis.patch.yml`、`package.json`、`scripts/build.mjs`、`scripts/install.mjs`、`scripts/test-client.mjs::presentationFixture`、`scripts/test-install.mjs`；构建刷新 `lib/client.js` 并生成 `lib/session-summary.js`。本步不新增面板 UI 或数据，也不改其 owner 文件。

#### Current Behavior

`2893f1d` 只有前进后退和图片批注走该可选呈现 watcher；摘要面板挂载不存在于这版源码。独立计划已定义 `codex-style-session-summary` / `/session-summary`，但不是已合入的代码。

#### Change

- [ ] 首先运行 `rg -n 'mountCodexSessionSummary|codex-style-session-summary|/session-summary' src cordis.patch.yml package.json scripts/build.mjs scripts/install.mjs` 并追踪实际挂载和释放路径。若独立计划已接通面板和开关，直接核验，不重复登记或注册；若只有真实面板且无需修改额外文件，可执行以下接线；若仍无面板、需迁移名单外 owner 或要新增面板，记录 Plan Adjustment 并暂停。保留已验证的 Todo，不发布空开关。
- [ ] 先扩展库存夹具：`enabled = false`、`loading`、缺行均为零挂载；`active` 才挂载一次；重复事件、陈旧应答、重连和主插件卸载不会留下第二份 slot、样式或订阅。安装夹具同时覆盖缺省行和两个显式用户值。复用现有导航及 legacy 断言。新接线的关键断言：

  ```js
  assert.equal(defaults.get('codex-style-session-summary').name, manifest.name + '/session-summary');
  assert.equal(defaults.get('codex-style-session-summary').disabled, false);
  assert.equal(manifest.exports['./session-summary'], './lib/session-summary.js');
  assert.equal(manifest.exports['./session-summary/locale/*.json'], './locale/session-summary/*.json');
  ```

- [ ] 按现有可选模块新增一个同级 patch 行，以稳定 ID 对应 `./session-summary` 及 `./session-summary/locale/*.json`。如果原面板可见则保持缺省开启；已有实现的明确默认值与用户覆盖均不得被重置。元数据用 `meta.title`、`meta.description`，中文版显示「摘要面板」，说明只启停该功能，依赖主界面。标记模块沿用：

  ```js
  export const name = 'codex-style-session-summary';
  export function apply() {}
  ```

- [ ] 在 `watchCodexPresentation` 的 `effects` 中接入 `path: '/session-summary'`、`name: 'codex-style-session-summary-presentation'`、`apply: mountCodexSessionSummary`，`inject` 沿用已验证的 mount 依赖。沿用 revision guard、`ctx.plugin` 和 dispose；不得保留并行的无条件挂载。停用只回收该面板的入口、已打开呈现、焦点管理和订阅，不清除会话数据。宿主返回 `restart-required` 时不提前显示已生效。
- [ ] 构建将标记写到 `lib/session-summary.js`；本地安装预检和复制清单加入该入口和 en/zh locale。优先复用宿主 profile patch 持久化，不另加偏好存储、RPC 或轮询。

#### Reason

让 DSH 生成真正同级的组件开关和持久化记录，并确保开关有唯一的作用对象。

#### Risk

独立计划触及共享的构建、watcher、测试和安装文件；源码差异不能靠重复接线掩盖。安装后有行不代表成功激活，必须分别验证热切换和重启路径。

#### Verification

挂载门槛满足后执行 `npm run build && node --test scripts/test-client.mjs scripts/test-install.mjs`，新接线先红后绿。临时 profile 验证只有一条摘要组件行，覆盖打开时关闭、重开、重连、重启和回滚，确认 Todo、其他开关不变。没有真实挂载时记录阻塞，不勾完成。

### Step 5 — 最终回归并核实交付文件

#### Target

本计划第 4 节已登记的文件和第 5 节验收记录。复用现有构建、Node 测试、Playwright/Chromium 夹具和临时 profile，不增工具链。

#### Current Behavior

现有测试锁定旧 Todo 结构并覆盖其同槽组件，还有可选组件与安装回归，但不能验证新外观或摘要面板的真实开关行为；无独立的 lint 或 typecheck 脚本。

#### Change

- [ ] 依第 5 节执行构建、针对性测试、全量回归、实际窗口对照和分发检查。对照开工时的 `git status`，仅接受账内有原因的实际文件变化和可重建产物。
- [ ] 逐项记录命令、版本、证据及通过/失败/跳过结果。范围外的失败只记录；未验证场景不得算通过，若工作仍阻塞则不得报成全部完成。

#### Reason

同时覆盖源码、生成包、实际视觉与宿主启停，避免只验证 CSS 就交付颜色或行为回归。

#### Risk

缺 ASAR/浏览器会有明确跳过；真机 DPI、应用缩放或主题不一致会误导截图对比。摘要文档的完成状态不能代替运行中面板验收。

#### Verification

第 5 节及 Execution Log 有每个实际结果；逐条核对文件账后，再按用户指定格式输出 Implementation Result。

## 4. Changed Files Tracking

仅列本工作树实际改动；未创建条件性的摘要文件。

| File | Action | Change |
| --- | --- | --- |
| `src/todo.js` | Add | 只读进度、同 ID 槽位、独立任务浮层、定位、焦点、图标与清理。 |
| `src/client.js` | Modify | 主客户端注入 Todo 呈现。 |
| `src/style.css` | Modify | 移除原 Todo 折叠卡样式，增加透明入口和两主题局部浮层样式；Goal/Queue 保持原样。 |
| `assets/icons.json` | Modify | 新增三个自绘 16px 状态图形。 |
| `scripts/build.mjs` | Modify | 把 Todo 源码编入主客户端。 |
| `scripts/test-client.mjs` | Modify | 进度、注册及真实 React 浮层交互回归。 |
| `scripts/test-theme.mjs` | Modify | 替换旧 Todo 断言，增加局部配色与动效验证。 |
| `scripts/test-icon-assets.mjs` | Modify | 增加图标网格、引用和安全性覆盖。 |
| `lib/client.js` | Modify | 由构建生成。 |
| `docs/plans/2026-12-09-codex-todo-dock-and-summary-switch-implementation-plan.md` | Add | 在执行工作树保留计划副本、批准调整和实施记录。 |

## 5. Verification Checklist

- [ ] **主流程 / 底色：** 深浅色单测与真机分别核对透明入口、浮层底色、边缘、环、步数、列表宽度、8px 间距、三态图形与文字。半透明时同时比对源 RGBA 和截图合成色。两主题使用相同任务、缩放和测量位置。
- [ ] **主流程 / 动效：** 对照打开、关闭、环首次填充、数据更新和旋转；快速进出和退场中重开无过期计时器、悬空浮层，减少动态效果时仍呈现正确进度。
- [ ] **数据与边界：** 空值、单项、重复文本、多个进行中、无进行中、全完成、连续快照、回合结束、下回合清空、切换会话、无会话首页。覆盖深浅、中英文、窄窗、长文本、长列表滚动和缩放。
- [ ] **关联流程：** 鼠标可跨缝进入并滚动；Tab/Shift+Tab、Escape、外点、窗口失焦的关闭和焦点行为正确。Goal、Queue 顺序和操作、输入及发送/停止、正文任务历史不变。禁用主插件恢复原生 Todo。
- [ ] **摘要开关（有实际挂载时）：** 「包含的组件」仅一个同级摘要开关；覆盖默认值、关闭已打开面板、重开、重连、重启、`restart-required` 和快速切换。本地安装、升级保留两个显式用户值、回滚和卸载在临时 profile 验证。无实际挂载记为阻塞，不宣称已实现。
- [ ] **Build：** `npm run build` 应退出 0，构建器内置 `vm.Script` 解析成功；有改动的独立 `.mjs` 可用 `node --check` 验证语法。
- [ ] **Test：** 先执行 `node --test scripts/test-client.mjs scripts/test-theme.mjs scripts/test-icon-assets.mjs scripts/test-install.mjs`，再执行 `npm test`。浏览器用例设置 `DSH_ASAR`，需要时设置 `DSC_PLAYWRIGHT_PATH`、`DSH_BROWSER_EXECUTABLE`。分别记录通过、失败、跳过；缺运行环境的跳过不算通过。
- [ ] **分发：** `npm pack --dry-run` 核对清单；摘要接通时确认标记和两份语言文件同时进入 npm 包与临时 profile 安装目标。用 `git diff --check`、`git status --short` 核对改动范围。
- [ ] **Lint：** 仓库无现有 `lint` 脚本，记为不适用，不添加工具链或把 diff 检查算作 lint 通过。
- [ ] **Typecheck：** 仓库无现有 `typecheck` 脚本，记为不适用，不把构建/语法检查算作类型检查通过。

## Plan Adjustment

### 调整 1 — Todo 先按桌面默认预设实现，真机交用户验收

- **原计划：** Step 1 实测两主题浮层的计算样式与交互，完成后才进入 Coding。
- **新发现及证据：** 未能在参照会话复现可见步数；用户明确回复「你直接改代码吧，我自己测试」。已从 Codex Windows 26.1120.6357.0 的任务专属浮层和默认 Electron 预设源码计算出实施用色，不将静态结果标作实测。
- **为什么调整：** 避免将缺少可采样会话作为 Coding 门槛；保留真机色值、几何和动效对照作为用户验收事项。自动化仍验证生成产物和行为。
- **新增修改范围：** 无；Todo 仍按 Step 2–3，独立摘要计划的改动不纳入本工作树。Step 4 仍须有真实面板。
- **审批状态：** 已确认。

如再发现原计划不准确、影响范围扩大或需要名单外文件，停止 Coding，先记录原计划、新发现、原因和新增范围，等确认后继续。

## Execution Log

目前只创建计划；未开始 Coding，也未运行产品构建或测试。获批后每完成一步追加 `### Step N Completed`，并记录 **Modified**（实际文件，无改动写“无”）、**Changes**、**Reason**、**Verification**（命令、证据及结果）。失败、跳过和阻塞据实记录，不标为完成。结束时输出 `Implementation Result`：Changed Files、Completed Steps、Verification Result、Remaining Risks、Final Summary。

### Step 1 — 取证中，尚未完成

- **基线：** 工作树 `worktrees/codex-todo-dock-and-summary-switch`，分支 `codex/codex-todo-dock-and-summary-switch`，从 `codex/codex-design-five-fixes@2893f1d` 新建。`npm ci` 退出 0；`npm test` 288 通过、0 失败、29 跳过。基线跳过不计入验收。
- **Modified：** 仅在本工作树保留本计划副本与取证记录；无产品代码、测试代码或构建产物变动。
- **已知：** 前台采到 Windows Codex `26.1120.6357.0` 浅色窗口（临时文件 `C:/Users/guojl/AppData/Local/Temp/codex-shot-2026-12-09_11-59-39.png`）。图里只有独立摘要面板，没有输入框上方的 Todo 步数，不能作为 Todo 取样。发布源码确认实际浮层为 `.Tooltip-FE0nMY`，底色来自 `--tooltip-background-color` 的主题级联；这些不是运行时实测色。
- **缺失：** 后续无法将参照窗口切到前台，也未取得真实任务浮层的深浅色截图、计算样式与交互证据；此版本源码中的 DevTools 入口限内部构建。等可操作的 Codex 测试会话或另行批准的取证方式，未锁定两主题颜色前不进入 Step 2。

### Step 1 Completed — 静态取证，真机对照由用户验收

- **Modified：** 本计划文档。
- **Changes：** 确定透明入口；面板暂用默认 Electron Codex 深色 `#2D2D2D`、浅色 `#1A1C1F`，均为不透明色。只在 Todo 局部使用，不调整 Goal、Queue 或通用浮层。
- **Reason：** 实现用色从组件实际消费的变量推导，避免沿用旧 dock 面板色。
- **Verification：** `Tooltip-FE0nMY` 读取 `--tooltip-background-color`。默认浅色取 `--app-color-text-foreground`（`#1A1C1F`），深色取 `--color-background-control-opaque`（默认主题生成 `rgb(45, 45, 45)`）。源自 `4ff0598cbb79.css` 与 `972521.6cec9fea8c.js`；未取得实机截图/计算样式对照。实际任务 Tooltip 未见专属浮层进出动画声明，不借用其他 Tooltip 的缩放动画。

### Step 2 Completed

- **Changed：** `src/todo.js`、`src/client.js`、`scripts/build.mjs`、`scripts/test-client.mjs`、构建生成的 `lib/client.js`。
- **Summary：** 公开同 ID 替换仅针对 Todo，不增加第二份投影，不隐藏已结束回合的保留任务；组件使用宿主语言快照。按会话 key 重建呈现状态。
- **Verification：** 两个新增用例先失败（缺少进度接口/注册），实现并构建后 2/2 通过。原生竞争注册、Goal/Queue 记录均保留，释放恢复原注册集合。

### Step 3 Completed — 自动化通过，真机外观待用户测试

- **Changed：** Todo 源码、专属样式、图标及客户端/主题/资产测试；生成 `lib/client.js`。
- **Summary：** 透明步数入口、12px 环、body portal、上方 8px 浮层、长文本换行、限高滚动及淡边、状态图形。支持跨缝、焦点打开、Tab/Shift+Tab、Escape 回焦不重开、外点、失焦、任务更新与会话切换；拆卸释放 observer 和事件。主插件/宿主投影行为不改。
- **Verification：** Todo 真实 React 浏览器红测先因缺少 `aria-expanded` 失败；实现后通过。新增失焦关闭红测复现缺口，补齐窗口 blur 监听后通过。最终 Todo 专项 5/5 通过，无跳过；检查了两主题计算色、dock 不增高、portal、8px 间距、窄窗长列表、减弱动效与会话清空。尚无 Codex 对照截图，不宣称 1:1 实机验收通过。
- **Notes：** 实际任务 Tooltip 源码未声明浮层缩放/退场动画；浮层直接拆卸。入口淡入 150ms，环延迟 150ms 首填 300ms、更新 120ms，图标旋转 2s；入口移除直接拆卸，不为退场保留过期任务。该差异交用户验证。

### Step 4 — 依赖阻塞，未实现摘要开关

- **Changed：** 无产品改动。
- **Summary：** 本工作树没有真实 Summary mount；不复制 sibling 未提交代码、不创建 no-op 开关。
- **Verification：** `rg -n 'mountCodexSessionSummary|codex-style-session-summary|/session-summary' src cordis.patch.yml package.json scripts/build.mjs scripts/install.mjs` 无匹配。待独立摘要功能接入后再执行 Step 4。

### Step 5 — Todo 验证记录

- **Build：** `npm run build` 退出 0，内置 `vm.Script` 解析成功。
- **Distribution：** `npm pack --dry-run` 退出 0，33 个发布文件，主 bundle 包含 Todo；没有改变版本、发布包或日常 profile。
- **Diff：** `git diff --check` 退出 0。换行规范化警告不是检查失败。
- **Lint / Typecheck：** 无现有脚本，均为不适用。
- **User QA：** 真机底色、视觉比例及相邻组件输入流程交用户验收；摘要设置及持久化测试因缺 mount 未执行。

- **Final Tests：** 设置 `DSH_ASAR=D:/Program Files/DeepSeekHarness/resources/app.asar`；最终专项 111 通过、0 失败、0 跳过；`npm test` 322 项、303 通过、0 失败、19 跳过。跳过项仍不算通过。日志 `/tmp/todo-focused-final.log` 和 `/tmp/todo-full-final.log`。
