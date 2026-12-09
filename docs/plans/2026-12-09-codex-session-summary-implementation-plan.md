# Implementation Plan

**主题：** Codex 风格会话摘要入口、浮层与独立开关
**状态：** 已获批准并完成 Steps 1–5 的代码实现及自动验证；真实桌面会话验收未完成。
**基线：** 仓库 `D:/code/ai/dsh-codex-style/dsh-codex-style`，分支 `codex/codex-design-five-fixes`，`2893f1d`。下文文件路径均相对于该 Git 根目录。
**执行方式：** 获批后使用 Superpowers `executing-plans` 顺序执行，每步按 `test-driven-development` 做红绿验证。修改范围以第 4 节为准。
**技术栈：** DSH `0.2.2-rc.5`、Cordis 客户端槽位与可观察快照、React `createElement` / portal、CSS、Node.js ≥20、`node:test`、现有 Playwright 浏览器夹具。

## 1. Goal

- **目标：** 在当前主会话的「对话 / 轨迹」胶囊右侧增加独立的「摘要」图标。打开后展示 Codex 式浮层，使用 DSH 实际发布的交付项、子智能体、已提交附件和网页工具结果。在「自定义 → 插件 → 本插件详情 → 包含的组件」增加同级开关，默认开启，由宿主保存用户选择。
- **视觉成功标准：** 浅色以用户的 `319×437` 裁图为主，交叉对照 Windows Codex `26.1120.6357.0` 的摘要专属样式。使用双圆点短横线图形、`28px` 按钮、`300px` 目标面板宽及约 `30px` 紧凑行；还原「输出内容 → 子智能体 → 来源」的层次，无额外可见面板标题。用相同缩放与主题比对按钮、锚点、表面、字重、间距、截断和 hover/开启态。窄窗、深色和无数据状态单独验收；不拿截图里的样本条数冒充真实数据。
- **功能成功标准：** 摘要不是 View，也不打开或占用 DSH 右栏。数据只来自当前主会话的当前绑定；关闭或卸载即移除浮层、入口、占宽和插件订阅。原生「对话 / 轨迹」、更多视图、固定顺序、右栏和输入框都能独立工作。交付文件只能经宿主原生鉴权契约打开；创建输出仅准备当前会话的空草稿，添加来源只将焦点交回输入框；两者不能自动发送或覆盖已有草稿。
- **不包含：** 不新增摘要生成、Host RPC、模型调用、原始事件解析、历史全量回填、右栏资源类型、独立设置页、第二套持久化或运行时依赖。不伪造原版的输出模板/连接应用、历史附件打开和来源详情侧栏。无可证实的能力就隐藏动作或说明不可用；「查看全部」只看浮层内已加载来源。

## 2. Current Understanding

| 模块 | 当前实现与状态所有者 | 本次影响 |
| --- | --- | --- |
| 会话标题与 View 行 | rc.5 `dsh-client-ui-conversation/src/client/skeleton/ConversationSession.tsx` 渲染 session-scoped `conversation.session.header.utilities`；View 区另有 `[data-conversation-tabs]` 和宿主 More。`src/chrome.js` 的 `createConversationHeaderPresenter` 只测量并标记，`viewRowPlan` 将宿主测量行宽与胶囊实际宽度分开，`src/header.css` 负责布局。 | utilities 拥有扩展；只 portal 插件自己的按钮至同一 header 的 View 行末端，不移动原生节点。没有胶囊时回退到 utilities。宿主保留 View、pin、More 和键盘行为。 |
| 主会话与右栏 | `sidebarRight.mounted` 是当前主列显示的会话 ID，全局面板在前时为 `undefined`。真正的右栏控制在 `conversation.session.header.corner`，由 `sidebar.right.toggle` 和宿主 layout 控制。嵌入的子会话也能渲染 Conversation。 | 用槽位的 `sessionId` 与 `sidebarRight.mounted` 比对以限定主会话，不从 DOM 文本或 `retainedBy` 猜 ID，不写右栏状态。 |
| 开关 | 主包 `mountCodexPresentation` 一直安装 header/body；`src/body.js::watchCodexPresentation` 监听 `plugin-manager/changed` 和 `connection/reset`，用 `pluginInventory.list()` 中 `moduleName + enabled + fiberPhase === 'active'` 管理可选子作用域；原生详情页按 `entryId` 写入 profile patch。`/body` 和 `/header` 兼容入口不控制实际呈现。 | 使用已有 watcher、组件元数据和启停机制；不增加监听轮询或保存键。 |
| 输出 | `dsh-client-ui-deliverables/src/client/turn-deliverables.ts` 将 `deliverables/presented` 投影到 `ChatSnapshot.timeline.turns.get(turn).data.get('deliverables')?.presented`，保留 `path/seq/index`。`produced`、`changes` 与正文提及不是明确交付。`present-open.ts` 用源文件坐标 POST，controller 私有。 | 只消费公开快照；在显式点击时调用已核对的宿主鉴权路由，不 deep-import controller，不按路径直接打开。 |
| 子智能体 | `sessions.list.projectionsBySession[id].values.subagentCatalog` 与 `byId`，原生 `SubagentHeaderLineage.tsx` / `dsh-client-ui-subagent/src/client/index.ts` 读取投影、按需刷新并用 `uiWorkspace.openSession(address)`。 | 请求当前父会话投影，不批量刷新/保活子会话。外部条目不构造本地跳转。 |
| 来源与历史 | Chat `nodes.values()` 提供已加载的 `user/steering` 内容与 `tool-call` 树；`MessageItem.tsx::contentParts`、`web-card-model.ts` 和 `raw-tool-call.ts` 证实字段。`binding.session` 发布 `openState/hasMore/historyLoadStatus`；`historyWasPartial` 是曾经不完整的粘性标记。 | 已提交附件和成功的根网页工具才进入来源；不读取 pending echo、草稿、正文 URL 或 assembly 专用 `eventSource`。区分加载、局部、空和不可用。 |
| 浮层与视觉 | `src/client.js::Popover` 已有 portal、`bottom-end`、外点关闭、Escape 回焦、resize/scroll 响应；菜单方向键逻辑对既有调用仍启用。`assets/tokens.css` 与 `data-dsc-color-scheme` 控制明暗。 | 仅为摘要按需启用非模态和锚点限高；复用渲染、生命周期和 token，不重做公共菜单。 |
| 分发 | `scripts/build.mjs` 拼接客户端产物及独立 Host 标记；`package.json` 的 `exports` 指定子入口，打包已包含 `lib` 与 `locale`；`scripts/install.mjs` 对本地安装另有显式复制清单。 | 主 UI 仍在 `lib/client.js`，独立入口只产生 `lib/session-summary.js`。两条分发路径均覆盖元数据和文案。 |

**读写流：** 原生开关 → profile patch → inventory 变更 → 可选 Cordis 子作用域 → utilities 入口 → 点击后按当前绑定订阅快照 → 纯派生的分区和覆盖状态。宿主持有当前会话、浏览历史、编辑器及右栏；插件只持有打开态、浮层子页及行级请求状态。介入写操作前再次检查「主会话 ID 相同、绑定对象仍相同、功能仍在运行」三项。

**参照及优先级：** 用户截图 → Windows Codex 安装包内 `49871.6aa769a2b4.js`（独立 toggle、浮层宽度、两种呈现）和 `728869.3fb9466725.js`（来源动作与局部版本差异） → [Codex 设计指南](https://codex-design.beacon.host/?utm_source=chatgpt.com#cards)、[CSS](https://codex-design.beacon.host/codex-design.css)、[图标清单](https://codex-design.beacon.host/icons-real.json)。不把设计站旧版 `summary` 图标、`Diff summary card` 或 Codex 的 docked 变体当成截图规格。已知差异：没有原版模板弹层或来源侧栏；已提交附件行没有经过验证的打开能力时只读。

## 3. Implementation Steps

**开工门槛（仅获批后）：** 核对 `git status --short --branch`、`git rev-parse --short HEAD`、第 4 节相关文件 diff，并保留已有未跟踪计划。确认 Node、安装包和浏览器夹具；若其他计划已改动同一文件，先复核本计划前提。每次实际写入后登记第 4 节，每步完成后追加 Execution Log。实际需要超出文件清单、变更宿主调用契约或改变交互边界时停下，记录 Plan Adjustment 后等待确认。不得因测试失败顺带修改不相关模块。下列代码块是实施和断言规格，不在审批前应用。

### Step 1 — 接入可选组件与卸载边界

#### Target

`cordis.patch.yml`、`package.json`、`locale/session-summary/{en,zh}.json`、`src/session-summary.mjs`、`src/body.js::watchCodexPresentation`、`src/session-summary.js::mountCodexSessionSummary`、`src/session-summary.css`、`scripts/build.mjs`、`scripts/test-client.mjs::presentationFixture`；构建刷新 `lib/client.js` 并生成 `lib/session-summary.js`。

#### Current Behavior

只有导航和图片批注使用可选呈现子作用域。原生设置页只显示 bundle 中实际挂载的组件行。老的 header/body 标记不决定 UI 是否加载。

#### Change

- [x] 先在现有 `presentationFixture` 增加 `/session-summary` 库存项和注入服务夹具。检查禁用、等待激活、激活、重复事件、卸载和陈旧应答；基线断言保持不变。首个红测只检查 marker/slot 安装，实际按钮在 Step 2 接通。

  ```js
  await f.setSummary({ enabled: true, fiberPhase: 'loading' });
  assert.equal(f.summarySlotCount(), 0);
  await f.setSummary({ enabled: true, fiberPhase: 'active' });
  await f.setSummary({ enabled: true, fiberPhase: 'active' });
  assert.equal(f.summarySlotCount(), 1);
  await f.setSummary({ enabled: false, fiberPhase: null });
  assert.equal(f.summarySlotCount(), 0);
  ```

- [x] 添加组件 ID `codex-style-session-summary` 和子路径 `/session-summary`（`disabled: false`）；导出 `./session-summary` 及 `./session-summary/locale/*.json`。Host 标记沿用现有 `src/navigation.mjs` 形态：

  ```js
  export const name = 'codex-style-session-summary';
  export function apply() {}
  ```

- [x] 两个 locale 使用 `meta.title` / `meta.description` 描述「会话摘要（可选）」和启停效果；文案另放同文件的 `ui` 字典，由构建内嵌并在可选作用域注册为独立 locale namespace。标题、三分区、添加动作、详情返回、数据状态和错误提示都用该字典，避免硬编码用户可见字符串。向 `effects` 添加一项，继续复用 revision 守卫、断线清理和 `ctx.plugin`，不在主包预装摘要样式或槽位。

  ```js
  {
    path: '/session-summary',
    name: 'codex-style-session-summary-presentation',
    apply: mountCodexSessionSummary,
    inject: ['slots', 'sessions', 'uiConversation', 'sidebarRight', 'uiWorkspace', 'conversation', 'locale']
  }
  ```

- [x] `mountCodexSessionSummary(ctx)` 以 Cordis effect 管理样式、locale 和 `conversation.session.header.utilities` 注册，固定槽位 ID `codex-style:session-summary`，复用 session standard props。构建器按导航/图片批注模式读源文件，加入 `SESSION_SUMMARY_CSS_TEXT`、`SESSION_SUMMARY_MESSAGES` 和客户端源码，另外复制 Host 标记。此步先接通构建，是因为现有红绿测试读取 bundle；安装复制清单和说明留到 Step 5。

#### Reason

让 DSH 自己生成同级开关及持久化，并使前端装卸与现有组件一致。只有库存行已激活才渲染，不把保存的偏好当作已生效。

#### Risk

复用 watcher 时可能误关 core header/body、重复注册，或让加载中的组件抢先显示。有限依赖未齐时不渲染有错误的半成品；不放宽其他可选组件的注入判定。

#### Verification

`npm run build` 后运行 `node --test --test-name-pattern="inventory|optional|summary" scripts/test-client.mjs`。先看到新断言因摘要槽位缺失而失败，实施后应通过且不会改变导航、图片批注和 legacy 行为。孤立测试需在后续 Step 4 再验「关掉正在打开的浮层」。

### Step 2 — 将入口放在胶囊右侧

#### Target

`src/session-summary.js::makeSessionSummaryEntry`、`src/chrome.js::viewRowPlan/createConversationHeaderPresenter`、`src/header.css`、`src/session-summary.css`、`scripts/test-header-tabs.mjs`。

#### Current Behavior

`[data-conversation-tabs]` 的父行承载宿主 View 和 More。`createConversationHeaderPresenter` 用宿主锚点写入布局变量；无空位可直接注册到 View 行。utilities 是同一 header 的独立 list，corner 是原生侧栏单席。

#### Change

- [x] 扩展 `scripts/test-header-tabs.mjs` 夹具：同一个头部依次挂上插件入口、卸载并替换 View 行；检查摘要位于 tablist 之外且不改变宿主测量行宽、选中滑块和旧属性还原。先写几何断言：

  ```js
  const input = { contentWidth: 800, actionsWidth: 400, narrow: false };
  const plain = viewRowPlan(input);
  const summary = viewRowPlan({ ...input, summaryWidth: 34 });
  assert.equal(summary.width, plain.width);
  assert.equal(summary.capsule, plain.capsule - 34);
  assert.equal(viewRowPlan({ contentWidth: 600, actionsWidth: 400, narrow: true }).mode, 'stacked');
  ```

- [x] 组件使用 session standard props 的 `sessionId` 与 `useSource(ctx.sidebarRight.mounted)`。只有同 ID 且为经确认的主列 header 才显示。用 utilities 返回的本地 ref 查找最近 header，再查该 header 同一会话的 `[data-conversation-tabs]`；验证父行包含 tablist 且不是 utilities 或整个 header。复用呈现器的 `data-dsc-header-view-row` 标记，不用中文标签或散列类名。只 portal 插件按钮至该行，不复制或移动宿主 DOM；在行未就绪、移除或缺失时按钮留在原生 utilities。窄屏按当前布局换行，不人为隐藏 View。
- [x] 用 header 本地的布局观察，在行真实更换时更新 portal 目标；观察仅绑定当前 header 的子树和 View 行标记，并在释放时断开。挂载目标或会话切换时结束旧打开态；避免因 portal 自己的子节点变动反复 setState。`viewRowPlan` 增加 `summaryWidth = 0`，从 actions 右侧空间扣除实际占宽（按钮 28px + 当前 gap 6px），不改宿主测量行宽、`VIEW_MORE_RESERVE` 或滑块算法。堆叠态仅在入口真实挂在行内时限制胶囊宽度，移除即归还。

  ```js
  const summaryReserve = Number.isFinite(summaryWidth) ? Math.max(0, summaryWidth) : 0;
  const available = Math.max(0, contentWidth - used - VIEW_ROW_GAP - summaryReserve);
  ```

- [x] `src/header.css` 只改插件按钮作为 View 行直接子元素时的顺序（在原生 More 后）和局部宽度约束；`src/session-summary.css` 保证 `28×28`、`flex: none`、`-webkit-app-region: no-drag` 与焦点可见。无胶囊回退时不新造一条 View 行。不添加 `role=tab`、`aria-selected` 或 View 定义。

#### Reason

满足胶囊旁的视觉位置，同时使用可释放 slot 保留主头部与原生 tab/More/右栏所有权。只预留实际渲染的空间，关闭不留洞。

#### Risk

第三方 View、右栏开合和 Windows drag region 可能使行变窄；无 View 行或只剩 Chat 时旧锚点可能脱离 DOM。重新挂载不得产生两个按钮或把嵌入式子会话的按钮送到主 header。

#### Verification

`npm run build && node --test scripts/test-header-tabs.mjs`。红测先证实未扣除/未归还宽度，绿测保留所有旧断言，核对 tab 计数、选中滑块和原属性恢复。真机补验隐藏轨迹、全屏与第三方 View 固定/取消固定。

### Step 3 — 读取真实分区数据并接通受限动作

#### Target

`src/session-summary.js::collectSummaryChatFacts / selectSummarySubagents`、会话绑定的浮层内容和动作，`locale/session-summary/{en,zh}.json`，`scripts/test-client.mjs` 的快照与动作夹具。仅参考宿主契约，不修改 DSH 包。

#### Current Behavior

Chat、交付、子智能体和网页工具分别从宿主快照渲染；没有插件自有的会话摘要聚合接口。历史只有当前已加载窗口。原生文件选择器虽存在，但尚无已验证可由此槽位直接调用的公开入口。

#### Change

- [x] 先给 `loadClientExports` 增加纯函数 fixture 导出，使用 rc.5 的真实字段形状。以下断言确保未明确交付的文件不进入摘要，动作保留原坐标：

  ```js
  const presented = { path: 'report.md', seq: 21, index: 2 };
  const chat = {
    timeline: {
      turnOrder: [1],
      turns: new Map([[1, { data: new Map([['deliverables', {
        produced: [{ path: 'scratch.md' }], presented: [presented],
      }]]) }]]),
    },
    nodes: { values: () => [] },
  };
  const facts = collectSummaryChatFacts(chat);
  assert.deepEqual(JSON.parse(JSON.stringify(facts.outputs)), [presented]);
  assert.equal(facts.attachments.length, 0);
  assert.equal(facts.webSources.length, 0);
  ```

- [x] 面板打开时借用 `sessions.binding(sessionId)`，用 `useSource` 读取 `binding.session`、`ctx.uiConversation.binding(binding).target('chat')` 和 `sessions.list` 相关投影。不调用 `sessions.using`、`loadOlder` 或原始事件。用 `uiConversation.views.entries()` 检查 `target === 'chat'`，`uiConversation.events.entries()` 检查 `kind === 'deliverables'`，并订阅注册变化。rc.5 第一次订阅会激活 Chat 投影到该会话生命周期结束；它不会切换 View。无已注册 Chat 就不订阅 target，提示不可用。同 ID 换代、切换或 reset 取消插件订阅/请求并关闭旧面板；`uiConversation.binding` 抛出 unknown/inactive 时不得回落到旧绑定。
- [x] `collectSummaryChatFacts(chat) → { outputs, attachments, webSources, hasWebSearch, webTruncated }` 只派生以下记录：

  | 分区 | 字段、过滤及去重 |
  | --- | --- |
  | 输出内容 | 遍历 `timeline.turnOrder` 各轮的 `presented`；拒绝空 `path`、非法 `seq/index`。按完整路径精确去重，保留最新的 `(seq,index)`，从新到旧显示；行名可用 basename，完整路径作说明，不用 basename 当 ID。 |
  | 附件 | 从 `nodes.values()` 的 `user/steering` 节点读取 `data.content` 的 `{ type: 'file' / 'image', attachment }`，只接受有效 `attachmentId`。按 ID 去重、消息 `anchorSeq` 排序，同一消息保留附件顺序。显示原名或明确的「图片附件」，不从正文解析路径或制造下载 URL。 |
  | 网页 | 只接收 `tool-call` 的 `data.root` 中 `kind === 'tool-result'`、`parentCallId === undefined`、`isError === false` 且 `call` 不为空的根结果。将 `call.argsRaw` 解析为 JSON 对象。`web_search` 需非空查询数组、合法 `meta.sources` 和布尔 `truncated`，可选字段对照宿主 web card；`web_fetch` 需有效的 URL 参数、`meta.url`、整数 2xx 状态和布尔 `truncated`。排除非法 URL、非 `http/https`、带 userinfo；规范化 URL 去重。截断时不声称结果完整，完成的有效 search 才显示「网页搜索」汇总，不从文本推测引用。 |

- [x] `selectSummarySubagents(sessionId, sessionsSnapshot)` 从当前父 `subagentCatalog` 取直接子项；按 `id` 去重，名称取可得的 `byId.displayTitle`、`label/name`，最后用真实 ID。只用投影支持的运行/完成状态，不能把「没运行」写成「完成」。打开按需调用一次 `sessions.refreshProjections(sessionId)`，不保活或轮询子会话。非外部且可导航的条目点击时重读父投影，再调 `uiWorkspace.openSession({ parentSessionId: sessionId, childSessionId: id, mode })`；外部项或无法确认地址时只读，不展开右栏。
- [x] 绑定 `cold/loading` 或正在等待首批投影时显示加载；provider 缺失、无权限或首次加载失败为不可用，不伪装成空。`hasMore`、历史在翻页/待消费或网页结果截断时保留事实并标明范围。`historyWasPartial` 只是曾经不完整，不能独自当作当前仍有分页；已打开且相关来源可用但没有记录才显示「暂无」。退出时释放插件自己的订阅。
- [x] 交付行仅在用户点击且重新确认行仍存在于当前 binding 的 `presented` 投影后，POST 文档相对的鉴权路由。`422` 显示原生打开不可用；其他非 OK 显示失败、允许重试；pending 禁止连点。卸载 abort 并忽略迟到结果。不传文件路径、应用或 reveal 参数，不请求额外 bridge。

  ```js
  const query = new URLSearchParams({ sessionId, seq: String(row.seq), index: String(row.index) });
  const response = await fetch('api/present.open?' + query, { method: 'POST', signal });
  ```

- [x] 「创建输出内容」复用 `src/skills.js::startFreshDraft` 已在用的 `requestDraftInitialization`，但对当前 binding 传 `{ prompt: t('outputDraftPrompt'), whenDraftExists: 'keep' }`。`applied/preserved` 交回当前输入框，`blocked` 说明不可写；不创建新会话、不覆盖原草稿、不提交。来源 `+` 明示「前往输入框添加附件」，可用时调用 `ctx.conversation.input.for(binding.ctx).focus()`；非可写/无可用输入时不显示可用动作。不模拟 `/file` 或文件控件点击，也不将焦点抢回摘要。执行动作前验证主会话与 binding 均仍匹配。
- [x] 「查看全部」切换浮层内的来源详情，并提供返回。网页用验证过的 `http/https` `<a target="_blank" rel="noopener noreferrer">`，不预取，不把返回的文字当 HTML；附件没有已验证的打开能力时只展示。详情和行级请求状态都不持久化。

#### Reason

每项都可追溯到宿主数据或已验证的动作，不拼会话日志、不虚构能力，也不让旧异步结果跨会话出现。

#### Risk

Chat node store 本身稳定但内容随发布变化；基于 Chat publication 重读，而非仅缓存 `chat.nodes`。窗口可能切断配对的 tool call 或 turn 起点，不得猜测补齐。若实测出现鉴权基址、公开动作或投影前提不成立，按 Plan Adjustment 停下，不能改走未经验证的接口。

#### Verification

`npm run build && node --test --test-name-pattern="summary" scripts/test-client.mjs`。覆盖路径去重保留新坐标、已提交附件与 echo、成功/失败/嵌套/截断网页结果、外部子智能体无跳转、空/部分/不可用、空草稿与保留既有草稿、A→B、同 ID 换代、reset 后旧结果不进入面板。网络夹具只放行三个原始坐标，无路径；原生动作仍需真机验收。

### Step 4 — 按原版呈现浮层并验证交互

#### Target

`src/client.js::Popover`、`src/session-summary.js`、`src/session-summary.css`、`assets/icons.json`、`scripts/test-icon-assets.mjs`、`scripts/test-client.mjs` 的真实宿主前端浏览器夹具。

#### Current Behavior

Popover 默认保留 12px 视口边距、9px 锚距，用面板高度夹紧；方向键为菜单行为。model picker 即使用 dialog role 也沿用这些默认值。没有摘要专属分区、状态图标或尺寸。

#### Change

- [x] 先加入 `summary popover keeps host tabs and independent keyboard focus` 测试。复用 `openModelPickerAsar` 读宿主 React、CSS 与启动方式，用明确交付、子会话、文件附件、网页搜索的快照夹具打开摘要。在普通宽度的视口上执行以下断言；另测其 DOM 不在 tablist 下：

  ```js
  const toggle = page.getByRole('button', { name: '会话摘要', exact: true });
  const panel = page.getByRole('dialog', { name: '会话摘要', exact: true });
  await toggle.focus();
  await page.keyboard.press('Enter');
  await panel.waitFor({ state: 'visible' });
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  assert.ok(Math.abs((await panel.boundingBox()).width - 300) <= 1);
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'detached' });
  assert.equal(await toggle.evaluate(node => node === document.activeElement), true);
  ```

- [x] Popover 新增显式选项 `keyboardMode = 'menu'`、`fitAnchorViewport = false` 和可选 `id`。摘要用 `role: 'dialog'`、`placement: 'bottom-end'`、`keyboardMode: 'dialog'`、`fitAnchorViewport: true`。打开后聚焦可程序聚焦的面板，不设 `aria-modal`，不捕获 Tab 或方向键；Escape 关闭并返回按钮，外点关闭不抢焦点，打开 `+` 时焦点交接由动作处理。opt-in 仅影响摘要，已有 model picker 仍执行原定位与菜单键。新位置优先在按钮下方右对齐，空间不足则取可用上方空间；安全边距 8px，面板内容过长只内滚。用现有 observer/监听生命周期，仅在摘要模式观察锚点尺寸；锚点失效即关闭并释放。
- [x] 触发器加本地化名称、`aria-haspopup="dialog"`、`aria-pressed` / `aria-expanded`，打开时用 `aria-controls` 指向 `useId` 生成的面板 ID。通过 `PrototypeIcon` 增加仓库自绘的 `siteSessionSummary`（12px 网格，双圆点短杠，填色 `currentColor`，无外部资源），沿用旧 plus 和返回图形。更新 asset 测试的键数、网格和引用扫描，不复制旧版 `summary` 或未获许可的 SVG。
- [x] 用摘要独立选择器复用 `--cx-popover-fill`、`--cx-border-l1`、`--cx-shadow-2xl`、`--cx-hover`、`--cx-active`、`--cx-text*`、`--cx-font-sans`。布局从 `300px`、`30px` 紧凑行、`8px` 行内 padding/gap、`14px/20px` 标签、`12px` 行尾元信息起步，细边/圆角/投影按截图校准。长文件名及子会话名省略，详情保留完整文本。来源概览最多显示 3 条附件/网页行，另有确实发生搜索时的「网页搜索」行；超出或有网页搜索详情才显示「查看全部」。减弱动效时关闭摘要自己的动画；不改共享 `.dsc-menu`、全局令牌或整条工具栏。

#### Reason

呈现原版截图的浮层而非通用 Card/停靠区，同时复用定位、关闭与清理机制，不改变现有菜单行为。

#### Risk

portal 后的焦点顺序、menu capture、通用样式优先级、Windows drag region 和窄窗锚点会互相影响。截图只能验视觉，不能替代真实窗口的可点击、焦点和卸载检查。

#### Verification

`npm run build && node --test scripts/test-icon-assets.mjs scripts/test-theme.mjs scripts/test-header-tabs.mjs`，并跑第 5 节 ASAR 浏览器命令。新用例应从缺少摘要交互变为通过；原 model picker 用例继续通过。覆盖 `Enter/Space`、`Tab/Shift+Tab`、Esc、外点关闭、打开时禁用、窄窗、长列表、明暗与减少动态效果。未完成真机比对时不能宣称像素一致。

### Step 5 — 接通本地安装并完成发布验证

#### Target

`scripts/install.mjs` 的预检与复制清单、`scripts/test-install.mjs` 安装/升级 fixture、`README.md`；复核 `package.json`、`scripts/build.mjs` 和构建产物。

#### Current Behavior

npm 发布已经包含 `lib`、`locale`，但本地安装按固定清单复制；profile 覆写在升级中保留。安装测试覆盖其他可选组件和 legacy overrides，尚无摘要。

#### Change

- [x] 先在升级/默认值用例中验证显式 `disabled: true/false` 两种覆盖均保留；同时校验默认项、子路径、locale exports、复制文件及 rollback。关键断言：

  ```js
  assert.equal(defaults.get('codex-style-session-summary').disabled, false);
  assert.equal(defaults.get('codex-style-session-summary').name, manifest.name + '/session-summary');
  assert.equal(manifest.exports['./session-summary'], './lib/session-summary.js');
  assert.equal(manifest.exports['./session-summary/locale/*.json'], './locale/session-summary/*.json');
  for (const file of ['lib/session-summary.js', 'locale/session-summary/en.json', 'locale/session-summary/zh.json']) {
    assert.deepEqual(await readFile(join(a.target, file)), await readFile(join(source, file)));
  }
  ```

- [x] 在 installer 写 profile 或复制目录前预检这三个文件，并加入复制清单。默认值仍从 bundle patch 取，不重写 profile 的组件覆盖项；回滚保留用户之后的修改。版本、Node/DSH 门槛和依赖锁保持原样。
- [x] README 说明开关位置及默认值、历史读取范围、与原版不同的三处动作（只准备空草稿、前往原生输入框、浮层内看已加载来源）。说明发布物和本地安装都需要相同子入口与双语文案。

#### Reason

让 npm 和本地安装具备同样的完整组件，升级时不覆盖用户选择。

#### Risk

发布和本地安装清单可能分叉。构建会重写生成文件，除两份计划内产物外，其余输出的内容应与基线相同；若需要额外产物或锁文件变更，按 Plan Adjustment 暂停。

#### Verification

先确认安装新断言因复制缺失而失败，再运行 `npm run build && node --test scripts/test-install.mjs`。最后执行全量、打包和真机 checklist。使用临时 profile，不触碰日用 profile 或实际发布包。

## 4. Changed Files Tracking

以下按工作树实际变更登记，22 个文件（15 Modify、7 Add），无 Delete。未修改版本号、依赖锁、宿主包或日常 profile。原计划白名单均已实际涉及，无额外源码文件。

| File | Action | Change |
| ---- | ------ | ------ |
| `assets/icons.json` | Modify | 本地双圆点短杠图标。 |
| `cordis.patch.yml` | Modify | 默认启用的同级开关。 |
| `docs/plans/2026-12-09-codex-session-summary-implementation-plan.md` | Add | 获批计划、实际变更与执行验证记录。 |
| `lib/client.js` | Modify | 由构建刷新客户端 bundle。 |
| `lib/session-summary.js` | Add | 由构建生成独立组件 Host 入口。 |
| `locale/session-summary/en.json` | Add | 英文组件元数据和面板文案。 |
| `locale/session-summary/zh.json` | Add | 中文组件元数据和面板文案。 |
| `package.json` | Modify | 子入口和 locale 子路径导出。 |
| `README.md` | Modify | 开关、数据与动作边界说明。 |
| `scripts/build.mjs` | Modify | 拼入源码、样式、字典并输出独立入口。 |
| `scripts/install.mjs` | Modify | 预检和复制新产物、文案。 |
| `scripts/test-client.mjs` | Modify | 启停、数据、动作及 ASAR 浏览器回归。 |
| `scripts/test-header-tabs.mjs` | Modify | 布局预留与归还、宿主视图回归。 |
| `scripts/test-icon-assets.mjs` | Modify | 本地图标规格和引用检查。 |
| `scripts/test-install.mjs` | Modify | 默认值、覆写保留、复制和回滚。 |
| `src/body.js` | Modify | 接入现有 inventory watcher。 |
| `src/chrome.js` | Modify | 同一头部的 View 行锚点与摘要占宽。 |
| `src/client.js` | Modify | 摘要专用的定位与非模态焦点选项。 |
| `src/header.css` | Modify | 在 View 行末布局摘要，保留宿主控件。 |
| `src/session-summary.css` | Add | 摘要触点、浮层、响应式和焦点样式。 |
| `src/session-summary.js` | Add | 槽位入口、主会话生命周期、读模型、浮层和动作。 |
| `src/session-summary.mjs` | Add | 启停组件的 Host 标记。 |

## 5. Verification Checklist

- [ ] **主流程：** DSH rc.5 临时 profile，在含真实文件交付、子会话、已提交附件与成功网页搜索的主会话打开摘要。按钮在「对话 / 轨迹」右侧，内容与实际数据一致；确认原生打开、子会话导航、来源详情与返回；关闭再开不重复。来源 `+` 只交回同一输入框，创建输出不覆盖已有文字或附件草稿，也不发消息。
- [ ] **开关：** 新装默认开；插件详情同级行关掉正在显示的摘要与占宽。若宿主报告需重启，核验并如实记录，不先呈现。反复启停无重复监听，重启/升级保留偏好，回滚保留后续用户编辑。配置变更、重连和迟到库存不能重新挂上旧浮层。
- [ ] **关联流程：** Chat/Trajectory 切换、只剩 Chat、More 活跃项溢出、第三方 View 固定及排序、嵌入子会话、原生右栏展开/收起/全屏与快捷键、model picker 和其他现有菜单。验证不改输入、窗口拖动和宿主控件所有权。
- [ ] **边界与视觉：** A→B 快速切换、同 ID 换代、无主会话、缺少 provider、部分历史、空数据、原生打开不可用、长文本、窄窗、Windows 高 DPI、明暗主题、键盘焦点、外点关闭与减少动态效果。用 Windows Codex/用户截图与 DSH 相同缩放对照，记录主题、窗口尺寸以及可验证及尚未还原的细节。
- [x] **Test：** `npm test`，记录通过、失败、跳过数。真实宿主前端资源浏览器 lane：

  ```bash
  DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' node --test scripts/test-client.mjs
  ```

  需要时提供 `DSC_PLAYWRIGHT_PATH` 或 `DSH_BROWSER_EXECUTABLE` 的实际安装路径。确认摘要浏览器用例未因资源缺失跳过；fixture 通过不能替代真实桌面。
- [x] **Build：** `npm run build` 返回 0，对照第 4 节检查实际 lib 变化。`npm pack --dry-run --ignore-scripts --json` 核查 `lib/client.js`、`lib/session-summary.js`、双语 JSON、`cordis.patch.yml` 和 README，临时 profile 的本地安装检查同一组文件。在最终 Test 前先构建，避免读取旧 bundle。
- [x] **Lint：** 基线无 `lint` npm script，不加工具。用 `git diff --check` 查补丁，新增未跟踪文本另查尾空格及 EOF；对变更 JS/MJS 运行 `node --check`，JSON/YAML 由现有构建与测试解析。
- [x] **Typecheck：** 基线为 JS bundle，无 `typecheck` npm script。用 `scripts/build.mjs` 的 `vm.Script`、Node 语法检查和 rc.5 形状的契约断言复核调用参数；分别记录结果，不把它们当成完整静态类型检查或宣称运行 `tsc`。
- [x] **范围复查：** `git status --short`、`git diff --name-only`、`git diff --cached --name-only` 对照第 4 节；保留开工前的其他未跟踪文件。每项实际改动可对应具体 Step 和验证记录。

## Plan Adjustment

暂无调整。执行涉及扩展范围、原前提不成立或需改白名单外文件时，停止写代码，追加记录：**原计划**、**新发现**、**为什么需要调整**、**新增修改范围**。标为待确认，获得批准后才继续。

## Execution Log

执行工作树：`D:/code/ai/dsh-codex-style/worktrees/codex-session-summary`，分支 `codex/codex-session-summary`，基线 `2893f1d`。未提交、合并、推送或发布；原分支及其他工作树保持不动。

### Step 1 Completed

**Changed:** `cordis.patch.yml`、`package.json`、`src/session-summary.mjs`、`src/body.js`、`src/session-summary.js`、`src/session-summary.css`、`locale/session-summary/en.json`、`locale/session-summary/zh.json`、`scripts/build.mjs`、`scripts/test-client.mjs`、`lib/client.js`、`lib/session-summary.js`。

**Summary:** 默认开启的独立同级组件，复用库存 watcher 和 Cordis 释放边界。样式、槽位、字典仅在实际激活时注册，不改变核心正文和头部开关语义。

**Verification:** 红测确认槽位计数 0 ≠ 1；实施并构建后，inventory/optional/summary 定向测试 3 项通过，覆盖迟到库存、重复激活与核心保留。补丁检查通过。

### Step 2 Completed

**Changed:** `src/chrome.js`、`src/header.css`、`src/session-summary.js`、`src/session-summary.css`、`scripts/test-header-tabs.mjs`、`lib/client.js`。

**Summary:** 只 portal 插件按钮，放在当前主会话的 View 行 More 之后，缺失 View 行则回退 utilities；只预留实际按钮占宽。

**Verification:** 先观察 352 ≠ 318、426px ≠ 392px 的几何红测，实施后全部 6 项 header 测试通过。保留宿主行宽、滑块、属性还原与替换清理。

### Step 3 Completed

**Changed:** `src/session-summary.js`、`locale/session-summary/en.json`、`locale/session-summary/zh.json`、`scripts/test-client.mjs`、`lib/client.js`。

**Summary:** 从 live binding 派生交付、直接子项和已加载来源；限定公开动作与原始文件坐标。区分加载、部分、不可用和可验证空；关闭/换代/reset 丢弃旧请求。

**Verification:** 先因函数未实现失败，构建后 5 项 summary 契约测试通过。覆盖完整路径去重、消息附件、合法根网页结果、运行/完成证据、原生请求与草稿 keep、绑定换代和 reset。一次跨 VM 对象原型比较失败通过同域字段比较修复，仅修正测试断言。

### Step 4 Completed

**Changed:** `src/client.js`、`src/session-summary.js`、`src/session-summary.css`、`assets/icons.json`、`scripts/test-icon-assets.mjs`、`scripts/test-client.mjs`、`lib/client.js`。

**Summary:** 增加 opt-in 非模态键盘与视口定位；摘要使用 300px、30px 行、8px 边距、自绘双圆点短杠、独立明暗和 reduced-motion 样式。既有菜单默认行为不变。

**Verification:** 红测缺少 aria-expanded 与图标；修复后 ASAR 定向 9 项及图标/主题/header 28 项通过。Enter/Space、Tab/Shift+Tab、Esc、外点、关闭时卸载、详情返回焦点、来源链接、长列表和窄窗通过。夹具 registry 改为宿主一致的稳定 entries 快照；外部按钮定位到浮层之外，避免测试目标本身被遮挡。

**视觉限制:** 宿主资源夹具明亮概览为 300px 宽，窄窗 290×310 下详情为 274px 宽并内部滚动。已查看截图，分区层次和文字无溢出；夹具未加载宿主 SVG sprite，原生 agent/globe use 图标在夹具截图中缺失，不能把截图当作完整桌面视觉验收。未启动原版 Codex 做同 DPI 对照，不宣称像素一致。

### Step 5 Completed

**Changed:** `scripts/install.mjs`、`scripts/test-install.mjs`、`README.md`；复核 `package.json`、`scripts/build.mjs`、`lib/client.js`、`lib/session-summary.js`。

**Summary:** 本地安装先预检独立入口与双语文件，再复制；保留 disabled true/false 用户覆写和回滚后续编辑。README 写明开关、已加载范围及三处原版动作差异。

**Verification:** 红测因安装目标缺 `lib/session-summary.js` 出现 ENOENT；补全复制后安装测试 56 项通过。最终构建后全量 `npm test` 为 327 项：296 通过、0 失败、31 可选 ASAR/浏览器 lane 跳过。另以已安装 rc.5 ASAR 和 Chrome 跑 `node --test scripts/test-client.mjs scripts/test-install.mjs`，92 项通过、0 失败、0 跳过（客户端 36、安装 56），摘要浏览器两项未跳过。

### Final Verification / Remaining Acceptance

- `npm run build`：返回 0；client 711753 bytes。生成变化仅 `lib/client.js` 与新增 `lib/session-summary.js`。
- `npm pack --dry-run --ignore-scripts --json`：36 个归档文件，包含 client、summary Host 入口、双语 JSON、patch 和 README；未实际生成发布 tarball。
- `git diff --check`、新文件尾空格/EOF、全部 13 个变更 JS/MJS 的 `node --check`：通过。无 lint/typecheck npm script，未运行也不宣称 tsc 或完整静态检查。
- 范围：15 个已有文件修改、7 个新增，全部原白名单；暂存区为空。`package-lock.json`、版本及其他产物不变。
- 代码复核：在 Windows 工作树读实际实现和 rc.5 原生契约，未发现需扩展范围的阻断项；子代理在隔离 Linux 无法访问 Windows 文件，独立代理审查不计为通过。
- 桌面探针：确认独立 DSH_HOME 与 Electron userData，官方 rc.5 在 1280×820、DPR 1 启动后进入 600×700 登录/API Key 引导。未输入或复制凭据，不修改日常 profile。最初探针错误使用空默认 bundle 导致 authenticatedUrl 启动错误；修正临时配置为原生 dsh-base/dsh-web-app 后正常到登录页。这是验收夹具问题，未改产品代码或宿主。
- **待验收：** 登录后真实交付/子会话/附件/网页数据、原生文件打开、真实开关热生效及重启/重连、第三方 View pin/More、右栏开合/全屏、Windows 窗口拖动与高 DPI、原版 Codex 同缩放像素比对。上述 checklist 保持未勾选；自动验证不替代真机验收。

与原 Mini Plan 的代码范围和功能边界一致，无 Plan Adjustment。代码与自动验证完成，不把缺少登录态的真机验收记为完成。
