# Implementation Plan

**主题：** Codex 会话摘要常驻及子智能体分组收纳
**状态：** 已批准。代码、文档及自动回归已完成；真实桌面同尺度对照未做。
**基线：** `codex/codex-design-five-fixes@9dc4945`；在独立工作树 `worktrees/codex-pinned-session-summary` 的同名分支执行。下文文件路径相对于该工作树的 Git 根目录。
**执行方式：** 收到确认后使用 Superpowers `executing-plans` 顺序执行，按 `test-driven-development` 做红绿验证，交付前运行 `verification-before-completion`。
**技术栈：** DSH `0.2.2-rc.5`、Cordis 会话槽位、React portal 与快照订阅、CSS、Node.js ≥20、`node:test`、现有 ASAR / Playwright / Chrome 夹具。

## 1. Goal

- **目标：** 复用「包含的组件 → 会话摘要」开关。开启时，每次进入主会话，摘要在「对话 / 轨迹」旁自动固定显示；已经开启的摘要不因外点或 Escape 关闭。子智能体分为「运行中」「已完成」，各自显示总数，超出的条目按需展开收起；状态未证实的条目保留但不冒充任一状态。
- **成功标准：** 开启、A → B → A、同 ID 绑定换代、重连、关闭及再开启时，最多一份面板，只读当前主会话；旧作用域立即失效。自动出现不抢焦点；摘要不占用原生右栏、不切换 View、不遮挡输入区或高优先级菜单。子智能体实时迁组、计数准确，折叠不加载额外历史或子会话。
- **视觉标准：** 延续 28px 入口、300px 目标面板宽、8px 视口留边；仅调整子智能体区，按原版紧凑行核对约 30px 行高、8px 圆角及间距、14px / 20px 标题、12px 次要文字。以同主题、同缩放、同窗口尺寸下的真实桌面对照验收；夹具截图不能代替像素验收。
- **不包含：** 不新增设置、逐会话保存字段、右栏资源、Host RPC、历史补载、状态轮询、包装依赖或图标包；不重做输出和来源，不改原生导览、草稿、文件打开契约。不开 Firefox 登录页取图，现有入口、chevron 和宿主 Agent 图标够用。不升版本、不发包、不安装到日常配置、不处理其他分支或计划。

## 2. Current Understanding

| 边界 | 当前实现及调用 / 数据流 | 本次影响 |
| --- | --- | --- |
| 设置与入口 | `cordis.patch.yml` 默认启用；宿主保存覆盖 → `src/body.js::watchCodexPresentation` 检查 inventory 的 `enabled && fiberPhase === 'active'` → 装卸 `mountCodexSessionSummary` → 注册 `conversation.session.header.utilities`、样式和词典。 | 沿用开关及注册链，不改 `src/body.js`、组件清单、安装器或导出。 |
| 会话与锚点 | `makeSessionSummaryEntry` 比对槽位 `sessionId` 与 `sidebarRight.mounted`；`SessionSummarySeat` 只 portal 自己的入口到同一 header 的 View 行，缺行时回退到 utilities。点击才 `beginSessionSummary`，锚点换位会关面板。 | 启用即展示当前主会话；分离绑定失效和锚点换位。检查 `src/chrome.js::viewRowPlan`、`src/header.css` 及原生会话槽位，但不修改。 |
| 绑定与只读数据 | 摘要通过 `sessions.binding(sessionId)` 借用现存绑定，从 `binding.session`、`uiConversation.binding(binding).target('chat')` 和 `sessions.list` 派生数据。现有守卫检查主会话、绑定对象和生命周期；已有 `connection/reset` 通知。DSH `retainInfo(id)` 可只读观察保留代变化，不持有保留引用。 | 固定展示时只观察当前槽位；保留代变化时重新借用。无绑定展示加载态，不调用 `retain` / `using`。rc.5 的 Chat 首次订阅可能激活投影直到宿主会话代结束，不承诺插件卸载同时消除宿主已激活投影。 |
| 子智能体 | `selectSummarySubagents` 从父会话 `subagentCatalog` 去重取直接子项，读取 `useSessionStatus` / `byId.running`、`subagentTiming.lastTurnCompleted`。当前已区分三种状态，但 `SessionSummaryContent` 平铺所有行。点击时重新确认父目录和 `subagentAddress`，再调用 `uiWorkspace.openSession`。 | 不改变状态判定及可导航边界；仅改变显示分组、排序与收纳。 |
| 动作与浮层 | `src/client.js::Popover` 提供 body portal、`bottom-end`、视口翻转限高、自动聚焦、外点关闭和 Escape。摘要的输出/来源加号将焦点交给当前可写编辑器并关浮层；子智能体导航成功也会关浮层。 | 摘要单独启用非模态常驻模式；动作不再手动关闭，在真实会话切换时由生命周期清理。保持 `present.open` 的原坐标、草稿 `keep` 及来源详情返回。 |
| 构建与测试 | `scripts/build.mjs` 拼接摘要 JS、CSS 和词典 `ui` 到 `lib/client.js`；`lib/session-summary.js` 是独立 Host 标记。现有测试在 `scripts/test-client.mjs`、`scripts/test-header-tabs.mjs`、`scripts/test-install.mjs`。 | 只改摘要所需夹具及断言，用构建刷新客户端产物；独立入口、归档文件清单及安装逻辑不变。 |

**设计证据。** 已检查 [design.md](https://codex-design.beacon.host/design.md)、[样式](https://codex-design.beacon.host/codex-design.css)、[tokens](https://codex-design.beacon.host/tokens.json)、[组件库](https://codex-design.beacon.host/components/)、[原样式渲染](https://codex-design.beacon.host/real/)、[审计](https://codex-design.beacon.host/audit/)、图标及标记清单。公开站参考 macOS `26.901`，未提供本需求完整状态。Windows Codex `26.1120.6357.0` 的 `49871.6aa769a2b4.js` / `853f06df1cee.css` 证实摘要浮层与紧凑行；`728869.3fb9466725.js` 有运行/完成计数收纳；`268819.e1e0e46d0e.js` 的独立子智能体面板证实 `Active · N` / `Done · N` 和 4 / 10 条预览，**4 / 10 不是原版摘要浮层自己的限制**。本计划将两组预览用于现有摘要，不引入原版独立右栏。颜色、边框和字号使用已有 DSH/Codex token，不加载参考站 CSS。

**已核对基线：** 调查阶段摘要定向测试 9 项通过、0 跳过（含两项 ASAR / Chrome 浏览器夹具）。真实桌面未对本次改动验收；该基线也不代替获批后的测试结果。

## 3. Implementation Steps

**开工门槛（批准后）：** 核对分支、HEAD 和第 4 节文件，保留现有未跟踪计划。下列代码块是执行规格，审批前不落到实现文件。完成后按工作树差异回填第 4 节，执行结果集中记录在第 7 节。若现行基线或宿主契约不符、需要新文件或改变行为边界，停下填写第 6 节，等待确认后继续。不同文件同属一步时只进行该步所需改动。

### Step 1 — 由现有开关展示常驻面板并接管当前绑定

#### Target

`src/session-summary.js::beginSessionSummary`、同文件新增局部函数 `watchSessionSummaryScope`、`SessionSummarySeat`、`SessionSummaryContent`；`src/client.js::Popover`；`src/session-summary.css` 摘要入口激活态；`scripts/test-client.mjs::summaryActionFixture`、`summaryBrowser` 及两项现有摘要浏览器回归；构建输出 `lib/client.js`。

#### Current Behavior

点击创建作用域；锚点换位、外点、Escape、部分动作会关闭面板。首次定位后默认抢焦点；作用域中止后要再次点击才可恢复。

#### Change

- [ ] **红测：** 在 `summaryBrowser` 改用可更新的 A/B 绑定、独立 Chat 快照、`retainInfo` 和 reset 通知；提供延迟绑定、同 ID 换代、无主会话和卸载重启手柄。把原「点击才出现 / 外点和 Escape 后 detach」断言换为常驻约定；保留原生 tab、坐标、草稿和导航断言。扩充 `summaryActionFixture`，在晚到文件响应、换代、reset 时断言旧 signal 已中止、旧结果不返回。浏览器先验证最小红例：

  ```js
  const { page, toggle, panel } = await summaryBrowser(t);
  await panel.waitFor({ state: 'visible' }); // 不点击；旧实现应在这里失败
  const outside = page.getByRole('button', { name: '外部按钮' });
  await outside.click();
  assert.equal(await panel.isVisible(), true);
  assert.equal(await outside.evaluate(node => node === document.activeElement), true);
  await toggle.press('Enter');
  assert.equal(await panel.evaluate(node => node === document.activeElement), true);
  await page.keyboard.press('Escape');
  assert.equal(await panel.isVisible(), true);
  assert.equal(await toggle.evaluate(node => node === document.activeElement), true);
  ```

- [ ] **作用域：** `beginSessionSummary(ctx, sessionId, lifetime, binding)` 创建一代守卫，通知集中到摘要私有的 `watchSessionSummaryScope(ctx, sessionId, lifetime, publish)`。每个已挂载的主会话槽位只订阅一次 `mounted`、`sessions.list`、可用的 `sessions.retainInfo(sessionId)` 及 `connection/reset`。沿用 `openSummaryOutput`、`openSummarySubagent`、`prepareSummaryDraft` 对 scope 的消费合同：

  ```js
  function beginSessionSummary(ctx, sessionId, lifetime, binding) {
    const controller = new AbortController();
    const { signal } = controller;
    const isCurrent = () => !signal.aborted && !lifetime.aborted &&
      ctx.sidebarRight.mounted.getSnapshot() === sessionId && ctx.sessions.binding(sessionId) === binding;
    return { sessionId, binding, signal, isCurrent, close: () => controller.abort() };
  }

  function watchSessionSummaryScope(ctx, sessionId, lifetime, publish) {
    if (lifetime.aborted) return () => {};
    const mounted = ctx.sidebarRight.mounted;
    let live = true, scope = null;
    const reconcile = (reset = false) => {
      if (!live || lifetime.aborted) return;
      const binding = mounted.getSnapshot() === sessionId ? ctx.sessions.binding(sessionId) : undefined;
      if (!reset && scope?.binding === binding) return;
      scope?.close();
      scope = binding ? beginSessionSummary(ctx, sessionId, lifetime, binding) : null;
      publish(scope);
    };
    const change = () => reconcile();
    const reset = () => reconcile(true);
    const off = [
      mounted.subscribe(change), ctx.sessions.list.subscribe(change),
      ctx.sessions.retainInfo?.(sessionId)?.subscribe(change),
      ctx.on('connection/reset', reset)
    ];
    const stop = () => {
      if (!live) return;
      live = false;
      scope?.close();
      scope = null;
      lifetime.removeEventListener('abort', abort);
      for (const unsubscribe of off) unsubscribe?.();
    };
    const abort = () => { stop(); publish(null); };
    lifetime.addEventListener('abort', abort, { once: true });
    reconcile();
    return stop;
  }
  ```

  在 `SessionSummarySeat` 的 layout effect 挂载观察器；每次非空发布分配单调递增的本地 key，让 `SessionSummaryContent` 的详情、投影刷新和行级请求状态只属于这一代。无绑定时显示加载文案且不渲染动作；同一个稳定绑定上普通列表更新不重建作用域。reset 即使仍为同一对象也先中止旧作用域，再借用当前对象；没有新对象则等宿主通知。父会话投影沿用 `refreshProjections(sessionId)` 每代按需调用、由宿主去重；该接口不接收 signal，旧投影应答只做失效校验、不回写旧面板。
- [ ] **常驻与焦点：** 锚点就绪即渲染 `Popover`，保持 session slot、28px 图标、View 行和 utilities fallback。不再让锚点变更执行会话清理。摘要传入 `pinned: true`、`autoFocus: false`、`panelRef`、现有 `id` / `keyboardMode: 'dialog'` / `fitAnchorViewport`。入口点击只聚焦已定位面板，使用 `aria-controls` 指向该面板、`aria-haspopup="dialog"`，不再用 `aria-pressed` / `aria-expanded` 把焦点入口标成开关；用摘要专属 data 标记复用当前激活样式，不改变触发器大小。仅 `pinned` 路径不安装外点和全局关闭监听；在面板节点安装局部 Escape 处理，只有事件来自面板内部且未处理时才阻止默认并回焦入口，不关闭、不消耗别处的 Escape。仍是 `role="dialog"`、`tabIndex=-1`、无 `aria-modal`、无焦点陷阱。两个加号继续交还焦点，子智能体继续原生导航，去掉这三个动作的显式 `close()`；文件打开和来源详情行为不变。
- [ ] **绿测：** 构建后运行摘要定向测试。实测 A/B 各只显示自身交付、后台会话无 Chat 订阅、禁用清空订阅、普通快照不增加父投影请求、同 ID 与 reset 的旧响应不改变新面板。窗口几何和层级边界由 Step 2 验证。

#### Reason

可见性应由现有组件开关决定，不再由 transient 的点击状态决定；借用和操作仍必须绑定到当前宿主代。

#### Risk

自动展示可能把原本只在点击后发生的 Chat 投影激活提早；只观察当前主会话，不保活其他会话。若关开、换代或已有第三方菜单导致双面板、焦点抢占或重复请求，以测试阻止合入，不能靠重新打开的定时器掩盖。

#### Verification

按第 5 节配置 ASAR / Chrome。红测必须因「未自动打开」或「响应未失效」失败；实现后执行 `npm run build` 和 `node --test --test-name-pattern='summary' scripts/test-client.mjs scripts/test-header-tabs.mjs`，0 失败、摘要浏览器用例 0 跳过。

### Step 2 — 常驻浮层避免输入区、锚点换位与菜单遮挡

#### Target

`src/client.js::Popover` 的 `fitAnchorViewport && placement === 'bottom-end'` 路径；`src/session-summary.js::summaryEditableComposer`、`useSummaryComposer`、`SessionSummarySeat`；`src/session-summary.css`；`scripts/test-client.mjs::summaryBrowser`；构建输出 `lib/client.js`。

#### Current Behavior

定位观察面板、入口和 header；可用矩形只取窗口边界，不避让 composer。共用 `.dsc-menu` 层级高于一些原生菜单。换到新 DOM 锚点时，旧的 ResizeObserver 未必跟到新节点。

#### Change

- [ ] **红测：** 在浏览器夹具将同会话 `[data-composer-seat]` 固定到短窗口底部并改变高度；保证其与面板横向相交。对照 DOM 边界确认面板底不盖到 composer，输入处能收到真实点击。保留面板元素引用后移除 View 行，再恢复 View 行；断言同一面板、仍只有一个入口、无额外父刷新。打开可交互的宿主 More / 模型菜单夹具，让菜单与摘要重叠，断言其条目可点击、Escape 只关闭菜单。

  ```js
  const box = await panel.boundingBox();
  const composer = await page.locator('[data-composer-seat]').boundingBox();
  assert.ok(box && composer && box.y + box.height <= composer.y - 7);
  ```

- [ ] **定位：** 复用现有 header 槽位标记 `[data-slot="conversation.header"]`、同 ID `[data-conversation-content]`、`[data-conversation-scroll]`、直属 `[data-composer-seat]` 的查找链。把 seat 查找提到摘要局部函数 `summaryComposerSeat(marker, sessionId)`；既用于编辑器检查，也给浮层提供几何，别匹配嵌入会话。复用 `useSummaryComposer` 的 MutationObserver，在 seat 节点变动时更新引用，尺寸变化交给 ResizeObserver。仅常驻路径接收 `anchorRevision`（摘要当前 portal target）和 `avoidElement`（当前 composer seat 或 null），依赖变化后在 layout effect 重观察锚点、header、seat；不改 host DOM。
- [ ] **限高：** 保留 300px 目标宽、8px 视口 inset 和 8px 锚间距。在横向区间相交且 seat 可见时，从现有上下候选区间排除 composer 所在的垂直范围并留 8px；用现有「放不下且上方更宽裕则翻转」的规则选面，只把结果用于常驻摘要。示意：

  ```js
  const seat = pinned && avoidElement?.isConnected && avoidElement.getClientRects().length
    ? avoidElement.getBoundingClientRect() : null;
  const overlapsX = seat && seat.left < left + w && seat.right > left;
  const belowEnd = overlapsX && seat.top - gap < bottom && seat.bottom + gap > belowStart
    ? Math.min(bottom, seat.top - gap) : bottom;
  const aboveStart = overlapsX && seat.top - gap < aboveEnd && seat.bottom + gap > inset
    ? Math.max(inset, seat.bottom + gap) : inset;
  const below = Math.max(0, belowEnd - belowStart);
  const above = Math.max(0, aboveEnd - aboveStart);
  ```

  安全高度不足以容纳面板自身边框与内边距、或锚点临时断开时，只隐藏几何呈现，不销毁作用域、不关开关；几何恢复后自动重定位。保留面板内部滚动和减少动画，不因内容更新滚动宿主。摘要层级用已有 `--cx-z-floating`，实测原生 More、临时菜单和对话框在前；不要改共用菜单 z-index。
- [ ] **绿测：** 复跑当前摘要浏览器用例与原生菜单夹具，确认面板宽高、相对位置、内部滚动、键盘及点透行为符合断言。验证窄窗、短窗、composer 动态变高及临时没有 View 行；页面无 ResizeObserver 循环或异常。

#### Reason

临时弹窗可以通过点击外部消除遮挡，常驻面板不能。优先用既有定位和宿主地标约束，而不是给聊天布局增加新的宽度所有者或右栏宿主。

#### Risk

在极小窗口取不到安全矩形是几何限制，不是会话状态改变。若同尺寸参考下仍需要修改宿主布局、Tab 分配或公共层级，暂停并写 Plan Adjustment，不扩大本步。

#### Verification

构建后运行第 5 节的 ASAR / Chrome 定向命令；既有摘要、视图、模型选择器、More、Todo 和共用 Popover 的相关用例均应通过，不跳过摘要用例。

### Step 3 — 按真实状态分组并按需展示超量条目

#### Target

`src/session-summary.js::SessionSummaryContent`、同文件的局部分组和渲染逻辑；`src/session-summary.css` 子智能体区；`locale/session-summary/zh.json`、`locale/session-summary/en.json` 的 `ui` 文案；`scripts/test-client.mjs`；构建输出 `lib/client.js`。

#### Current Behavior

`selectSummarySubagents` 输出去重后的行，运行/完成/未知在单一列表逐行展示。状态文字存在，但列表不排序、不分区、没有收纳控制。

#### Change

- [ ] **红测：** 夹具输入 5 个运行、11 个完成、2 个未知及更新顺序打乱的时间戳。保存完整父目录，真实变动通过 `list.set()` 和 status store 发布。断言组名和计数、默认仅 4 / 10 行、展开后 5 / 11 行、按组收起；未知不计入前两组，展开后外部项不可点击。补 0、恰好 4 / 10、同值及缺时间、继续运行、仅未知和半载目录用例。

  ```js
  const running = panel.locator('[data-dsc-summary-agent-group="running"]');
  const agentRows = running.locator('[data-dsc-summary-agent-id]');
  assert.equal(await agentRows.count(), 4);
  const disclosure = running.getByRole('button', { name: '再显示 1 项' });
  assert.equal(await disclosure.getAttribute('aria-expanded'), 'false');
  await disclosure.press('Enter');
  assert.equal(await agentRows.count(), 5);
  assert.equal(await running.getByRole('button', { name: '收起' }).getAttribute('aria-expanded'), 'true');
  ```

- [ ] **派生与排序：** 沿用现有 `selectSummarySubagents` 以及覆盖范围判断。把行按 `row.status` 放入 `running`、`completed`、`unknownStatus`；组内按现有 `sessions.byId[id].updatedAt` 降序模拟原版最近活动顺序，有效时间在前，时间相同或同为未知时用目录原顺序。只用宿主已发布的证据，不把 `running === false`、外部或异常退出归成完成，不为排序刷新子项。纯派生示意：

  ```js
  const groups = { running: [], completed: [], unknownStatus: [] };
  subagents.forEach((row, index) => {
    const value = sessions.byId?.[row.id]?.updatedAt;
    const updatedAt = Number.isFinite(value) && value > 0 ? value : 0;
    groups[row.status].push({ row, index, updatedAt });
  });
  for (const group of Object.values(groups)) {
    group.sort((a, b) => b.updatedAt - a.updatedAt || a.index - b.index);
  }
  ```

- [ ] **渲染与收纳：** 在既有「子智能体」区依序显示有内容的「运行中 · {count}」「已完成 · {count}」，沿用已有行状态键；新增 `runningGroup`、`completedGroup`、`unknownGroup`、`showMoreAgents`、`showFewerAgents`。英文为 `Running · {count}`、`Completed · {count}`、`Status unknown · {count}`、`Show {count} more`、`Show less`；中文为 `运行中 · {count}`、`已完成 · {count}`、`状态未知 · {count}`、`再显示 {count} 项`、`收起`。在摘要内从 `t(key)` 取格式后填充 `{count}`，不改宿主翻译器。两个组各持有当前会话代的本地展开布尔值，默认 `rows.slice(0, 4)` / `rows.slice(0, 10)`，超过上限才显示「再显示 N 项 / 收起」按钮。独立的「状态未知 · {count}」中性计数行默认收纳，用同样的 disclosure 语义，不纳入已完成；保持原有加载、部分、不可用和整体为空提示，计数使用完整已加载组而非可见行数。用真实 button、稳定 ID / `aria-controls` / `aria-expanded` 和既有 chevron，隐藏行不渲染，不新增分页。
- [ ] **迁组与焦点：** 行键保持 `row.id`，已有的 `summaryChildAddress` 与点击时复核逻辑不变；外部行继续只读。快照更新不重置组展开态、焦点未在受影响行时不动焦点。若聚焦行因迁组或重新排序被移除，同 ID 仍可见时恢复到该行；否则回原组 disclosure，再回组标题或子智能体区标题。用当前 DOM 焦点和被移除节点的引用判断，不能从已经离开面板的用户手里抢回焦点。换会话代时各组恢复默认。只对 Agent 行应用约 30px 高、8px 圆角及间距、14px / 20px 主字和 12px 辅字；继续使用现有 `--cx-*`、截断和 focus-visible，不改输出/来源行。
- [ ] **绿测：** 更新两个摘要浏览器既有检查使其允许子分组标题；维持来源、文件及草稿断言。核对边界、状态迁移、计数和键盘，确认展开不增加父刷新次数、没有子会话保留或历史请求。

#### Reason

原版的状态计数与预览分别回答「哪些正在运行」和「还有多少可看」。对现有目录做纯派生即可达到密度目标；增加另一份状态缓存会引入过期状态和维护成本。

#### Risk

宿主目录、状态及时间可能分批到达。用已确认字段、稳定排序及真实未知项保护语义；不能用颜色作为唯一状态线索。运行与完成的不同预览上限是引入原版子智能体列表行为，不代表对原版所有摘要形态的逐项照搬。

#### Verification

构建并运行摘要定向测试。运行/完成/未知的计数、阈值、调整后焦点和导航须通过；主题、长标题、窄宽和减少动画不截断控件、不把隐藏行留在 Tab 顺序。

### Step 4 — 更新用户说明、构建及回归验收

#### Target

`README.md` 的会话摘要描述；`locale/session-summary/zh.json`、`locale/session-summary/en.json` 的 `meta.description`；`lib/client.js`；本文第 4、5、7 节。

#### Current Behavior

README 写「在……旁打开独立浮层」，组件文案只说在会话头部展示。构建将 `ui` 词典嵌入客户端，原生组件说明直接来自 locale 文件。

#### Change

- [ ] 将 README 和设置说明更新为「开启后在当前主会话自动固定展示，关闭设置移除」。README 简述运行中/已完成分组及超额按需展开；保留不切换 View、不占右栏、仅用已加载数据的说明。英文同步同一含义，维持默认开启和依赖 Codex UI 的描述。
- [ ] 运行现有构建，不手改产物。确认 Git 差异仅第 4 节列出的文件；构建重写但内容不变的其他 Host 产物不计为变更项。用打包 dry run 检查 README、客户端、独立 Host entry、开关与双语仍被收录；不产生实际发布包。
- [ ] 按第 5 节完成回归、记录命令结果和桌面对比证据或明确未覆盖项。交付按用户要求的 `# Implementation Result`、`Changed Files`、`Completed Steps`、`Verification Result`、`Remaining Risks`、`Final Summary` 汇报。

#### Reason

开关行为变化必须反馈到设置说明；生成产物和打包输入一致，避免源码含功能但安装包没有对应界面或词典。

#### Risk

普通构建不会验证真实桌面。一旦无法取得同尺度参考或真实会话，标记未覆盖，不把自动夹具当作像素比对，也不安装到用户日常 profile 验证。

#### Verification

README / 双语说明与 UI 一致，第 5 节命令成功，最终 `git diff --check` 不报错。无 lint / typecheck script 时记「无独立命令」；语法检查及 build 不被表述成类型检查。

## 4. Changed Files Tracking

以下是 `codex/codex-pinned-session-summary` 工作树的实际变更，来自 `git diff --name-status HEAD` 与 `git ls-files --others --exclude-standard`。没有暂存或提交。

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-09-codex-pinned-session-summary-implementation-plan.md` | Add | 记录已批准的方案、实际变更、验证结果和剩余验收项。 |
| `README.md` | Modify | 说明摘要自动常驻、关闭方式、子智能体折叠与仅显示已加载数据。 |
| `lib/client.js` | Modify | 通过现有构建重新生成客户端。 |
| `locale/session-summary/en.json` | Modify | 增加英文分组和展开文案，更新组件说明。 |
| `locale/session-summary/zh.json` | Modify | 增加中文分组和展开文案，更新组件说明。 |
| `scripts/test-client.mjs` | Modify | 扩展作用域、常驻交互、定位、层级、分组和焦点回归。 |
| `src/client.js` | Modify | 为摘要增加 `Popover` 常驻模式及定位约束，其他调用方不迁移。 |
| `src/session-summary.css` | Modify | 更新摘要入口状态、层级及紧凑的子智能体行。 |
| `src/session-summary.js` | Modify | 借用当前会话绑定，自动显示摘要，定位避让输入席并按状态分组。 |

## 5. Verification Checklist

- [x] **主流程（单测及浏览器夹具）：** A 自动展示 → B → 返回 A；仅观察当前会话。覆盖禁用、重新启用、作用域中止、slot / style / 订阅清理及迟到响应失效。
- [x] **数据与边界（单测及浏览器夹具）：** 无主会话、无 View 行、锚点临时不可见、只读输入、无绑定加载、同 ID 换代、reset。缺 provider 和投影失败由覆盖范围单测验证；交付仍用 `sessionId/seq/index`，来源仅为已加载内容。没有新增 retain、轮询、补载或发送动作。
- [ ] **子智能体：** 夹具已覆盖 0、低于阈值、恰好 4 / 10、超阈值 5 / 11、混合和仅未知、稳定排序、独立展开、实时迁组、换会话重置、焦点及只读外部项。未单独进行大量未知项压力测试。
- [ ] **关联流程：** 夹具验证了「对话 / 轨迹」、原生 More 重叠时的点击与 Escape、输入区、来源返回、草稿保留；模型菜单、Todo、项目确认框通过各自回归。未在真实桌面联测 View pin、右栏切换及原生确认框与摘要重叠。
- [ ] **视觉：** 夹具验证了浅/深色、窄窗和短窗、长标题省略、输入席动态高度、1.25× 设备像素比、减少动画和 no-drag CSS。未验收真实桌面原生缩放、拖拽命中及与 Codex 同尺度的像素对照。

以下命令只在审批后从仓库根目录执行。默认全测与 ASAR 定向验证分开记录；可选跳过如实列出。

```bash
npm run build
npm test
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
DSC_PLAYWRIGHT_PATH='C:/Users/guojl/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright' \
DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe' \
DSC_BROWSER_CHANNEL=chrome \
node --test --test-name-pattern='summary|chrome menus|model picker|Todo progress|intrinsic project Popover' scripts/test-client.mjs scripts/test-header-tabs.mjs
node --check src/session-summary.js
node --check src/client.js
node --check lib/client.js
npm pack --dry-run --ignore-scripts --json
git diff --check
git diff --cached --check
git status --short
```

- [x] **Test：** 默认 `npm test` 356 项，307 通过、0 失败、49 项可选跳过。ASAR / Chrome 定向回归 29 项全通过、0 跳过（在上方模式基础上加跑 `Todo portal|requires confirmation`）。
- [x] **Build / Pack：** `npm run build` 退出 0；`lib/client.js` 由源码生成。dry run 共 36 个文件，确认包含 `lib/client.js`、`lib/session-summary.js`、两份摘要 locale、`cordis.patch.yml` 和 README。
- [x] **语法及差异：** 两份源码、生成客户端和测试脚本的 `node --check` 通过；`git diff --check` 与 `git diff --cached --check` 通过。
- **Lint / Typecheck：** 无独立命令；构建和语法检查不等同于 lint 或静态类型检查。

## 6. Plan Adjustment

当前无调整。执行时如需超出已批准计划、发现原计划前提不成立或需要额外文件，先暂停，记录「原计划 / 新发现 / 为什么需要调整 / 新增修改范围」，等待确认后继续。

## 7. Execution Log

新工作树从 `9dc4945` 建立；开工前默认全测 307 通过、44 项可选跳过，ASAR / Chrome 摘要定向 9 项通过、无跳过。基线仅验证旧行为。

### Step 1 Completed

- **Modified:** `src/session-summary.js`、`src/client.js`、`src/session-summary.css`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes:** 既有开关启用即展示摘要；入口只聚焦非模态面板，外点、Escape 和交接动作不关闭。只借用当前主会话绑定，切换、换代、reset 或卸载会使旧作用域失效。
- **Reason:** 将常驻、数据代和焦点分别管理，不增加会话偏好或后台会话保留。
- **Verification:** 旧实现因没有自动展示和作用域观察函数失败；实现后构建及 ASAR / Chrome 摘要定向回归 10 项通过、无跳过。原始交付坐标、草稿 `keep` 及迟到结果失效通过。

### Step 2 Completed

- **Modified:** `src/client.js`、`src/session-summary.js`、`src/session-summary.css`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes:** View 行和 utilities 锚点互换时只重新定位。面板保留 300px 目标宽和 8px 留边，避开输入席；在短窗中翻转也不覆盖页头。没有安全空间时只隐去面板，原生 More 位于摘要上方。
- **Reason:** 常驻后不能靠临时关闭缓解遮挡；用现有布局地标和摘要专属层级解决，不改变宿主布局或公共菜单层级。
- **Verification:** 红测复现输入区及原生 More 被遮挡；实现后构建与 ASAR / Chrome 摘要、菜单、模型、Todo、共用浮层定向回归 25 项通过、无跳过。

### Step 3 Completed

- **Modified:** `src/session-summary.js`、`src/session-summary.css`、`locale/session-summary/zh.json`、`locale/session-summary/en.json`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes:** 依真实状态和最近更新时间分组，运行 / 完成默认预览 4 / 10 项，未知独立折叠。独立记忆本会话代的展开态；只有聚焦元素被移除才恢复焦点。
- **Reason:** 区分已证实状态，只渲染当前可见条目，不请求额外数据或更改子会话导航。
- **Verification:** 未分组的旧实现不能通过两项新增浏览器测试；实现后构建与摘要定向 14 项通过、无跳过。

### Step 4 Completed

- **Modified:** `README.md`、`locale/session-summary/zh.json`、`locale/session-summary/en.json`、`scripts/test-client.mjs`、本文。以现有构建确认最终 `lib/client.js`。
- **Changes:** 同步描述和开关行为；补充只读输入、临时隐藏锚点、长标题、投影失败及 1.25× 设备像素比的断言。按实际工作树回填第 4 节。
- **Reason:** 使组件说明、交付物与行为一致，并区分自动回归证据和真实桌面验收。
- **Verification:** `npm run build` 通过；`npm test` 307 通过、49 项可选跳过、0 失败；ASAR / Chrome 定向 29 项全通过；语法、差异检查和打包 dry run 通过。真实桌面原生缩放、拖拽、右栏 / View pin 联测及与 Codex 同尺度像素对照未验收，详见第 5 节。

实现符合 Mini Plan 的常驻、分组、折叠和范围约束；DSH 的常驻规则和 4 / 10 预览是已批准的适配，不代表与原版摘要的所有行为完全相同。未改宿主视图或右栏、开关清单、安装器与版本，也未提交、合并、发布或安装到日常配置。
