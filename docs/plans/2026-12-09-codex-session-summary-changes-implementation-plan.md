# Implementation Plan

> **实施人员：** 当前实施限于已批准的步骤和本次显隐调整。执行时使用 Superpowers 的 `executing-plans` 和 `test-driven-development`，按顺序执行，每步先写失败用例，再做最小实现。下面的代码是执行指引，按步骤先验证失败，再最小实现。
>
> **基线：** `codex/codex-design-five-fixes` @ `c43fc45`；前版计划编制于 `45a6053`，本次源码对照于 `a6aba44`；摘要源码、样式和文案与审计基线一致，共享测试脚本已出现其他任务修改。宿主为已安装的 DSH `0.2.2-rc.5`。路径均相对内层插件 Git 仓库。

**Goal:** 让会话摘要显示当前可见主会话最近一轮有记录的文件变更，并能打开 DSH 原生审阅；子智能体对齐 Windows 原版的完成计数和名单溢出，Outputs 仍只展示显式交付。
**Architecture:** 从已发布 Chat 快照读取公告坐标，由当前摘要作用域按需读取宿主转回的轮次摘要；使用既有右栏资源类型打开原生 diff。子智能体由现有父目录和实时状态派生概览，不增加运行态来源；数据和动作不依赖正文、磁盘扫描或轮次尾卡 DOM。
**Tech Stack:** Node.js ≥20、现有 JavaScript/React、Cordis 作用域、DSH 原生 HTTP/右栏、`node:test`、现有 ASAR/Playwright 夹具。

## 1. Goal

- **文件变更：** 补上「原生轮次尾部能看见已编辑文件，摘要却只有『暂无交付文件』」缺的分区。摘要只展示当前可见主会话已发布历史中最近一轮有记录的工作区变更：宿主统计、有限预览、原生审阅入口。普通写入、显式交付和 Git 变更不是同一种事实。
- **子智能体：** 用图三的单条头像计数行替代图一的逐条完成列表；逐名列表用图二的六行预览与「再显示 N 个」，同一个摘要内展开。保留快照能证明的状态和原生子会话导航；聚合和展开只是呈现，不改变状态来源。
- **不包含：** 不把 `produced` 填进 Outputs，不自行计算整仓或跨轮 diff，不改宿主、权限、尾卡、共享右栏或独立产出文件区计划；不扫描磁盘、不补拉历史、不建 diff UI。保留摘要打开时的定位、两处「＋」、来源详情和现有设置位置；总开关改为默认值，右上角入口切换当前会话。不移植原版专属的终端、浏览器、计划等能力，也不为视觉对齐伪造这些分区。
- **成功标准：** 只改 Git 文件时，Changes 与原生同轮同统计，点击命中原始索引，Outputs 仍为空；交付与变更并存时各走各的动作。较新公告不可用不回退旧轮；裁剪后仍使用宿主总数。完成态无逐名重复或绿色完成徽记，头像上限不截断完成总数；第七条逐名项触发单一溢出按钮。切换会话、同对象 reset 或卸载不能泄露旧状态、焦点或动作，撤销权限不能留住旧变更。

### Global Constraints

- 批准前只改本文；不运行构建、产品测试或 Electron 验收。批准后先执行 `git status --short --branch`、`git log -1 --oneline`，复查实际源码和测试入口。编制时有并行版本/发布修改，特别是 `README.md` 和 `lib/client.js`；不得覆盖、清理或暂存他人的工作。若共享工作树不干净且相撞，先按 `using-git-worktrees` 核对获准的隔离位置和基线；不能安全继续则暂停。
- 白名单：`src/session-summary.js`、`src/session-summary.css`、`locale/session-summary/zh.json`、`locale/session-summary/en.json`、`scripts/test-client.mjs`、`README.md`、构建生成的 `lib/client.js`、`src/body.js::watchCodexPresentation` 中仅限摘要默认值与装配（Step 4）、本文。`scripts/build.mjs` 和 `scripts/test-header-tabs.mjs` 只运行/阅读；不修改清单、锁文件、共享样式、宿主模块及历史计划，不引入依赖，不额外重构。无单独授权不提交、合并、推送或发布。
- 若新事实推翻方案、影响扩大或必须改白名单外的文件，先停手，在 `Plan Adjustment` 记录原计划、新发现、原因和新增范围，等确认再继续。每个 Step 完成后简记实际验证；所有步骤完成后按真实差异更新第 4 节，不在每次写文件时更新表。

## 2. Current Understanding

| 模块 | 已核对的数据流 / 影响 |
| --- | --- |
| 插件入口和状态 | `src/body.js::watchCodexPresentation` 激活已有可选组件；`src/session-summary.js::mountCodexSessionSummary` 管理注册、样式、文案与生命周期。`SessionSummarySeat` 借用可见主会话的绑定；`watchSessionSummaryScope` 在切换、替换、卸载和 `connection/reset`（即使绑定对象不变）使旧作用域失效。不新增保活或离屏 Chat 监听。 |
| 宿主变更生产/消费 | `dsh-workspace-changes/src/index.ts` 在回合开始建立记录，观察工具结果，回合结束时结算，释放会话时清除。`dsh-client-ui-deliverables/src/client/turn-deliverables.ts` 把 `workspace/changes` 公告序号存为 `turn.data.get('deliverables').changes.seq`。原生 `Deliverables.tsx` 在 `configForms.developerTools.enabled` 为真时按 `sessionId + seq` 读取 `GET api/changes.summary`；公告不是文件列表。响应含 `turn / files / total / added / deleted`，可能返回 404；宿主上限可令 `total > files.length`。审计用真实宿主选择器/校验器和内存夹具得到「原生可有 7 行（+349 / −43），插件 Outputs 仍为 0」；这不是原始会话的 Electron 回放，也未证明 worktree 路径有问题。 |
| 原生审阅 | 宿主 `dsh-client-ui-deliverables/src/changes.ts` 定义 `dsh-resource://changes-review/session/<encodedSessionId>/<seq>/<turn>`。右栏注册表 `sidebarRightTabs.get('changes-review')` 可查询当前生效类型，`subscribe` 通知类型变化；`sidebarRight.openResource(address, { kind: 'changes-review', params: { index } })` 交给 `ReviewTab.tsx`，它按原始索引加载 diff。普通文件的 `dsh-resource://file/...` 预览、`api/changes.open` 和 `api/present.open` 都不是这条审阅链。 |
| 插件现有分区 | `collectSummaryOutputs` 只消费 `presented` 且保留真实 `seq/index`，`openSummaryOutput` 用原生 POST。`produced` 供正文的匹配文件链接使用，不能代替交付。`summaryHistoryCoverage` 区分 provider、快照发布与当前窗口；`historyWasPartial` 只说明曾不完整。子智能体来自当前父投影、实时状态；来源来自已提交附件和已配对根网页结果。新子智能体呈现不改变可证明的状态及导航权限；现有交付、来源动作和作用域仍有效。 |
| 构建和宿主能力 | `scripts/build.mjs` 聚合摘要 JS/CSS/双语到 `lib/client.js`；`scripts/test-client.mjs::loadClientExports` 读真实 bundle，`summaryBrowser` 加载已安装 ASAR 的 UI 运行时。变更摘要原生 store 是插件私有实例，不导入。不把 `configForms`、`sidebarRightTabs` 加到摘要的整体必需依赖：仿照 `src/skills.js` 的子 `ctx.inject`，独立跟踪两个可选服务。 |

### 2.1 Windows 原版与本次三张对照图

原版证据：已安装 Windows 包 `OpenAI.Codex_26.1120.6357.0_x64`，内置 `package.json` 版本为 `26.1120.50957`。下表的文件名相对原版 `app.asar/webview/assets/async/`。只读分析调用链；没有把压缩包结论当作实际点击回放。

| 参考 | 可以断定 | 不能据此断定 |
| --- | --- | --- |
| 图一：插件，319×355 | 「已完成 · 1」下另列一条长任务标题，行末又有绿色「已完成」；Outputs 和 Sources 有各自的「＋」，并显示部分历史提示。 | 未加载部分的实际附件或子智能体数。 |
| 图二：原版，311×335 | 「更改」在上，仓库/分支行与增删统计同排；「子智能体」下面有六条带不同头像的姓名行，末尾是「再显示 1 个」。第一行的浅底不是所有行都有。 | 这七个智能体是否在运行；不能用截图推断「超过六个完成项就改列名字」，也不能用它判断点击去向。 |
| 图三：原版，321×167 | 同一更改布局；「子智能体」下只有三个头像和一行灰色「3 完成」，没有姓名列表或绿色完成标签。 | 只从三个头像不能得知头像最大值或计数行的动作。 |

| 原版链路 | 生产 → 消费、显示条件与动作 | 本计划的 DSH 对应 |
| --- | --- | --- |
| 概览外壳与顺序 | `808229.99ba78abf5.js` 的当前 local-thread 入口传入 host/thread、固定态键、选中子会话和打开目录的回调；`728869.3fb9466725.js` 的 `sT → sE → sL` 是标题栏浮层，`sP` 处理 inline / docked / overlay 及可见性。常规本地分支的适用项顺序是 Changes → Outputs → Subagents → Sources，中间按能力插入其他区；下文列出不能沿用该顺序的两条分支。浮层组件 `49871.6aa769a2b4.js` 设宽 300 CSS px、受可用高度限制。 | 使用同一支持分区顺序，不移植原版的 pin、环境和工具路由，不改现有可见主会话锚点、固定态及滚动避让。 |
| Changes / PR / Env | `728869…` 的 `sD/l1/l2/l7/lJ`：从当前线程的 repo/worktree 和环境状态建模，受功能开关和线程目标限制；普通仓库用 `l2`，`last-turn-only` 对适用的项目线程用 `l7`，本地无项目线程仍走 `l2`。这两种 Changes 都不是 Outputs。图二、三为仓库/分支行，原版行通过 `openThreadBranchReviewSidePanelTab` 把 Git 审阅交给原生右栏。PR、环境只在各自有匹配资源或服务时呈现，分别进入 PR 页面/右栏或环境操作。 | DSH 的 change announcement 与 `changes.summary` 不等于原版分支范围，仍以可核验的轮次标签与增删统计代替仓库/分支行；只打开此轮原生审阅，不从窗口标题等处编造分支。 |
| Outputs | 同一组合的 `sU` 按可见性和出参渲染 artifacts；`eY` 的计数入口要求本地线程和非零计数，打开该线程的 `aeon-outputs` 标签（`214975.2bd46b35e6.js`）；不是每个工具写入，也不是 changes。输出菜单由能力决定（`107353.afda42f87c.js`），不能从截图空白推导出固定占位或可用操作。 | 只消费 `presented`；文件行用 `POST api/present.open` 和原始 `seq/index`。「＋」仅向匹配会话请求初始化草稿（`whenDraftExists: 'keep'`），不发送、不覆盖，不将此当作原版菜单。不复制原版独立 Outputs 标签及菜单，不因更改新分区而改变已有空态。 |
| Sources | `728869…::sS/so` 汇合线程文件、外部资源、工具、网站及 Web search 标记，并去重；非 projectless 且无来源又未强制展示时不渲染。无项目线程或被强制展示时，即使没有来源也提供添加入口。原版 Add 菜单按能力启动文件/文件夹或插件动作；`49871…::Sources` 至多预览 3 项（Web search 是候选项之一），View all 打开 Sources 右栏；行按类型打开文件、图片、网页或 MCP 应用。 | 只消费已提交的 `user/steering` 附件和配对成功的根 `web_search/web_fetch` 结果。保留 DSH 的三项加实际搜索标记、当前摘要内详情/返回和浏览器链接；附件行只读，「＋」仅聚焦该会话的可编辑输入框。不是原版 Sources 右栏映射，也不补证据。 |
| 其余可选内容 | 同一 `sL` 可组合已配置的定时任务、Plan、侧聊/创建的会话、后台进程、Computer Use、Chrome 及特殊 AEON/环境分支；数据为空、目标线程不适用或能力关闭时不拼一套通用空卡。例如 `t2` 需终端能力和实际终端，打开原生终端标签（独立 Stop 动作）；`ns` 需可见且有浏览器 tab 服务与数据，由服务聚焦对应标签。 | 仅作原版结构背景，无新增 producer、分区、菜单或桌面动作。 |

**路由与空态核对。** `sL` 先判断 `C.O0`：匹配的本地线程走 `B`，没有对应 draft 就不渲染该内容；随后是 `tr.v` 本地变体，走 `te → tt` 的线程概览，省略 Created chats 与 Subagents，分区参数包在原版身份和 Outputs 布局内，不套普通 Sources 顺序。常规分支按 `an / eV → W(ty, sD, aF) → aU → sU → V(aJ, nj, tQ, t2, ak, ns) → sS / eA` 组合，隐藏时用可见性状态约束查询和内容。没有可用数据的分区各自省略或采用能力允许的空态；不是先渲染四个固定空卡。DSH 仍按现有挂载与覆盖提示运行，只对适用的四个分区复用顺序。

### 2.2 原版子智能体是两条呈现分支，不是 4/10 分组

1. **数据从哪里来。** `312348.a88521c0ee.js::I9iv` 从父轮活动、spawn 引用、已缓存会话与线程投影合并成员；线程 `agentPath` 或已有的 `subAgentActivity` 等可产生 `showInlineActivity`。运行态和最近活动是另算的事实。这个标志不是「已完成」的别名。原版的候选发现范围比 DSH 的直接子目录宽；本插件不复制发现和加载逻辑。
2. **逐名名单（图二对应的布局）。** `728869.3fb9466725.js::tQ → tB` 在当前本地线程筛出有显示名称的候选；`!showInlineActivity` 进入 `W4GL.x.List`（`49871.6aa769a2b4.js::BWrV`），调用方不传限额或远程加载回调，所以默认六条。「再显示 N 个」里的 N 是 `min(剩余名单条数, 50)`；点击在**同一分区**追加，全部展示后是 Show less，再收回六条。它不打开另一个面板。原版名单展开量是挂载实例的本地状态；显式「收起」恢复六条，调用方没有保序选项或因数据变化主动复位的配置。姓名行点击才走成员的打开回调，能互动与不能互动时有不同分支；后者可进右栏选中该子项。没有 inline 成员时才传标题计数，`Nwje` 只在分区折叠时展示此后缀，因此图二展开态标题不带数字；名单行只对 active 显示工作文字，有真实 diffStats 才显示增删。
3. **紧凑计数（图三对应的布局）。** 同一 `tB` 把 `showInlineActivity` 的成员给 `tF`，不会再逐名重复。按最近活动排序：原版把非 `done` 项（含 `waiting`）计入 working，有 working 项时取最近四个 working 头像，显示全量 working 数；同时有 done 时，done 计数作为尾部 meta。此规则不适用于 DSH 的「状态未知」。没有 working 则取前四个 done 头像和真实 done 总数，整行 muted。头像上限、名单上限和成员总数是三个概念。带父级回调时整个计数行调用 `onOpenSubagentsPanel`，头像无独立焦点；无该回调的变体才按头像导航。该行与非 inline 名单也可共存；因此两张图片并非由同一个「总数 > 6」开关互相切换。
4. **打开、折叠和焦点。** `808229… → 312348…::openLocalConversationSubagentsPanel` 用当前 `hostId + parentConversationId` 打开并聚焦原版 Subagents 右栏（未指定 child 时先看目录）；`268819.e1e0e46d0e.js` 的 Active 4 / Done 10 与 Back to subagents 是该右栏内部的规则，不是摘要限额。另有原版分区级折叠：仅非 inline 且全 done 时 `tQ` 允许 `397404.e544180638.js::Nwje` 的 30 秒自动折叠；用户切换标题可干预。该折叠不是 `tF` 的头像计数，也不是「再显示」。不把原版的关闭/返回焦点细节视为已实测。
5. **DSH 可用契约。** 安装包的 `dsh-subagent/src/projection-types.ts` 给直接子项 ID、创建时间、mode、可用 label/name，没有 Codex 的 inline 标志；不能用 mode、工作数或 agent 总数反推该标志。现有 `selectSummarySubagents` 以 ID 去重，实时 running（包括 false）优先；只有明确 `lastTurnCompleted === true` 且无 active 才记完成，external 与证据不足是未知。原生有单子会话导航和 `subagentchat`，目录操作由宿主 header slot 装配；在插件已核实可用的契约中没有等价的 parent-only Codex 目录右栏入口。因此 Step 3 用小型**摘要内目录**作为计数行打开目标，单子项仍走 `summaryChildAddress → uiWorkspace.openSession`。不借用宿主私有目录回调，也不引入其子会话刷新机制。

### 2.3 设计依据及边界

- **结构以 Windows 原版和新图为准。** 图二/图三定位的是同一个约 300px 外框内的不同内容；319、311、321 是截图像素宽，不是三个 CSS 宽度。紧凑原版规则（`853f06df1cee.css`）给出 30px 行高下限、8px 行圆角、8px 列间距、4px × 8px 行内边距（纵 × 横）、20px 前置槽、14px/20px 主文字、12px 尾部 metadata、metadata 最大宽度 43%；原版 `MIZk.ItemAvatarGroup` 给 16px 头像。保持本插件既有 28px 标题入口及避让。
- **视觉语言以 [Codex Design](https://codex-design.beacon.host/#cards) 的 [design.md](https://codex-design.beacon.host/design.md)、[CSS](https://codex-design.beacon.host/codex-design.css) 与 tokens 为约束。** 该指南基于 macOS ChatGPT.app 26.901，不是 Windows 摘要状态规范。继承系统字体、4px 网格、半透明 hover、低对比层级及 light/dark 的语义令牌；绿红只表达实际增删，不给完成计数着色。原版头像色仅区分身份，不表达状态。保持可访问焦点、文本不溢出与减弱动效；不拷贝原版素材和样式实现，不用正文 diff 卡的尺寸代替摘要规格。主题/密度/裁剪一致后才比较，尚无实机像素验收。

## 3. Implementation Steps

### Step 1

#### Target

`src/session-summary.js`：在 `collectSummaryOutputs` 后新增选择器/读取器，在 `summaryChatSource` 后放作用域守卫和读 hook；`mountCodexSessionSummary → makeSessionSummaryEntry → SessionSummarySeat → SessionSummaryContent` 传可选能力快照。`scripts/test-client.mjs`：复用 `loadClientExports`、真实 Cordis fixture 方式测试。

#### Current Behavior

Chat 每轮已有 `deliverables`，摘要只读 `presented`；没有变更坐标、许可、摘要请求或响应状态。全量访问宿主原生卡的内部实例会破坏现有可选装配和生命周期。

#### Change

- [x] 先写下面的失败用例。测试注入 `fetch`，不依赖普通 workspace 目录、原生应用或文件写入。执行一次定向测试见红；若使用构建产物夹具，先执行 `npm run build` 同步当前源码与 bundle，并核对无额外产物差异。

~~~js
test('summary changes reads only the latest announced turn and preserves native file indexes', async () => {
  const requests = [];
  let response;
  const { selectSummaryChange, readSummaryChanges } = await loadClientExports(
    'selectSummaryChange: typeof selectSummaryChange === "function" ? selectSummaryChange : undefined, ' +
    'readSummaryChanges: typeof readSummaryChanges === "function" ? readSummaryChanges : undefined',
    { fetch: async (url, options) => { requests.push({ url, options }); return response; } }
  );
  assert.equal(typeof selectSummaryChange, 'function');
  const chat = entries => ({ timeline: {
    turnOrder: entries.map(([turn]) => turn),
    turns: new Map(entries.map(([turn, data]) => [turn, { data: new Map([['deliverables', data]]) }]))
  } });
  assert.equal(selectSummaryChange(chat([[1, { produced: [{ path: 'x' }] }]])), null);
  const change = selectSummaryChange(chat([
    [1, { changes: { seq: 11 } }], [4, { produced: [{ path: 'only-written' }] }],
    [3, { changes: { seq: 41 } }], [5, { changes: { seq: -1 } }]
  ]));
  assert.equal(JSON.stringify(change), '{"turn":3,"seq":41}');

  const scope = { sessionId: 'tree A/测' }, signal = new AbortController().signal;
  const body = { turn: 3, total: 7, added: 349, deleted: 43, files: [
    { path: 'd/a.txt', display: 'd/a.txt', added: 2, deleted: 1 },
    { path: 'e/a.txt', display: 'e/a.txt', added: 1, deleted: 0 }
  ] };
  response = { ok: true, json: async () => body };
  const result = await readSummaryChanges({ scope, ...change }, signal);
  assert.equal(result.state, 'ready');
  assert.equal(result.data.total, 7);
  assert.equal(result.data.files[1].path, 'e/a.txt');
  assert.equal(result.data.files[1].index, 1);
  assert.deepEqual(Object.fromEntries(new URL(requests[0].url, 'http://fixture/').searchParams),
    { sessionId: scope.sessionId, seq: '41' });
  assert.equal(requests[0].options.method, 'GET');
  assert.equal(requests[0].options.signal, signal);
  response = { ok: false, status: 404 };
  assert.equal((await readSummaryChanges({ scope, ...change }, signal)).state, 'missing');
  response = { ok: true, json: async () => ({ ...body, turn: 1 }) };
  assert.equal((await readSummaryChanges({ scope, ...change }, signal)).state, 'unavailable');
  response = { ok: true, json: async () => ({ ...body, total: 1 }) };
  assert.equal((await readSummaryChanges({ scope, ...change }, signal)).state, 'unavailable');
  const aborted = new AbortController(); aborted.abort();
  assert.equal(await readSummaryChanges({ scope, ...change }, aborted.signal), null);
  assert.equal(requests.length, 4);
});
~~~

- [x] 实现选择和只读适配。使用 `turnOrder` 中最大的有效轮次号，不要求它是最后一个回合；忽略无公告或坐标坏的回合。宿主 `seq` 仅用于为该轮寻址；不与交付坐标混用，不按 basename 去重。宿主的二进制/过大标志必须保留。GET 与原生一样使用文档相对路径，不缓存到磁盘。

~~~js
function selectSummaryChange(chat) {
  let latest = null;
  for (const turn of chat?.timeline?.turnOrder ?? []) {
    if (!Number.isSafeInteger(turn) || turn < 1 || (latest && turn <= latest.turn)) continue;
    const seq = chat.timeline.turns.get(turn)?.data.get('deliverables')?.changes?.seq;
    if (Number.isSafeInteger(seq) && seq >= 0) latest = { turn, seq };
  }
  return latest;
}

const summaryChangeCount = count => Number.isSafeInteger(count) && count >= 0;

function decodeSummaryChanges(value, turn) {
  if (!summaryRecord(value) || value.turn !== turn || !Array.isArray(value.files) ||
      ![value.total, value.added, value.deleted].every(summaryChangeCount) ||
      value.total < value.files.length) return null;
  const files = [];
  for (const [index, file] of value.files.entries()) {
    if (!summaryRecord(file) || !summaryText(file.path) || !summaryText(file.display) ||
        ![file.added, file.deleted].every(summaryChangeCount) ||
        (file.binary !== undefined && file.binary !== true) ||
        (file.oversized !== undefined && file.oversized !== true)) return null;
    const { path, display, added, deleted, binary, oversized } = file;
    files.push({ path, display, added, deleted, binary, oversized, index });
  }
  return { turn, files, total: value.total, added: value.added, deleted: value.deleted };
}

async function readSummaryChanges({ scope, seq, turn }, signal) {
  if (signal.aborted) return null;
  const query = new URLSearchParams({ sessionId: scope.sessionId, seq: String(seq) });
  try {
    const response = await fetch('api/changes.summary?' + query, { method: 'GET', signal });
    if (signal.aborted) return null;
    if (response.status === 404) return { state: 'missing' };
    if (response.ok) {
      const data = decodeSummaryChanges(await response.json(), turn);
      if (signal.aborted) return null;
      if (data) return { state: 'ready', data };
    }
  } catch {
    if (signal.aborted) return null;
  }
  return { state: 'unavailable' };
}
~~~

- [x] 接入两个独立的可选能力。偏好快照 `undefined` 代表无 provider，`null` 代表偏好尚未允许；每次从允许转为禁用/卸载都同步 abort 旧许可。注册表只用于显示和点击审阅，不阻止已获许可的只读摘要。`mountCodexSessionSummary` 创建 `const changesCapabilities = mountSummaryChangesCapabilities(ctx);` 并交给 `makeSessionSummaryEntry(ctx, lifetime.signal, changesCapabilities)`；顺现有组件 props 转递，不改挂载条件。没有能力参数的旧浏览器夹具使用 `SUMMARY_ABSENT`。

~~~js
function mountSummaryChangesCapabilities(ctx) {
  const permission = createSnapshotStore(undefined);
  const tabs = createSnapshotStore(undefined);
  ctx.inject(['configForms'], inner => {
    inner.effect(() => {
      const source = inner.configForms.developerTools?.enabled;
      if (typeof source?.getSnapshot !== 'function' || typeof source.subscribe !== 'function') return;
      let active;
      const sync = () => {
        if (source.getSnapshot() === true) {
          if (!active) {
            active = new AbortController();
            permission.set(active.signal);
          }
        } else {
          active?.abort();
          active = undefined;
          permission.set(null);
        }
      };
      const off = source.subscribe(sync);
      sync();
      return () => { off(); active?.abort(); permission.set(undefined); };
    }, 'codex-style: summary changes preference');
  });
  ctx.inject(['sidebarRightTabs'], inner => {
    inner.effect(() => {
      tabs.set(inner.sidebarRightTabs);
      return () => tabs.set(undefined);
    }, 'codex-style: summary changes review registry');
  });
  return { permission, tabs };
}
~~~

- [x] 把既有 `coverage` 的计算移到 `SessionSummaryContent` 的 `if (!scope.isCurrent()) return null` 之前，并在同处接入以下 hook。切到来源详情不卸载该 hook。用 `const announced = useMemo(() => selectSummaryChange(chat), [chat]);`、`const changesCoverage = summaryChangesCoverage(session, coverage, deliverables);` 和 `const changes = useSummaryChanges(ctx, scope, changesCapabilities, announced, changesCoverage);`。仅在已发布快照、有效公告及许可齐备时发请求。依赖使用原始轮次/序号，不因 Chat 流式更新、锚点重排、来源详情或 `partial → ready` 重读。

~~~js
function summaryChangesCoverage(session, coverage, deliverables) {
  if (!deliverables) return 'unavailable';
  return coverage === 'ready' && session?.historyLoadStatus === 'error' ? 'partial' : coverage;
}

function isCurrentSummaryChange(ctx, permissionSource, target) {
  const { scope, permit, turn, seq } = target;
  if (!scope.isCurrent() || permit.aborted || permissionSource.getSnapshot() !== permit ||
      !ctx.uiConversation.events.entries().some(entry => entry.kind === 'deliverables')) return false;
  const registered = ctx.uiConversation.views.entries().some(entry => entry.target === 'chat');
  const source = summaryChatSource(ctx, scope.binding, registered);
  const chat = source.getSnapshot();
  const coverage = summaryHistoryCoverage(scope.binding.session.getSnapshot(), source !== SUMMARY_ABSENT, Boolean(chat));
  const current = selectSummaryChange(chat);
  return (coverage === 'ready' || coverage === 'partial') && current?.turn === turn && current.seq === seq;
}

function useSummaryChanges(ctx, scope, capabilities, announced, coverage) {
  const permissionSource = capabilities?.permission ?? SUMMARY_ABSENT;
  const permission = useSource(permissionSource);
  const { turn, seq } = announced ?? {};
  const canRead = Boolean(permission) && !permission.aborted && (coverage === 'ready' || coverage === 'partial');
  const request = useMemo(() => canRead && turn !== undefined ? { scope, permit: permission, turn, seq } : null,
    [canRead, scope, permission, turn, seq]);
  const [loaded, setLoaded] = useState(null);
  useEffect(() => {
    if (!request || !isCurrentSummaryChange(ctx, permissionSource, request)) return;
    const controller = new AbortController();
    const abort = () => controller.abort();
    const signals = [scope.signal, request.permit];
    for (const signal of signals) signal.addEventListener('abort', abort, { once: true });
    void readSummaryChanges(request, controller.signal).then(result => {
      if (result && !controller.signal.aborted && isCurrentSummaryChange(ctx, permissionSource, request)) {
        setLoaded({ request, result });
      }
    });
    return () => {
      abort();
      for (const signal of signals) signal.removeEventListener('abort', abort);
    };
  }, [ctx, request, scope, permissionSource]);
  return { permission, request, result: loaded?.request === request ? loaded.result : undefined };
}
~~~

- [x] 用真实 `Context` 验证父层不等可选服务，许可撤销同步 abort，注册表变化只影响审阅。用以下用例补充既有 inventory 的单席位/样式/文案断言。

~~~js
test('summary changes capabilities appear independently and revoke the prior permit', async t => {
  const { mountSummaryChangesCapabilities } = await loadClientExports('mountSummaryChangesCapabilities');
  const ctx = new Context();
  t.after(() => ctx.fiber.dispose());
  let capabilities, value = false;
  const listeners = new Set();
  const enabled = { getSnapshot: () => value, subscribe: fn => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  } };
  const flush = () => new Promise(setImmediate);
  await ctx.plugin({ apply(scope) { capabilities = mountSummaryChangesCapabilities(scope); } }).await();
  assert.equal(capabilities.permission.getSnapshot(), undefined);
  assert.equal(capabilities.tabs.getSnapshot(), undefined);
  const stopConfig = ctx.provide('configForms', { developerTools: { enabled } });
  await flush();
  assert.equal(capabilities.permission.getSnapshot(), null);
  const set = next => { value = next; for (const fn of [...listeners]) fn(); };
  set(true);
  const first = capabilities.permission.getSnapshot();
  assert.equal(first.aborted, false);
  const registry = {};
  const stopTabs = ctx.provide('sidebarRightTabs', registry);
  await flush();
  assert.equal(capabilities.tabs.getSnapshot(), registry);
  assert.equal(capabilities.permission.getSnapshot(), first);
  set(false);
  assert.equal(first.aborted, true);
  assert.equal(capabilities.permission.getSnapshot(), null);
  set(true);
  const second = capabilities.permission.getSnapshot();
  assert.notEqual(second, first);
  await stopConfig();
  await flush();
  assert.equal(second.aborted, true);
  assert.equal(capabilities.permission.getSnapshot(), undefined);
  assert.equal(capabilities.tabs.getSnapshot(), registry);
  assert.equal(listeners.size, 0);
  await stopTabs();
  await flush();
  assert.equal(capabilities.tabs.getSnapshot(), undefined);
});
~~~

- [x] 绿灯后在 `Execution Log` 写 Step 1 的实际命令、结果与文件，不提前标记 Step 2。

#### Reason

用宿主已确认的工作区事实补齐缺口，而不是把任何写入升级为交付。只读取一个最新公告，避免跨轮合并失真、补拉历史和逐行请求；许可和作用域分属现有配置与当前绑定。

#### Risk

旧响应在回合推进、绑定替换、连接重置或许可撤销后仍可能到达。请求 cleanup abort，返回和点击再验当前坐标/许可，旧 request key 不可显示。404 是记录不可用，不是零文件，也不回退到较早一轮。

#### Verification

`npm run build` 后运行 `node --test --test-name-pattern='summary changes|summary inventory|summary does not substitute empty' scripts/test-client.mjs`；红灯应指向新选择/读取能力，绿灯后新旧断言通过，且 `src/body.js`、配置表和宿主不变。

### Step 2

#### Target

`src/session-summary.js::SessionSummaryContent`、新增 `SummaryChangesSection / openSummaryChange`；`src/session-summary.css` 的摘要专用规则；`locale/session-summary/{zh,en}.json` 的 `meta.description` 与 `ui`；`scripts/test-client.mjs::summaryBrowser`。

#### Current Behavior

浮层只展示 Outputs、Subagents、Sources。原生变更审阅已存在但摘要不能打开；原交付按钮继续调用 POST，不是审阅。

#### Change

- [x] 先给 `summaryBrowser(t, { deviceScaleFactor = 1, changesResponse } = {})` 加按用例可选的变更夹具。保留原先默认没有变更许可/公告的行为，不改 `requests`（交付 POST）。在浏览器 fixture 用 `makeStore(undefined)` 建立 `changePermission` 和 `changeTabs`，作为 `{ permission: changePermission, tabs: changeTabs }` 传给 `makeSessionSummaryEntry`。`window.setSummaryChangeRead(allowed)` 先 abort 旧 controller，再写新 signal 或 `null`；`window.setSummaryReview(available)` 更新单一测试 registry 的 `get(kind)`/`subscribe` 结果；`window.reviews` 单独记录 `sidebarRight.openResource`。`window.announceSummaryChanges(id, turn, seq, changesOnly)` 通过对应 binding 的 Chat store 发布该轮的新 `turn.data`；`changesOnly` 为真时清除测试会话的 `presented`，不改来源数据。把新的 capability store 订阅计入卸载检查。
- [x] `page.route` 匹配 `/fixture/api/changes.summary` 时记录 `changeRequests.push({ method, params })`，并调用 `changesResponse(route, params)`；缺回调时返回 404。返回 `changeRequests` 给用例，不增加 diff 或普通文件读取 fixture。先用以下测试锁住分区与审阅参数；红灯不能是环境变量导致的 skip。

~~~js
test('summary changes stays separate and opens the original native review index', { skip: modelPickerBrowserSkip }, async t => {
  const files = ['x/a.md', 'y/a.md', 'z/b.md', 'whole/c.md'].map(path =>
    ({ path, display: path, added: 2, deleted: 1 }));
  const { page, panel, waitForPanel, errors, requests, changeRequests } = await summaryBrowser(t, {
    changesResponse: route => route.fulfill({ json: { turn: 3, files, total: 7, added: 349, deleted: 43 } })
  });
  await waitForPanel();
  await page.evaluate(() => {
    window.setSummaryChangeRead(true);
    window.announceSummaryChanges('a', 3, 41, true);
  });
  const changes = panel.getByRole('region', { name: '变更', exact: true });
  await changes.getByText('第 3 轮 · 7 个文件', { exact: true }).waitFor();
  await changes.getByText('已记录 4 / 7 个文件', { exact: true }).waitFor();
  assert.equal(await changes.getByRole('button').count(), 0, 'no native review type yet');
  await panel.getByText('暂无交付文件', { exact: true }).waitFor();
  await page.evaluate(() => window.setSummaryReview(true));
  await changes.getByRole('button', { name: '查看 y/a.md 的变更', exact: true }).click();
  await changes.getByRole('button', { name: '在审阅中查看其余 1 个文件', exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.reviews), [1, 3].map(index =>
    ['dsh-resource://changes-review/session/a/41/3', { kind: 'changes-review', params: { index } }]));
  assert.deepEqual(changeRequests, [{ method: 'GET', params: { sessionId: 'a', seq: '41' } }]);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
});
~~~

- [x] 在概览中把独立 Changes 放在 Outputs 之前，增加 `h(SummaryChangesSection, { ctx, capabilities: changesCapabilities, t, coverage: changesCoverage, announced, changes })`，其余 Outputs → Subagents → Sources 的相对顺序不变。偏好关闭时隐藏新分区；无许可 provider 但已知有公告时只提示不可用。有效响应展示轮次、宿主总数与增删，最多 3 个预览行；超出预览的已供行交原生审阅，超出宿主上限的不承诺可看。已加载窗口为空与记录失效分别提示。无审阅 claimant 时行只读；不预取 diff，不抢焦点。

~~~js
const SUMMARY_CHANGE_PREVIEW = 3;
const SUMMARY_REVIEW_KIND = 'changes-review';

function summaryChangeReviewAddress({ scope, seq, turn }) {
  return 'dsh-resource://changes-review/session/' + encodeURIComponent(scope.sessionId) + '/' + seq + '/' + turn;
}

function summaryChangeReviewType(registry, address) {
  try {
    const type = registry?.get(SUMMARY_REVIEW_KIND);
    return type && type.canOpen?.(address) !== false ? type : undefined;
  } catch {
    return undefined;
  }
}

function openSummaryChange(ctx, capabilities, request, data, file) {
  if (!request || !file || data?.files[file.index] !== file ||
      !isCurrentSummaryChange(ctx, capabilities.permission, request)) return;
  const address = summaryChangeReviewAddress(request);
  if (!summaryChangeReviewType(capabilities.tabs.getSnapshot(), address)) return 'changeReviewUnavailable';
  try {
    ctx.sidebarRight.openResource(address, { kind: SUMMARY_REVIEW_KIND, params: { index: file.index } });
  } catch {
    if (request.scope.isCurrent()) return 'changeReviewError';
  }
}

function summaryChangeStats(t, row) {
  if (row.binary || row.oversized) return h('span', { className: 'dsc-summary-meta' },
    t(row.binary ? 'changeBinary' : 'changeOversized'));
  return h('span', { className: 'dsc-summary-meta dsc-summary-change-stats' },
    h('span', { className: 'dsc-summary-change-add' }, '+' + row.added),
    h('span', { className: 'dsc-summary-change-del' }, '−' + row.deleted));
}

function SummaryChangesSection({ ctx, capabilities, t, coverage, announced, changes }) {
  const registry = useSource(capabilities?.tabs ?? SUMMARY_ABSENT);
  const { permission, request, result } = changes;
  const address = request && summaryChangeReviewAddress(request);
  const reviewType = useSource(useMemo(() => registry?.subscribe && address ? {
    subscribe: listener => registry.subscribe(listener),
    getSnapshot: () => summaryChangeReviewType(registry, address)
  } : SUMMARY_ABSENT, [registry, address]));
  const [feedback, setFeedback] = useState(null);
  if (permission === null || (permission === undefined && !announced)) return null;
  const notice = key => h('div', { className: 'dsc-summary-notice', role: 'status' }, t(key));
  if (!permission || coverage === 'unavailable') return summarySection(t, 'changes', null, notice('unavailable'));
  if (coverage === 'loading' || !announced) return summarySection(t, 'changes', null,
    summaryNotice(t, coverage, 0, 'emptyChanges'));
  if (!result || result.state !== 'ready') return summarySection(t, 'changes', null,
    notice(!result ? 'loading' : result.state === 'missing' ? 'changesMissing' : 'unavailable'));
  const { data } = result;
  const { files, turn, total } = data;
  const label = t('changesTurn').replace('{turn}', String(turn)).replace('{count}', String(total));
  const review = file => {
    const key = openSummaryChange(ctx, capabilities, request, data, file);
    setFeedback(key ? { request, key } : null);
  };
  const rows = files.slice(0, SUMMARY_CHANGE_PREVIEW).map(file => {
    const props = { className: 'dsc-summary-row', title: file.path, key: file.index };
    const children = [h(Icon, { name: 'file', size: 14, key: 'icon' }),
      h('span', { className: 'dsc-summary-label', key: 'file' }, file.display)];
    return reviewType ? h('button', { ...props, type: 'button',
      'aria-label': t('reviewChange').replace('{name}', () => file.display), onClick: () => review(file)
    }, ...children, summaryChangeStats(t, file))
      : h('div', props, ...children, summaryChangeStats(t, file));
  });
  const reviewNotice = feedback?.request === request ? feedback.key
    : !reviewType && files.length > 0 ? 'changeReviewUnavailable' : null;
  return summarySection(t, 'changes', null,
    h('div', { className: 'dsc-summary-row' },
      h('span', { className: 'dsc-summary-label', title: label }, label), summaryChangeStats(t, data)),
    ...rows,
    reviewType && files.length > SUMMARY_CHANGE_PREVIEW && h('button', {
      className: 'dsc-summary-row dsc-summary-details', type: 'button', onClick: () => review(files[SUMMARY_CHANGE_PREVIEW])
    }, t('reviewMoreChanges').replace('{count}', String(files.length - SUMMARY_CHANGE_PREVIEW))),
    total > files.length && h('div', { className: 'dsc-summary-notice', role: 'status' },
      t('changesTruncated').replace('{shown}', String(files.length)).replace('{total}', String(total))),
    reviewNotice && notice(reviewNotice),
    coverage === 'partial' && notice('partialHistory'));
}
~~~

- [x] 把下表写入两份现有 `ui`，不新建命名空间。`meta.description` 中文改首句「在当前主会话自动固定显示已记录的变更、交付文件、子智能体和已加载来源。」；英文首句「Automatically shows a pinned summary of recorded changes, delivered files, subagents, and loaded sources for the current main session.」。保留首句后的开关说明。

| Key | zh | en |
| --- | --- | --- |
| `changes` | 变更 | Changes |
| `emptyChanges` | 暂无已记录的变更 | No recorded changes |
| `changesMissing` | 此轮的变更记录已不可用 | This turn’s change record is no longer available |
| `changesTurn` | 第 {turn} 轮 · {count} 个文件 | Turn {turn} · {count} file(s) |
| `changesTruncated` | 已记录 {shown} / {total} 个文件 | {shown} of {total} files recorded |
| `reviewChange` | 查看 {name} 的变更 | Review changes to {name} |
| `reviewMoreChanges` | 在审阅中查看其余 {count} 个文件 | Review {count} more file(s) |
| `changeReviewUnavailable` | 当前无法打开变更审阅 | Changes review is unavailable |
| `changeReviewError` | 打开变更审阅失败，再次点击重试 | Couldn’t open changes review. Click to retry. |
| `changeBinary` | 二进制 | Binary |
| `changeOversized` | 文件过大 | File too large |

- [x] 只在 `src/session-summary.css` 添加以下局部统计样式。复用 30px 行、文件图标、文字省略和焦点；不移植设计站 DOM 或打包素材。

~~~css
.dsc-session-summary .dsc-summary-change-stats {
  display: inline-flex;
  gap: 4px;
  font-variant-numeric: tabular-nums;
}
.dsc-session-summary .dsc-summary-change-add { color: var(--cx-diff-add-mark); }
.dsc-session-summary .dsc-summary-change-del { color: var(--cx-diff-del-mark); }
~~~

- [x] 补延时回归：fixture 拦截 A 的 `seq=41`，分别切到 B、发同对象 reset、撤销偏好；令新的有效请求先完成，再释放旧响应，断言旧行未重新出现且原生审阅未被调用。对每次场景等到对应请求已开始再切换，不用固定 sleep。使用 `summaryActionFixture` 给旧作用域和同一文件调用 `openSummaryChange`，在 `f.reset()` 后断言 `sidebarRight.openResource` 计数不增。覆盖 404、注册表同对象注销、坏响应、加载和部分历史；不因已裁剪的宿主结果添加无法寻址的按钮。
- [x] 构建、复跑红灯用例见绿，追加 Step 2 日志。

#### Reason

Codex 分开组织 Changes 和 Outputs；DSH 已有带轮次和索引的审阅，不应该在插件里复制 diff。只有用户点击变更才打开右栏。

#### Risk

预览裁剪、同名或新一轮公告不能改变原始文件索引；只有摘要、没有注册类型时要保留只读信息。较长路径和统计值不能挡住其他分区。调了样式不代表已经达到原版像素级一致。

#### Verification

按 `5` 启用 ASAR/Chrome 后运行 `node --test --test-name-pattern='summary|viewRowPlan' scripts/test-client.mjs scripts/test-header-tabs.mjs`。夹具断言原始 `sessionId/seq/turn/index`、无行级预取，且其它分区、来源详情、焦点无回归。Mock 不能代替真实 worktree 验收。

### Step 3

#### Target

`src/session-summary.js::SessionSummaryContent` 中的子智能体呈现、摘要内导航与焦点；`src/session-summary.css` 摘要专用规则；`locale/session-summary/{zh,en}.json`；`scripts/test-client.mjs` 的摘要浏览器夹具及两条旧分组用例。沿用 `selectSummarySubagents` 和 `openSummarySubagent` 的宿主契约。

#### Current Behavior

`SUMMARY_AGENT_GROUPS` 把同一目录拆成运行 4 / 完成 10 / 未知 0 三个列表；每个完成项既占一整行又标绿色「已完成」。溢出由各组单独管理。来源已有摘要内详情，但没有子目录视图。测试固定了这些旧分组，同时验证了去重排序、地址和焦点。

#### Change

- [x] 先更新夹具并写失败用例（见本步 Verification 和第 5 节）。保留父目录去重、状态优先级、导航授权、一次父刷新及解绑断言。仅替换锁死 4/10 和绿色完成行的断言；不重写其它摘要用例。
- [x] 从同一 `subagents` 快照派生呈现模型，不改变 `selectSummarySubagents` 的状态分类。按有效 `updatedAt` 降序、原目录顺序破同分；分别得到 running / completed / unknown 三张稳定有序的引用列表。呈现分区不等于新增 reducer、watcher 或状态事件。采用以下明确的 **DSH 映射**，不声称生成了原版的 `showInlineActivity`：

| 已发布目录中的证据 | 摘要概览 | 交互 |
| --- | --- | --- |
| 确认完成（1、3、4、7、更多） | 「子智能体」内只有一条弱色 `{count} 完成 / {count} done`；最多四个 16px 头像，仍显示完整已知完成数。 | 整行进入当前摘要内的「子智能体详情」。头像只是装饰。不在概览逐名列这些完成项，也不因有七个完成项突然改成另一布局。 |
| 确认运行 | 逐名行，最多六条，标题省略，真实工作状态用低强调文字，不占用 diff 颜色。 | 实际逐名行超过六条才显示图二式「再显示 N 个」，不把头像、不在名单的完成项或未知计数算进 N。点击成员按现有子会话地址打开；无地址只读。 |
| 运行与完成并存 | 先一条完成计数，再列实际运行项；两个事实各显示一次，展开态分区标题不加总数。 | 分别执行各自打开/展开动作。原版 inline 子集还可能在同一行显示 working/done 两计数，DSH 无对应来源，不拿重复计数冒充。 |
| 只有未知，或与已知并存 | 最后放中性「状态未知 · N」入口，保留未知可达性；不算到运行或完成，也不使用成功色。若覆盖不完整，照常提示。 | 进入同一详情，列表仍列明状态。external、无有效地址或迁移失败项仍只读。 |
| 加载、不可用、已知空 | 保持加载/部分/不可用语义，不报「0 完成」。目录确认为 `ready` 且为空时不渲染子智能体分区，贴近原版无候选；无数据时不显示假头像或空溢出。 | 仅从该节移除内容时按下面的焦点规则处理；不补拉历史来填空。 |

- [x] 用一个摘要局部逐名列表实现六条预览；`N = min(当前未显示条数, 50)`，每次点击原地增加 N，全部可见时「收起」恢复六条。用同一个按钮节点承担更多/收起；`aria-controls` 指向稳定的列表 ID，`aria-expanded` 表示是否已实际展开超出预览，六条内不 render 按钮。状态更新后重新计算 N；若行数回落到不超过六条则重置该名单的 reveal budget。禁止再加组内 4/10、`查看全部` 路由、30 秒自动折叠或分页网络请求。
- [x] 在现有 `SessionSummaryContent` 使用互斥的 `overview | sources | subagents` 页面状态。子智能体详情用同一套紧凑名单样式，展示同一直接目录；由完成入口进入时完成项在前，由未知入口进入时未知项在前，其余按运行、完成、未知排序，组内仍按最近活动。入口和排序优先项只在打开时确定，状态本身继续实时更新。行后只显示可证状态；详情与概览各有自己的六条/每次最多 50 条展开预算。每次进入详情从六条开始，返回保留概览有效预算。目录在详情中变空时保留「返回」，显示相应空态或覆盖提示；不打开新的 DSH 右栏资源，不留存、预取或自动打开任何子会话。原生地址只在用户激活行时重验目录、parent/child 与 scope 后交给 `uiWorkspace.openSession`。不调整 Sources 原有输入框、详情、草稿交接或导航；Changes 的请求 hook 留在内容根，切换摘要内详情不应因 section 重挂而重复 GET。
- [x] 焦点仅由明确动作或原焦点节点被移除驱动：进详情聚焦返回按钮，返回恢复触发计数行；入口已消失则聚焦现存的子智能体标题，其后备是当前摘要本身。展开/收起时保持按钮焦点；若 live 更新移除了焦点行，依次尝试同 ID 的可见可点击行、该项对应的计数行或同名单的溢出按钮、分区标题、当前摘要。只在旧节点确实消失且没有其它有效焦点时执行后备；不抢 composer、View、右栏或源详情的焦点。面板关闭按现有 pinned Popover 键盘契约，不注册全局 Escape 拦截。切会话、binding 替换、同对象 reset、卸载均丢弃旧预算、页面状态、焦点恢复请求及动作。
- [x] 样式对齐第 2.3 节：去掉概览中的组标题、绿完成徽标和旧展开箭头；图二末尾是弱强调文字按钮，贴齐行左缘，不伪造常驻 hover。完成行以实际 ID 派生的稳定几何头像 + 一段计数文字组成；复用项目已有简单图形和语义令牌，若无可复用等价头像，用摘要局部的简单几何图形和设计指南色板内的低面积身份色，不导入原版 SVG、远程图、图标库或全局变量。配色不编码工作状态，名称、计数、焦点边框不依赖颜色。16px 头像、20px 名单前置槽、30px 行、14/20 标题和 12px metadata，缩窄时先省略名称，计数及按钮仍可见。深浅色和减弱动效使用现有 token/行为。
- [x] 文案继续放 `codexStyleSessionSummary`：新增 `completedAgentsCount`（`{count} 完成` / `{count} done`）、`subagentDetails`（子智能体详情 / Subagent details）、`openSubagentDetails`（查看子智能体详情 / Open subagent details）；用按钮正文显示计数，可访问名称以同一可见计数开头并补充动作。更新 `showMoreAgents`（再显示 {count} 个 / Show {count} more）和 `showFewerAgents`（收起 / Show less）；复用 `unknownGroup`、现有工作/完成/未知状态及 `back`。只有证明旧 `runningGroup`、`completedGroup`无其它消费者后才移除；保留 `emptySubagents` 供详情变空时使用，由字典测试锁双语。
- [x] 建好新用例后构建、跑红绿对照并更新 `Execution Log`；只运行现有发布脚本，不修改公共 Popover 或其它分区样式。

#### Reason

复现用户给出的两种原版密度，同时保留 DSH 能核对的直接成员与权限：完成总数应该轻量可扫，逐名列表的溢出应该就地展开，进入目录则是另一个动作。现有父目录和实时状态足够，不应为了匹配 Codex 的数据形态去捏造状态或加载每个子会话。

#### Risk

最容易混淆的三个数是可见头像、完成总数、未显示的逐名行；不能合并。实时完成、重新运行、排序变化、目录刷新失败和切换作用域均可能移除按钮或重排，必须保留键盘位置、避免旧点击跨会话。不知道历史列表完整性时保留覆盖提示；不为补足像素或图二名单假设一个 DSH 没有的标志。

#### Verification

`npm run build` 后，按第 5 节环境启动 `summaryBrowser`，将两条旧用例替换成 `summary subagents aggregates completed agents and pages named rows` 和 `summary subagents keeps navigation and focus scoped during live changes`；定向运行 `node --test --test-name-pattern='summary subagents|summary inventory|summary action' scripts/test-client.mjs`，再跑摘要与 header 全组。夹具必须覆盖 0/1/3/4/7+ 完成，5/6/7/57/107 个逐名项、50 的分批边界及收起，混合与未知、目录 partial/unavailable、同一 DPR 下长标题、键盘、展开和详情返回。对照一次父投影刷新、无 child retain/额外 GET、无右栏打开，并断言只有导航行用真实 parent/child 打开；另起实机视觉检查对照图二、图三。

### Step 4

#### Target

`src/body.js::watchCodexPresentation` 中摘要这一项的装配（不改正文逻辑）；`src/session-summary.js::mountCodexSessionSummary / makeSessionSummaryEntry / SessionSummarySeat`；原有摘要库存与浏览器回归、双语描述、最终 README。

#### Current Behavior

宿主库存把组件开关同时当作挂载开关，关闭它会移除入口。组件开启时，入口只把焦点移到已经固定显示的摘要，无法单独关闭。

#### Change

- [x] 先将库存用例和浏览器夹具改为验证默认显隐，新增 A/B 隔离、默认关闭时手动打开、关闭期间无请求、重新打开的 TDD 用例；原生 View、焦点、会话绑定和卸载断言继续验证。
- [x] 宿主库存 `dsh-host-plugin-inventory` 连禁用项也返回，`enabled` 表示保存的有效默认值。沿用现有库存订阅与版本守卫：找到本包的 `/session-summary` 行时注册唯一摘要入口；仅用该行 `enabled === true` 更新 `defaultOpen` 快照，切换默认值不卸载入口。成功清单缺行才撤销注册；暂时读取失败保留上次成功结果，无结果不擅自挂载。导航和图片批注仍按原逻辑启停；不改插件清单、桥接、宿主或共享 Popover。
- [x] 在该入口的生命周期内，用会话 ID 记录显式选择。未选过的会话跟随默认值，明确打开/关闭过的会话在切走再回来和同对象 reset 时保留自己的选择；不跨组件卸载或应用重启持久化。不写总开关、不存到宿主会话。入口标签与位置不变，`aria-expanded` 和高亮反映真实显隐；点入口或 Enter/Space 可双向切换。
- [x] 仅打开时挂载摘要内容和其绑定观察；关闭、切换、卸载立即让旧请求和动作失效。系统默认打开不夺焦；显式打开将焦点移到已定位的摘要，关闭留在入口。保持原先 pinned 定位和局部 Escape 行为（从摘要回入口，不改变显隐）；面板外指针、View、原生右栏和编辑器保持原行为。
- [x] 两份组件描述和 README 说明总开关仅改变默认、入口控制单会话；不新增设置页面或存储。

#### Reason

只读全局默认与用户主动给每个会话的选择必须分开；B 不应因 A 被关闭而关闭，总默认关闭也不应阻止用户打开特定摘要。

#### Risk

若库存从未成功或被移除，不应凭默认值伪造组件；旧库存响应不得覆盖更晚状态。显隐切换不能留下历史订阅、挂起请求或遗留焦点；不得为此调整其它组件生命周期。

#### Verification

用 `summary inventory|summary toggle|summary popover|summary follows|summary changes` 定向运行摘要浏览器和 Cordis 生命周期：覆盖默认从开到关再开、关闭 A 并切 B、返回 A、绑定 reset、键盘、丢弃关闭期间响应、原生 View 和卸载。确认只新增一个装配点，没有其它组件行为变化。

### Step 5

#### Target

`README.md` 的「会话摘要」段；`scripts/test-client.mjs` 的现有全区回归与双语一致性；仅由 `npm run build` 生成 `lib/client.js`。本文同步文件表和执行日志。

#### Current Behavior

现有说明不含变更，且仍写子智能体 4/10 分组、未知折叠。执行 Step 1–4 后这些说明需要更新；既有入口位置、绑定隔离、草稿和来源能力不变。

#### Change

- [x] 在现有会话摘要条目里，将首段替换为以下文字；保留下一段两处「＋」和来源详情说明：

> **会话摘要（默认展开）**：右上角入口可单独打开或关闭当前主会话的摘要。插件详情中的会话摘要开关只决定未手动切换会话的默认显隐；本次窗口内记住各会话的选择。摘要本身不切换视图或自动打开右栏。开发工具允许时，「变更」展示已加载历史中最近一轮有记录的工作区变更，点击进入该轮原生审阅。「输出内容」只列明确交付的文件，普通写入不算交付。子智能体的完成项合为头像和计数，逐名名单默认预览六条，超出可在同处展开；点击计数可在摘要内看目录，单个可导航的子项仍由宿主打开。状态证据不足时标为未知。来源只读取已提交附件和成功的根网页工具结果，不自动加载更早历史。

- [x] 在现有 `summary inventory` 用例检查两语种新键；保留交付坐标、草稿、来源去重截断、父子状态和导航断言；确认第 3 步仅替换旧展示预期，未放宽事实或导航断言。在两个 `summaryBrowser` 主流程中对照无可选服务与已开启变更，原有分区都可读写相同的宿主动作。

~~~js
const messages = f.dictionaries.get('codexStyleSessionSummary');
for (const key of ['changes', 'emptyChanges', 'changesMissing', 'changesTurn', 'changesTruncated',
  'reviewChange', 'reviewMoreChanges', 'changeReviewUnavailable', 'changeReviewError', 'changeBinary', 'changeOversized',
  'completedAgentsCount', 'subagentDetails', 'openSubagentDetails', 'unknownGroup', 'showMoreAgents', 'showFewerAgents']) {
  assert.ok(messages.zh[key]?.trim(), 'missing zh summary key: ' + key);
  assert.ok(messages.en[key]?.trim(), 'missing en summary key: ' + key);
}
~~~

- [x] 用原 `npm run build` 产出，核对只有 `lib/client.js` 相对实施起点产生本任务的构建差异，其他生成文件不应变化。按 `5` 跑测试、静态检查和真实宿主验收。真实验收不可用时记录环境阻塞，不用 fixtures 代替。登记 Step 5 日志，按用户要求的 `Implementation Result` 汇报。

#### Reason

发布文案和实际权限、分区一致。沿用原打包方式与回归入口，避免验证源码后发旧包，或只验证正常分支。

#### Risk

生成器会写多个 `lib/*`，共享分支另有发布改动。必须以获准的实施起点核对，不能为消除无关差异顺手改生成器或清理并行工作。一旦超范围，按 `Plan Adjustment` 暂停。

#### Verification

按 `5` 跑全量；确认 README、双语和真正执行的 bundle 一致。若构建更改非白名单产物，停止并记录。

## 4. Changed Files Tracking

只登记实际已写入的文件；待实施文件不预登记为已修改。编码及验证完成后从实际差异统一更新本表，取值为 Add / Modify / Delete。

| File | Action | Change |
| --- | --- | --- |
| `README.md` | Modify | 说明变更与交付的区别、逐会话显隐和子智能体新概览，保留原有来源和草稿说明。 |
| `docs/plans/2026-12-09-codex-session-summary-changes-implementation-plan.md` | Add | 记录原版参考、已批准方案、实际改动、执行日志与验收结果。 |
| `lib/client.js` | Modify | 由现有构建脚本重新生成客户端 bundle；其他生成文件未变。 |
| `locale/session-summary/en.json` | Modify | 新增英文变更审阅、子智能体聚合与详情文案，说明总开关只设默认。 |
| `locale/session-summary/zh.json` | Modify | 新增中文变更审阅、子智能体聚合与详情文案，说明总开关只设默认。 |
| `scripts/test-client.mjs` | Modify | 覆盖原始审阅与交付坐标、权限与作用域撤销、子智能体展示和焦点、逐会话显隐及双语。 |
| `src/body.js` | Modify | 仅在 watchCodexPresentation 中分离摘要入口注册与默认显隐，保留其他组件装配。 |
| `src/session-summary.css` | Modify | 添加摘要局部增删统计、头像、行与焦点样式，移除旧分组和状态色。 |
| `src/session-summary.js` | Modify | 接入最新轮次变更和原生审阅，调整子智能体概览与详情，实现会话独立显隐。 |

## 5. Verification Checklist

- [ ] **主流程 / 真实 DSH Electron：** 在普通工作区和真实 worktree 的临时 profile 验证仅 Git 变更、仅明确交付、两者并存及仅 `produced`。用原生尾卡核对最近一轮公告对应的文件路径与统计，逐行进入同一轮同一文件的原生 diff。显式交付继续按原 `present` 坐标打开；未点击时摘要不展开右栏。验证非 Git、未启用开发工具和无有效记录时不伪造变更。
- [x] **关联流程：** 两个「＋」不发送、不覆盖既有文字或附件草稿，且只交接当前会话的可编辑输入框。验证 Sources `查看全部 / 返回`、原生 View 菜单、固定摘要和焦点无回归；可见时按 Changes → Outputs → Subagents → Sources 排列，独立缺失不影响其它区。切换「对话 / 轨迹」或摘要内详情不重启同一摘要的变更请求。
- [x] **边界：** A→B、绑定替换、同对象 reset、组件卸载、权限关闭再开、注册表晚到和移除；无公告、loading、partial、历史待消费、404、坏数据、清单裁剪、0 个可列文件、binary/oversized；同 basename、空格、非 ASCII、跨轮同路径。检查不误用旧轮次或索引，不请求离屏会话，不轮询、不预取 diff、不补拉历史。只在当前覆盖范围足以判断时显示空态；不能把加载失败与有效零文件混为一谈。
- [x] **子智能体 / 图三：** 用 0、1、3、4、7+ 完成模拟已加载目录。真空态不显示子区且不报 0 完成；3 完成只有三头像 + 一条计数，没有完成姓名明细；大于四仍只有四头像，计数正确且可打开当前摘要内目录。混合看不到任何完成项重复、未知改成完成或绿徽标。覆盖 loading / partial / unavailable、external 和迁移项；目录渲染不改原数据与权限。
- [ ] **子智能体 / 图二：** 用 5、6、7、57、107 条实际姓名行，断言默认最多六条，第七条使「再显示 1 个」，> 56 分批揭示已有行（≤50），最后「收起」回六条。DOM 控件、`aria-controls / aria-expanded`、排序、无横向溢出、Tab / Shift+Tab / Enter / Space、适当滚动视口均需验证。操作不调用 host、右栏、输入框、不补拉历史。点击有效姓名才交接真实地址；地址变更、external 或 stale click 不能导航。
- [ ] **子智能体 / live 与隔离：** 运行→完成→重新运行、同名不同 ID、位次变更、行数跌到 6、详情返回、入口消失、切会话、同对象 reset、卸载；确保原焦点可追踪、已移除按钮有后备，摘要未获焦时不抢焦点。只刷新父目录，不增加子 retain、后台 watcher 或计时器。`Sources` 和子智能体详情状态不串；单独比对原版目录按钮与 DSH 本地适配，不把两者的右栏行为当成一致。
- [ ] **视觉：** 用三张新图分别核对旧差异、六行溢出和紧凑完成行；只在主题、语言、窗口宽度、系统缩放/DPR 和内容状态一致时评估视觉。核对 28px 入口、约 300 CSS px 外框、图二末尾对齐/hover 与图三头像/弱色计数、行度量、增删统计同排、深浅色、窄窗省略、键盘焦点、滚动及输入框避让。Changes 单独用早期 worktree 参考和真实尾卡验收，不混用新图编号；不把原版仓库名/分支和 DSH 轮次标签的已知差异算作同一数据。记录夹具与实际 Electron 结果，不以截图或静态 ASAR 检查宣布像素通过。
- [x] **逐会话显隐：** 默认开/关、当前入口点按及键盘、A/B 的选择独立、切回与 reset 保留显隐、默认变更不覆盖手动选择；关闭不留 Chat/投影订阅，不接受旧请求或打开原生审阅，打开仍让 Composer / 原生 View 可用；全局组件退出清理入口及其状态。
- [x] **Build：** `npm run build`；预期退出 0，只有白名单的 `lib/client.js` 产生本任务的构建差异。不修改构建脚本。
- [x] **Test：** 先运行摘要和 header 定向用例，再运行 `npm test`；记录结果、失败及跳过原因。不把 ASAR 或浏览器缺失导致的跳过当成通过。已执行；全量有一项基线同样失败，见 Step 5。
- [x] **Lint：** `package.json` 无独立 lint 命令；运行 `git diff --check`，另检查未跟踪文件的尾随空白、冲突标记，人工核对现有风格。如实记录「无独立 lint」。
- [x] **Typecheck：** 项目无独立 typecheck 命令；执行下面的 JS 语法、JSON 解析和测试中的宿主契约断言作为补充，不将其报告为 TS 类型检查。

~~~bash
node --check src/session-summary.js
node --check scripts/test-client.mjs
node --check lib/client.js
node --input-type=module -e "import fs from 'node:fs'; for (const lang of ['zh','en']) JSON.parse(fs.readFileSync('locale/session-summary/'+lang+'.json','utf8'));"
git diff --check
~~~

Windows Git Bash 的 ASAR / Chrome 夹具配置（路径变更时先确认实际安装位置，不修改仓库配置）：

~~~bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSC_PLAYWRIGHT_PATH='C:/Users/guojl/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'
export DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
export DSC_BROWSER_CHANNEL=chrome
node --test --test-name-pattern='summary|viewRowPlan' scripts/test-client.mjs scripts/test-header-tabs.mjs
~~~

## Plan Adjustment

**审批前修订（2026-12-09，Asia/Singapore）：** 原计划仅加 Changes 且保留概览的子智能体 4/10。用户追加图一至图三；原版调用链确认那是另一个详情面，概览的六条逐名展开与单行计数是不同分支。因此把子智能体呈现、摘要内目录/焦点和相关测试纳入独立 Step 3，发布验证顺延 Step 4；按原版支持分区顺序把 Changes 放到 Outputs 前。文件白名单不变，新增的只是白名单内摘要代码、样式、双语、用例和 README 的职责；不打破已有宿主数据边界。该修订经用户批准后执行。实施中有新事实或范围变化，先记录原计划、发现、原因与受影响文件/验证，再停下等确认。

**执行前已确认的调整：** 用户要求设置的总开关只决定各会话的默认展开状态，右上角入口必须独立切换当前会话，并同意按该方向执行。原计划以组件禁用时卸载、会话始终固定展开为前提；现有 `src/body.js::watchCodexPresentation` 是该开关直接卸载摘要的唯一装配点，故仅把这个摘要装配点加入白名单（不改正文、其它组件或共享 Popover），新增 Step 4，原发布顺延 Step 5。显式显隐仅在同一窗口的摘要组件生命周期内按会话保存，不加磁盘持久化。保持 Step 1–3 顺序与原数据/展示约定。

**获准继续的基线：** 隔离工作树 `codex/session-summary-changes` 从 `a6aba44` 建立，`npm run build` 成功且工作树无构建差异；使用真实宿主 ASAR + Chrome 跑 `npm test` 为 454 项（453 通过、1 失败、0 跳过）。预先存在的失败是 `scripts/test-body-smoothing.mjs:331` 的流式 Markdown 进度断言（358/4104px，低于三分之一）；不改该测试或正文行为、不跳过，最终原样跑全量，将同一失败和新回归分开记录。

## Execution Log

已在隔离工作树验证实施基线（见 Plan Adjustment）；在实际完成步骤后追加验证结果。实机视觉与交互单独核验。每完成一步追加 `### Step N Completed`，分别记录 **Modified**（文件路径）、**Changes**、**Reason** 和 **Verification**（命令、实际结果与跳过或阻塞）。实施完毕后，以实际变更文件、已完成步骤、验证、剩余风险和与原 Mini Plan 的符合性整理最终报告；不能以本文中的预期结果代替执行证据。

### Step 1 Completed

- **Modified:** `src/session-summary.js`、`scripts/test-client.mjs`、构建后的 `lib/client.js`。
- **Changes:** 从已发布 Chat 选最新有效变更公告，读取原生轮次摘要；将读许可、注册表分为可选能力，绑定当前可见会话的撤销与响应校验。
- **Reason:** 只读取同轮宿主事实，不把已写入路径或过去的公告当作当前交付或当前变更。
- **Verification:** 构建前新用例 2 红、既有用例 2 绿（两项均为新能力缺失）；`npm run build`、`node --test --test-name-pattern='summary changes|summary inventory|summary does not substitute empty' scripts/test-client.mjs`（4 通过、0 失败、0 跳过）和 `git diff --check` 通过；产物仅 `lib/client.js` 有差异。

### Step 2 Completed

- **Modified:** `src/session-summary.js`、`src/session-summary.css`、`locale/session-summary/zh.json`、`locale/session-summary/en.json`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes:** Changes 在 Outputs 前独立渲染，按宿主统计预览三行，审阅使用原始索引；无原生类型时保留只读列表。
- **Reason:** 文件写入、明确交付和轮次 Git 变更是不同事实，摘要不预取或自行生成 diff。
- **Verification:** 变更区和旧点击用例先红后绿；带 DSH ASAR / Chrome 的摘要与 header 定向测试 21 通过、0 失败、0 跳过；`npm run build` 与 `git diff --check` 通过。夹具验证 404、坏载荷、部分历史、裁剪、注册表变化、迟到响应和无 diff 预取，不代替 Electron 实际工作树。

### Step 3 Completed

- **Modified:** `src/session-summary.js`、`src/session-summary.css`、`locale/session-summary/zh.json`、`locale/session-summary/en.json`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes:** 概览合并完成项为头像与完整计数，运行名单默认六条、每次最多再显示 50 条，未知独立；摘要内详情保留父目录事实、宿主地址和局部键盘焦点。
- **Reason:** 对齐图二和图三的概览密度，不复制原版无对应能力的右侧目录，也不补读子会话或重复读取变更。
- **Verification:** 两条替换用例在旧布局下因空分区未省略、完成计数缺失而失败；实现后子智能体与动作定向 4 通过，带 DSH ASAR / Chrome 的摘要和 header 定向 21 通过、0 失败、0 跳过。构建、`git diff --check` 通过。Electron 同主题/DPR 对照另验。

### Step 4 Completed

- **Modified:** `src/body.js`（仅摘要库存装配）、`src/session-summary.js`、`locale/session-summary/zh.json`、`locale/session-summary/en.json`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes:** 总开关仅更新默认显隐；右上角入口始终可切换当前可见主会话，窗口内记住各自的选择。手动关闭即时撤销作用域并停止内容订阅，重新打开只读取当前已发布的最新轮次。
- **Reason:** 设置、可见会话与绑定作用域分开；默认设置不能覆盖已手动选择的会话，也不能移除该会话的入口。
- **Verification:** 库存、键盘和默认关闭的新增断言在旧实现下失败；实现后 DSH ASAR / Chrome 定向回归 12 通过、0 失败、0 跳过，覆盖清单掉线/迟到、A/B、重置、关闭期间零内容订阅、请求中止、焦点与原生 View；构建、JS 语法检查和 `git diff --check` 通过。

### Step 5 Completed

- **Modified:** `README.md`、`scripts/test-client.mjs`；重建并核对 `lib/client.js`。本计划按工作树实际差异填写文件表，共 8 项修改、1 项新增；未暂存。
- **Changes:** README 与宿主权限、Outputs 定义、子智能体概览及逐会话显隐一致；中英文新键均有断言。用无可选能力和同时启用 Changes 两种浏览器场景回归交付、草稿、来源详情、子会话导航、窄窗与卸载。
- **Reason:** 验证与说明应对应用户实际使用的 bundle，并区分宿主真实行为、浏览器夹具和未完成的视觉验收。
- **Build / 静态检查:** `npm run build` 退出 0，客户端 857306 bytes；重复构建哈希不变，仅客户端产物相对基线变化。`node --check` 覆盖改动 JS 和 bundle，两份 JSON 解析正常，`git diff --check` 与未跟踪计划空白/冲突标记检查通过；无独立 lint 或 typecheck 命令。共享 Popover、宿主、配置清单和构建脚本未改。
- **定向回归:** `node --test --test-name-pattern='summary|viewRowPlan' scripts/test-client.mjs scripts/test-header-tabs.mjs`，使用已安装 DSH 0.2.2-rc.5 ASAR + Chrome；24 通过、0 失败、0 跳过，退出 0。
- **全量回归:** 同一 ASAR / Chrome 环境 `npm test` 为 463 项：462 通过、1 失败、0 跳过，退出 1。执行前基线失败的 Markdown 进度用例本轮通过。本轮失败是 `scripts/test-body-work-steps.mjs:163` 的展开高度/透明度动画断言；以 `git show` 提取 `a6aba44` 的原测试、CSS 和正文源单跑同一用例，基线与实现均在该断言失败（各自命中不同折叠小组）。测试、CSS 和夹具执行的正文代码与基线一致；没有改、跳过或宣称全量绿。
- **真实 DSH Electron:** 0.2.2-rc.5，独立 DSH_HOME / Electron userData，仅用本地合成模型。原生 Forge 自动创建在临时目录报 Git 权限错误；用 Git 预建的真实 worktree 验证数据链，不修改宿主或权限。第 1 轮普通写入只进入变更，原生尾卡与摘要一致（story.txt `+2/−1`），Outputs 空，点击才打开同轮原生 diff（索引 0，HTTP 200）。普通非 Git 项目显式交付只进入 Outputs，按原坐标 POST 返回 204。第 2 轮写入并显式交付后两区并存，Changes 只显示第 2 轮 `+1/−2`，点击打开第 2 轮原生 diff（索引 0，HTTP 200），原工作目录的 story.txt 未改，写入仅发生在隔离 worktree。实测鼠标、Enter/Space、局部 Escape、A/B 切换记忆、原生 View、草稿保留和来源按钮回焦。DPR 1 下浅色 1280×820、深色窄窗 760×600：入口 28×28 CSS px、面板宽 300 CSS px，窄窗面板在屏内且无横向溢出。
- **验收边界:** 纯 `produced` 事实过滤、默认开关热变更、同对象 reset、许可撤销与大量子智能体主要由 fixtures 验证；未完整复验真实桌面开发工具热切换、宿主自动创建 worktree，或与 Windows Codex 在同主题、语言、缩放和数据条件下的像素级对照。独立审查只核对关键源码摘录（审查环境不能访问 Windows 工作树），不计为整树独立审查。
