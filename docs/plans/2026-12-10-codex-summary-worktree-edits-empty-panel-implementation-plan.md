# Implementation Plan

> **执行说明：** 使用 Superpowers `executing-plans` 按本文顺序执行，严格先红后绿。已按用户确认的流程从本地 `main` 创建隔离工作树，先验证基线，再按步骤执行。用户授权本地合并；不推送或发布。
>
> **技术栈：** JavaScript / React `h()`、Cordis、`node:test`、已安装 DSH ASAR 与 Playwright/Chrome。`scripts/build.mjs` 生成 `lib/client.js`。

## 1. Goal

1. 让当前会话的「输出内容」显示宿主已经确认的文件编辑记录，包括运行中、本轮尚未结算的 linked worktree 编辑。和正式交付分开标记；同一文件重复编辑不重复列出，正式交付与已编辑路径可确认相同则优先保留正式交付。
2. 当该会话没有可显示的变更、交付或编辑记录、子智能体、来源时，整个摘要浮层不渲染，不显示边框、占位或提示；保留右上角入口。此条**取代**历史方案的「全空保留空浮层」。已选择展开的会话在数据可用时自动显示；显式关闭的会话不自动打开。既有按会话显隐和默认开关不变。

**成功标准：** 运行中对工作树内 A、B 两个文件成功编辑（A 重复编辑）后，在未交付、未出现变更公告时立即显示两个编辑文件，可通过原生右栏打开正确工作树文件而非主检出中的同名文件；不产生新批量/后台文件请求。初始全空和最后一项消失都没有摘要 dialog，入口仍可操作。迟到数据可正确显示或继续隐藏；关闭、重连、会话切换、导航与焦点行为按第 5 节通过验证。

**不包含：** 不重做整套 Codex 界面；不复制站点 CSS、引入图标或材料依赖；不读未加载历史、子会话、磁盘目录、Git 工作区快照或 Forge 流；不扫描工具参数、正文、shell 输出或补丁；不合并不同来源的 diff 统计、不新增宿主接口。不会把 `produced` 冒充正式交付或 Git 当前状态。开发工具开关、宿主权限、正式交付动作、原生轮次审阅、Composer 草稿、来源、子智能体及原生 View 均维持原规则。

## 2. Current Understanding

编制时本地 `main`：`8f0825d`，插件 `0.5.8`，DSH `0.2.2-rc.5`。正式开工按当前 checkout 重新核对；若发现契约或文件范围已变，先记录 Plan Adjustment 并等待确认。

| 模块 | 已核对的实现与数据流 |
| --- | --- |
| 宿主原生编辑 | `dsh-tool-fs/src/edit.ts` / `write.ts` → `mutation-result.ts` 的 `ctx.fs.processPath(target)` → 成功工具结果；`dsh-client-ui-tool` 的 `FileMutationRow` 用此信息给出路径和单次操作 diff。`dsh-client-ui-deliverables/src/client/turn-deliverables.ts` 把已配对、成功的 `edit`、`write` 和支持的 `str_replace_editor` 发布为当前轮 `turn.data.get('deliverables').produced`，不等回合收尾；历史条目可能只有相对参数路径。`apply_patch` 和任意命令写入不保证在 `produced` 中，不能从参数补齐。 |
| 当前摘要输出 | `src/session-summary.js::collectSummaryOutputs` 只读取 `presented`，按原路径去重并保留最新有效 `seq/index`。`openSummaryOutput` 会重读当前绑定校验坐标，再调用 `POST api/present.open`。因此工作树文件成功编辑并不自动成为正式交付。 |
| 当前变更 | 宿主 Workspace Changes 在回合收尾结算，发布 `workspace/changes`；`selectSummaryChange` 选已有的最新有效公告。`useSummaryChanges` 借开发工具开关形成可撤销读取许可，在当前作用域内请求 `GET api/changes.summary`；保留宿主 `total`、增删数据和原始 `files` 索引。`SummaryChangesSection` 只渲染有效非零结果，使用 `changes-review`。`total > 0` 且 `files=[]` 仍应有总计。 |
| 空态、作用域和焦点 | `src/body.js::watchCodexPresentation` → `mountCodexSessionSummary` → `SessionSummarySeat` → `SessionSummaryContent`。Seat 用当前可见主会话、绑定代次和用户选择管理 `watchSessionSummaryScope`；Content 复用唯一已挂载 Chat 快照，推导各分区并处理动作。今天只有内容分区可返回空，Seat 仍创建 `Popover`，所以出现空边框。关闭意愿、切换、解绑、reset、卸载按现有生命周期销毁或使旧请求作废。 |
| 原生文件导航 | `src/skills.js::skillFileAddress(sessionId, cwd, path)` 与宿主 `fileAddressFor` 的地址形状一致，可直接复用；二者都在同一个客户端 bundle 作用域。宿主 `sidebarRight.openResource(address)` 选择文件预览类型；可复用摘要已提供的可选 `sidebarRightTabs` 注册表检查 `candidates(address)`，不强指定预览类型。 |
| 参考与复现 | 只读核对了 [Codex 设计站](https://codex-design.beacon.host/#cards) 的设计指南、CSS、令牌、组件、审计、原应用样式、markup 与图标索引，并对照本机 Windows Codex `26.1120.6357.0`。正文 diff 卡 36px 行高不是摘要规格；紧凑摘要采用 30px 最小行高、4×8px 内距、8px 圆角与列间距、20px 前置槽、14/20px 标签、12px 辅助信息。已用真实宿主投影和当前 bundle 复现「3 条成功编辑 → 2 个唯一路径 → 输出 0、活动轮次无公告；补入公告后输出仍为 0」。截图中的目录是已确认的 linked worktree；未回放截图原会话，不能由截图判断收尾后有无公告。另行核实 Forge 的分支比较需要其他基准和读取生命周期，不纳入本次。 |

## 3. Implementation Steps

### Step 1

#### Target

`scripts/test-client.mjs`：`loadClientExports`、`summaryBrowser` 夹具，以及现有非空分区、会话绑定和焦点回归用例。只改测试，仍使用已有的宿主浏览器能力与路由记录。

#### Current Behavior

`summary accepts only presented outputs and deduplicates the exact path by original coordinates` 固定了正式交付坐标；现有浏览器用例有些把 `produced` 注入为相对路径，并断言全空/无绑定时 dialog 仍挂载。现有夹具已经可发布回合公告、切换会话和控制宿主变更权限。

#### Change

- [x] 保留现有正式交付聚合测试，在旁边新增 `summary only lists proven edited output paths` 纯用例。用两个合法回合，放入 Windows 工作树绝对路径、同名的另一个绝对路径、POSIX/UNC 路径、重复记录、正反斜杠差异、空值和不可归属的历史相对路径；断言独立的 `editedOutputs` 只含可定位的唯一文件。相同绝对路径的正式交付保留原 `seq/index` 并从编辑组排除；同名但不同目录、无法证实等价的相对路径不误合并。
- [x] 扩展 `summaryBrowser`，提供测试专用的 `setSummaryDeliverables(id, turn, value)` 替换目标轮的 `deliverables` 并发布新 timeline；补普通文件候选可用/撤销的注册表夹具，与既有 `changes-review` 夹具隔离。新增 `summary shows edited workspace files before turn settlement`：初始无 `presented` 和公告，交给 A 同一工作树 3 条成功记录（2 个路径），另开一个用例或场景加入明确交付并验证分流。编辑行点击只产生 `openResource`，例如工作区根为主检出且目标是 sibling worktree 时期待 `dsh-resource://file/session/a/D:/trees/fix/src/a%20%23.md`；未点击前无文件打开、变更或 diff 请求，点击编辑行不增加任何 `present.open` 请求。假路径/失败调用不作为 `produced` 注入；实机复测确认宿主确实不发布失败记录。
- [x] 更新 `summary renders only nonempty sections` 中「空 dialog 存在」断言，增加 `summary detaches its panel until data is renderable` 场景：覆盖空的有效绑定、尚无绑定、最后一项移除且原焦点在面板、焦点在外、清空后仅真实搜索标记/真实变更总计到达、关闭后再到达。空时断言 `panel.count() === 0`、`aria-expanded="false"`、无 `aria-controls`、入口保留。更新 `summary follows only the visible session and recovers after binding changes` 中解绑的空框断言。详情用例应继续断言：详情分组数据消失但别的分区仍有数据时可 Back；只有整个会话无内容才隐藏浮层。
- [x] 红测时使用未修改的 `lib/client.js`，确认两项浏览器用例分别因未出现编辑分组和空 dialog 未卸载而失败，而不是环境 skip 或夹具错误。保留可对照的原始输出。

#### Reason

把新增的成功条件与旧规则冲突提前固定下来，避免为修一项而放宽正式交付、审阅或导航测试。

#### Risk

夹具中故意传入的历史相对路径不能被当成现代工作树绝对路径；调整旧用例只替换与空框新需求冲突的断言，不删除其他焦点、设备像素比和权限覆盖。

#### Verification

```bash
node --check scripts/test-client.mjs
node --test --test-name-pattern='summary only lists proven edited output paths|summary shows edited workspace files before turn settlement|summary detaches its panel until data is renderable' scripts/test-client.mjs
```

预期是新增断言按上述原因红灯、零跳过；如测试尚未到预期断言，先修夹具，不进入生产改动。

### Step 2

#### Target

`src/session-summary.js` 的 `collectSummaryChatFacts`、`SessionSummaryContent` 和输出动作；`src/session-summary.css`；`locale/session-summary/en.json`、`locale/session-summary/zh.json`。通过 `npm run build` 同步 `lib/client.js`。只读复用 `src/skills.js::skillFileAddress`。

#### Current Behavior

正式交付是唯一输出来源。其文件按钮依赖有效 `seq/index`；已有输出 `＋` 受当前会话可编辑 Composer 限制。未注册预览时没有可用的普通文件动作，不能将普通文件冒充正式交付调用 `present.open`。

#### Change

- [x] 新增纯函数 `collectSummaryEditedOutputs(chat, outputs)`，由 `collectSummaryChatFacts` 在原样生成 `outputs` 后调用并发布 `editedOutputs: [{ path, key }]`。只在 `chat.timeline` 已有的有效正整数回合上消费 `deliverables.produced` 数组，按轮次降序、同轮按宿主数组顺序；由 `Map` 用完整路径去重。归一化仅供比较：将反斜杠统一为 `/`；驱动器字母统一大小写，路径余下部分保留大小写；不截成 basename、不将根路径接到子路径上、不按当前目录求解相对历史。接受有实际文件段的 POSIX、Windows 盘符或 UNC 绝对路径；拒绝空白、NUL、仅根路径、相对、`.`/`..` 段、设备路径和 URI。保留宿主原始 `path` 用于显示和导航。
- [x] 用相同身份函数仅从绝对形式的正式交付构建排除集合；不修改 `collectSummaryOutputs` 原有的输出排序、去重和坐标。编辑列表只在当前有效绑定、`deliverables` 已注册且历史覆盖为 `ready / partial` 时可见。不回退到 `argumentPath`，不以 Chat 文本、DOM 或仓库状态当新事实。
- [x] 「输出内容」可因任一有数据的分组出现。正式交付行原样在前；其下有编辑数据才显示「编辑记录 · {count} 个文件 / Edited files · {count}」，计数为去重后且未在正式交付中显示的数。只用编辑记录时不出现交付 `＋`；有正式交付时原条件不变。编辑行显示 basename、完整路径 `title`，默认 3 条，超过时通过同组内的原地展开/收起按钮并暴露 `aria-expanded`；使用 `rememberFocus` 和现有滚动与按钮样式。扩展列表不读宿主。
- [x] 用现有可选 `changesCapabilities.tabs` 快照取得注册表；订阅其已有的稳定注册快照，不用每次新数组作为 `useSource` 快照。仅可见行用 `candidates(address)` 检查能否打开。无候选时静态显示文件；若按钮被撤销，复用焦点回退。在点击时再次检查 `scope.isCurrent()`、当前 Chat/事件注册、有效覆盖、当前编辑列表仍含该 `key`、以及当前注册表仍认可地址。用 `skillFileAddress(scope.sessionId, currentSessionCwd, path)` 生成同一会话的地址；可选 `currentSessionCwd` 仅用于匹配宿主地址拼写，不能用来解析记录。调用 `ctx.sidebarRight.openResource(address)`，不给它 `kind` 或伪造索引；捕获异常，仅在仍有效的当前分组显示现有打开错误反馈。不把预览错误写入交付状态，不预取数据。
- [x] 新样式仅作用于编辑行及其标题：复用现有 `Icon('file')`、`.dsc-summary-row`、`.dsc-summary-label`、主题色和焦点样式；新行沿用 Windows 紧凑规格（30px 最小行高、4×8px 内距、8px 圆角、20px 前置槽）。不改既有浮层、交付行、全局令牌。新增双语分组、预览/展开/收起文案及设置描述中对编辑记录的说明。

#### Reason

使用已由宿主确认并作用域内发布的路径，避免用分支名和凭文本猜测替代真实数据，且让三类不同的打开动作保持各自契约。

#### Risk

不同 checkout 的同名文件、相对历史路径、注册表撤销和过期点击会造成误开；守卫和身份去重均不以 basename 或活动目录为依据。编辑记录是事件事实，不是文件当前存在性或 Git 净变更事实；后续缺失由宿主文件预览处理，不补探测。大列表默认不铺满面板。

#### Verification

```bash
npm run build
node --test --test-name-pattern='summary accepts only presented|summary only lists proven edited output paths|summary shows edited workspace files before turn settlement|summary changes stays separate' scripts/test-client.mjs
```

预期：编辑和既有交付/审阅用例通过、零跳过；确认不改变坐标、订阅范围及请求数量。此时 Step 3 的空面板红测仍不应被误判为已完成。

### Step 3

#### Target

`src/session-summary.js`：`SessionSummaryContent`、`SessionSummarySeat`、`SummaryChangesSection`、`watchSessionSummaryScope` 的现有调用方。输出编译到 `lib/client.js`；共享 `Popover` 和绑定 watcher 实现只读/复用。

#### Current Behavior

Seat 用 `visible && open` 同时控制是否订阅内容、挂载浮层和设置入口状态；即使绑定为空或四个分区都不渲染，仍创建空 dialog。部分测试把这当作旧需求。现有「局部行消失」会在面板仍存在时回退到 panel。

#### Change

- [x] 在摘要内提取单一 `hasRenderableSummaryChanges(changes)` 判定：当前许可存在且未中止、当前 request、结果 `ready`、宿主 `total > 0`。`SummaryChangesSection` 与整体显隐共同使用此判定；无凭据、pending、404、坏响应或真实零值不计为可显示，非零 `total` 即使文件预览为空也计入。
- [x] Seat 保留现有 `choices` 和 `wantsOpen = visible && open`。仅以 `wantsOpen` 驱动现有绑定 watcher 和内容实例，已关闭则照旧释放；打开意愿下，绑定准备好即挂 Content，**不能**以当前是否有行反向决定是否订阅。`hasData = hasChanges || hasOutputs || hasSubagents || hasSources` 使用与实际分区相同的结果，包含仅搜索标记和新编辑记录，排除展示按钮、返回、占位及反馈文本本身。
- [x] 将 Seat 现有 `Popover` 构造通过局部 `renderPanel(children)` 交给 Content；只有绑定有效且 `hasData` 时调用，保持原 props、固定行为和布局避让。Content 按代次在布局阶段向 Seat 报告可见性，仅当前 `display.scope` 的结果可设置入口 `aria-expanded`、`aria-controls` 与 `data-dsc-summary-pinned`。绑定未就绪、代次变化、显式关闭时立即按未展开计算，不等待旧实例回报。对同一内容返回同一个浮层实例，不从 CSS 或 DOM 行数推测数据。全空时不渲染 dialog，清掉活动详情导航状态；再次有数据从概览进入。某详情分组消失但还有其他真实分区时，保留该详情的 Back。
- [x] 面板整体撤除时，在摘要局部壳的布局清理中记录焦点是否在其 panel 内；撤除后仅当焦点归到 `document.body`、入口仍连在当前可见会话且之前确实在 panel 内时，归还入口焦点。可用一层仅包住现有 `Popover` 的摘要局部组件来记录这次卸载，不修改通用 `Popover`。面板仍存在时继续用原有局部焦点回退；因迟到数据自动出现不主动抢编辑区或外部焦点。保持显式点击入口和原生 Escape 行为。
- [x] 确认仅隐藏浮层不会重复 `refreshProjections`、重新请求已读取的同一 `changes.summary` 或新增订阅；显式关闭、切换、重连和卸载继续使用原 abort 与 scope 逻辑。

#### Reason

把用户选择和实际可见性分开：不让空壳出现，也不丢掉同会话迟到的数据或覆盖用户的关闭选择。

#### Risk

以 `hasData` 控制整个数据实例会在无数据时漏掉到达事件；迟到的旧代次报告可能打开错会话；空时保留已卸载 dialog 的 ARIA 引用或无条件聚焦入口都会干扰键盘用户。通过单一派生、代次检查和卸载焦点测试覆盖。

#### Verification

```bash
npm run build
node --test --test-name-pattern='summary|viewRowPlan|native conversation cards: turn tail' scripts/test-client.mjs scripts/test-header-tabs.mjs
```

预期：包括“运行中编辑”“初始空/变空/有数据再开”“当前可见会话绑定及重连”“原生正文与右侧审阅”的定向用例全部通过，零跳过。

### Step 4

#### Target

`README.md` 的会话摘要说明、`lib/client.js` 的最终生成结果、本文跟踪表和执行记录。仅读取/运行 `scripts/build.mjs`、`scripts/test-header-tabs.mjs`、`package.json`。

#### Current Behavior

README 仍说「输出内容只列明确交付的文件」，没有区分空浮层与保留入口；构建脚本已有汇集摘要 JavaScript、CSS 和双语文案的能力。

#### Change

- [x] 只改 README 同一小节：说明「输出内容」含正式交付与单独标记的编辑记录，编辑记录不是交付、可用原生右栏预览；无内容不出浮层、入口保留。保留开关、权限、原生变更审阅、草稿与来源描述。
- [x] 再构建一次，确认除 `lib/client.js` 外无其他生成产物差异；按第 5 节运行全量、静态和实机验收。将实际涉及文件、红绿结果和未覆盖场景写入本文。不把定向 fixture 当成实际 Electron 工作树测试。
- [x] 对照允许文件表并检查当前工作树与基线；若遇计划外文件或共享分支冲突先暂停，不暂存或覆盖已有改动。

#### Reason

避免代码、文案、构建产物与验证证据分离，并明确本次修复未扩为仓库级改动统计。

#### Risk

构建可能碰到其他任务的未提交产物或版本号；必须在隔离工作树中执行。原版像素对照要使用同主题、缩放、DPR 和数据；缺失配对截图时如实记录，不宣称视觉比对通过。

#### Verification

完成第 5 节；核对实际文件和每个 Step 的执行记录，无超范围改动或未经说明的失败/跳过项。

## 4. Changed Files Tracking

按相对工作树基线的实际差异整理，共 8 个文件。

| File | Action | Change |
| --- | --- | --- |
| `README.md` | Modify | 说明编辑记录与正式交付的区别，以及全空时保留入口但不显示浮层。 |
| `lib/client.js` | Modify | 由现有构建同步输出摘要逻辑、样式及双语文案。 |
| `locale/session-summary/en.json` | Modify | 加入英文编辑计数、预览、收起及设置说明。 |
| `locale/session-summary/zh.json` | Modify | 加入中文编辑计数、预览、收起及设置说明。 |
| `scripts/test-client.mjs` | Modify | 覆盖路径去重、原生预览分流、空浮层、迟到数据及焦点；保留原交付与审阅契约断言。 |
| `src/session-summary.css` | Modify | 增加摘要内编辑行的紧凑样式，沿用现有主题。 |
| `src/session-summary.js` | Modify | 复用宿主编辑投影和文件预览；按可显示数据挂载浮层，保留用户展开意愿。 |
| `docs/plans/2026-12-10-codex-summary-worktree-edits-empty-panel-implementation-plan.md` | Add | 记录执行步骤、实际改动、红绿结果和实机验收。 |

## 5. Verification Checklist

- [x] **主流程：** 在隔离 Windows DSH 会话及 linked worktree 中，主仓和工作树保留可识别的同名文件；原生成功编辑工作树两份文件，其中一份重复编辑。回合仍活动、未交付时显示两个编辑文件，打开的是工作树版本。再显式交付其中一个，仍只有一条代表该文件的输出行，并可用原坐标交付打开。
- [x] **数据边界：** 核对普通 checkout、同名不同目录、盘符与 UNC、空格、`#`、`?` 等适用平台的路径字符、历史相对路径、失败的工具调用、未加载历史。空记录、撤销的预览类型不会提供错误打开动作；无额外历史、子会话、文件读取或 Forge 请求。调用原生预览只能由用户动作触发。
- [x] **变更审阅：** 对同一回合的 `sessionId/seq/turn/index` 检查原生轮次审阅；对比开发工具开/关或撤销、缺公告、404、坏响应、真实零和 `total > 0` 但预览为空。无伪造统计，不改正式交付接口；原生正文 diff 卡回归通过。
- [x] **空态与焦点：** 未就绪、初始全空、最后一项消失时无 dialog，入口存在且 ARIA 正确。只在选择展开时从空自动出现，保持手动关闭；清空时焦点原在 panel 才返还入口。详情仅局部失去数据仍可 Back；切换会话、绑定替换、重连、卸载以及迟到响应不串数据、不把焦点从编辑区或原生菜单抢走。
- [ ] **视觉：** 在浅色、深色和窄窗测新行的紧凑尺寸、裁剪、键盘焦点、减弱动效及纵向滚动。用同 Windows、主题、DPR 和缩放的可比原版画面验收，不能以正文 diff 卡的尺寸代替摘要尺寸。本次已做浅色实机度量及深色/窄窗/减弱动效浏览器回归，缺同数据的原版画面，不宣称逐像素通过。
- [x] **Test：** 确认 `DSH_ASAR`、`DSC_PLAYWRIGHT_PATH`、`DSH_BROWSER_EXECUTABLE` 可用，记录版本及定向、全量结果；目标环境缺失不能以 skip 当通过。
- [x] **Build：** `npm run build` 成功；产物差异仅为 `lib/client.js`，重复构建后一致。
- [x] **Lint：** 当前无独立 `lint` npm script；运行 JS 语法、JSON 解析、`git diff --check` 并人工审查风格和补丁范围，不称为过了 Lint。
- [x] **Typecheck：** 当前无独立 `typecheck` npm script；核对读到的宿主契约与字段校验，不新增工具、不将语法检查称为类型检查。

```bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSC_PLAYWRIGHT_PATH='C:/Users/guojl/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'
export DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
export DSC_BROWSER_CHANNEL=chrome
npm run build
node --test --test-name-pattern='summary|viewRowPlan|native conversation cards: turn tail' scripts/test-client.mjs scripts/test-header-tabs.mjs
npm test
node --check src/session-summary.js
node --check scripts/test-client.mjs
node --check lib/client.js
node -e "for (const lang of ['en', 'zh']) JSON.parse(require('node:fs').readFileSync('locale/session-summary/' + lang + '.json', 'utf8'))"
git diff --check
git status --short
```

## Plan Adjustment

暂无。执行中若发现影响扩大、原计划不准确或需改计划外文件，**立即停止实现**，在此记录「原计划 / 新发现 / 调整原因 / 新增修改范围」并等待确认，不能先修改再补批。若实机显示截图场景隐含另一种未发布 `produced` 的工具，或原生已出对应轮次变更但摘要仍漏读，也先记录证据并走此门槛，不自行增加数据源。

## Execution Log

### Step 1 Completed

Modified:
* `scripts/test-client.mjs`

Changes: 增加编辑路径去重/导航及空浮层回归；调整旧空壳断言，保留正式交付坐标与现有审阅断言。

Reason: 在旧产物上证实两个缺口，避免把夹具或权限问题误判为功能回归。

Verification: 基线摘要/页头/原生尾卡 31/31，全量 559/559，均无失败或跳过；新增 3 项在旧 bundle 上按预期失败，无跳过。

### Step 2 Completed

Modified:
* `src/session-summary.js`、`src/session-summary.css`、双语 locale 及 `lib/client.js`

Changes: 使用宿主已发布的绝对编辑路径独立展示；预览走原生会话文件资源，正式交付仍保留原坐标。在现有焦点管理组件内订阅预览类型变化。

Reason: 不扫描磁盘、不猜工作树或行数；可用能力撤销时不留错按钮。

Verification: 编辑、正式交付和原生审阅定向 4/4，无失败或跳过。预览撤销、深色窄窗行布局、空格和 # 及重复编辑已覆盖。

### Step 3 Completed

Modified:
* `src/session-summary.js`、`lib/client.js`

Changes: 当无可显示分区时卸载浮层，独立保留打开意愿和同代数据订阅，清空后回到概览；需要时把焦点归还入口。

Reason: 不留下空框，数据迟到也不必重新打开；保持手动关闭、切换和重连行为。

Verification: 摘要/页头/原生尾卡定向 34/34，无失败或跳过；覆盖迟到、关闭后零订阅、解绑重连、真实非零总计和焦点。

### Step 4 Completed

Modified:
* `README.md`、本计划文档

Changes: 同步文档，核对生成产物，归档全量与实机结果。

Reason: 明确编辑是会话事件，不等于正式交付或当前 Git 净变更。

Verification: npm test 562/562，0 失败、0 跳过、0 取消。构建可重复且仅客户端产物有差异；三份 JS 语法、双语 JSON 和 git diff --check 均通过。仓库未配置独立 Lint/Typecheck。

Windows DSH 0.2.2-rc.5 Electron、隔离实例、本地合成模型、1280×820、DPR 1：活动回合先确认无空框；真实原生 edit 成功 3 次得到 2 个文件，失败编辑不入表、主检出同名文件不变；原生右栏显示工作树文件的辨识文本。编辑预览前无摘要/差异/交付请求；随后正式交付占据同文件一行，原坐标 POST 返回 204。浅色编辑行测得 30px、8px 圆角、4×8px 内距、20px 图标槽，浮层宽 300px。真实原版未做同数据逐像素比较。桌面验收仅修正临时夹具对 Windows CRLF 的假设，产品行为未因夹具调整而改变。
