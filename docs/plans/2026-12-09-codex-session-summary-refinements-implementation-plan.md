# Implementation Plan

> **状态：已批准执行。** 按 Superpowers 的 `executing-plans` 与 `test-driven-development` 在基于 `main` 的独立工作树中顺序实施、验证，完成后本地合并回 `main`。
>
> **调查基线：** 内层插件仓库 `main@94da331`，DSH Windows 安装版 `0.2.2-rc.5`。本文路径均相对于内层仓库。原版视觉/行为参考为 Windows Codex `26.1120.6357.0`（内部 `26.1120.50957`），不是 DSH 的数据契约。

**Goal:** 让 Summary 在当前已加载的数据范围内优先展示运行中的子智能体、显示真实来源名称，并在无数据时留白。

**Architecture:** 保持 `SessionSummarySeat`、会话作用域和宿主动作原样。在 `collectSummaryChatFacts` 归一已保存的附件名，在摘要组件内调整渲染条件、焦点和头像。

**Tech Stack:** Node.js ≥20、现有 JavaScript/React `h()`、Cordis 槽位、CSS `--cx-*` 令牌、`node:test`、现有 DSH ASAR + Playwright/Chrome 夹具。

## 1. Goal

- **目标：** 概览中的子智能体按「运行名单及其展开 → 完成聚合 → 未知聚合」展示。完成聚合保持「头像 头像 头像 数量 完成」，头像最多四个、数量为完整的已知完成数。同一 ID 在运行行、完成聚合、详情和主题切换中使用同一图案。
- **目标：** 来源预览和详情优先展示宿主保存的文件名；图片批注传输后缀不外露。首次无名可用同 ID 的后续已提交记录补名；确实无名只显示「未命名附件」，不冒充真实文件名。
- **目标：** 变更、输出内容、子智能体、来源均只在有可显示内容时出现。任一分区有内容或全空时，都不显示「仅显示已加载的历史」；全空保留现有浮层和触发器，不显示分区标题、占位或独立「＋」。保留用户主动操作的反馈和已打开详情的返回入口。
- **不包含：** 不改宿主、投影、请求协议和权限，不补拉历史、不扫描磁盘、不对子会话发起额外读取；不改默认显隐、定位避让、原生 View、Composer 或原生审阅布局。不移植 Codex 专有右栏或发现逻辑，不分发原版 SVG、不引入依赖或全局样式。
- **成功标准：** 顺序、真实名称、完成结构和空态通过真实 bundle 测试；现有六行预览、单次最多再显示 50 行、按点击分组优先的详情、原生动作坐标与焦点不退化。视觉上以相同语言、主题、宽度与 Windows 缩放比对照；自绘头像不是官方资产的逐像素复刻，不将静态 ASAR 检查当作实机验收。

### Global Constraints

- **审批后执行前检查：** 用 `git status --short --branch` 和 `git log -1 --oneline` 复核基线和适用 `AGENTS.md`。编制时已有 `CHANGELOG.md`、`README.md`、`lib/client.js`、`package-lock.json`、`package.json` 的改动和一份 Composer 计划，均不属于本任务。`lib/client.js` 与构建输出有冲突风险；先按 `using-git-worktrees` 选择确认过的干净基线和隔离工作树，不在原工作树覆盖 bundle。不移除、暂存或夹带既有改动；在执行工作树维护本文，合并时同步回主工作树。基线变化若影响本计划，先走 `Plan Adjustment`。
- **白名单：** 本文、`src/session-summary.js`、`src/session-summary.css`、`locale/session-summary/zh.json`、`locale/session-summary/en.json`、`scripts/test-client.mjs`，以及通过正常构建生成的 `lib/client.js`。`scripts/build.mjs`、`scripts/test-header-tabs.mjs` 等关联文件只读或运行，不改；单独的摘要宿主产物 `lib/session-summary.js` 应保持无差异。
- 不额外重构、不预先抽象、不变更架构，沿用现有代码风格及测试夹具。每步完成后汇报验证，代码与验证完成后依据实际 diff 一次性更新第 4 节和执行记录。有范围变化、新事实推翻方案或额外文件需要修改：写 `Plan Adjustment` 后暂停，等明确批准，不在同一步顺手处理。本次只提交已批准的变更并本地合并，不推送、不发布。
- **测试顺序：** Step 1–4 各自先写/修订断言，执行本步命令确认因目标行为失败，再做最小实现。夹具读取 `lib/client.js`，实现后先 `npm run build` 再运行同一命令；Step 5 才运行全量并作实机核对。

## 2. Current Understanding

| 模块 | 当前行为与调用链 | 已确认影响范围 |
| --- | --- | --- |
| 入口和作用域 | `src/body.js::watchCodexPresentation` → Summary 库存/注册 → `SessionSummarySeat` → 只在打开时挂载当前可见主会话的 `SessionSummaryContent`。后者订阅已挂载 Chat、目录及状态，并在当前作用域发起一次目录刷新；`overview / sources / subagents` 共用快照。 | 保留注册、默认显隐、会话隔离、reset/卸载、`src/chrome.js::viewRowPlan`、`src/client.js::Popover`。等待当前内容绑定的被动提示在 Seat 内改为留白；不改共享组件。 |
| 子智能体 | `selectSummarySubagents` 只读当前父目录，按 ID 去重。实时 `running`（包括 `false`）优先；无活动中的已完成轮次才是完成，外部/证据不足项保留未知。各组按有效 `updatedAt` 降序，再按目录顺序。实际概览顺序是完成 → 运行 → 未知；详情将点击的组放首位。`summaryAgentAvatar` 用 ID 哈希选五种 CSS 占位形状。 | 改概览顺序和共享头像，不改状态优先级、分组、展开预算、子会话地址或详情分组规则。 |
| 来源 | `collectSummaryChatFacts` 按消息序号处理已提交的 `user / steering`。普通文件的宿主 `FileAttachmentRef.name` 已清理为显示名，图片 `ImageAttachmentRef.name` 可选。当前首次 ID 胜出，可能丢掉后来保存的名字；无名时图片显示类型、普通文件显示 ID。网页只由成功且成对的根工具结果产生。 | 只改已存名称归一与显示，不改去重身份、浏览器链接或资料入口；重用 `src/image-annotations-integration.js::imageAnnotationIntegrationStripCarrier`，该纯函数已与摘要进入同一个 bundle，无须启动批注或查询图片数据。 |
| 输出与变更 | Outputs 只读 `presented`，用原始 `seq/index` 调用 `POST api/present.open`。Changes 选择最新有效公告，在可用权限下读取 `GET api/changes.summary`；区分缺失、不可用与真实零记录，保留宿主 `total`，用原始文件索引打开原生审阅。 | 只改可见条件。保持 `useSummaryChanges`、`decodeSummaryChanges`、`openSummaryChange`、`openSummaryOutput` 的校验、请求、权限与作废机制，不把 `produced` 写入 Outputs。 |
| 被动状态和焦点 | `summaryNotice` 用于概览、详情与 Seat；Changes 另有占位与裁剪提示。现有 `＋` 在空区也出现；来源 `＋` 只聚焦同会话输入框，输出 `＋` 只用 `whenDraftExists: 'keep'` 准备草稿。子智能体已有按键/行移除焦点回退；来源返回用同一 ref。 | 清除被动文案及空标题；仅保留可执行详情返回和操作反馈。补齐因分区消失引出的局部焦点缺口，原生输入框继续承担首次添加附件。 |
| 原版证据和构建 | [既有 Windows Summary 调查](2026-12-09-codex-session-summary-changes-implementation-plan.md)与本次 ASAR 核查：`27917.a4f79f283a.js::yP7T` 为按 ID 稳定选择的 28 组深浅 SVG，`608094.4dc17c2bd1.js::MIZk` 的聚合组为 16px。原版常规线程无来源会省略该区，无项目/强制显示有例外。[Beacon 的设计文档](https://codex-design.beacon.host/design.md)、[CSS](https://codex-design.beacon.host/codex-design.css)和[令牌](https://codex-design.beacon.host/tokens.json)是视觉参考；其账户头像不是子智能体资源。 | 摘要继续使用约 300px 浮层、28px 入口、30px 紧凑行和现有令牌；头像本地自绘，不读取外部资源。`scripts/build.mjs` 只作为现有构建入口，`summaryBrowser` 用已安装 DSH 的运行时加载实际生成的客户端 bundle。 |

## 3. Implementation Steps

### 批准后、Step 1 前

- [x] 在确认过的隔离执行工作树先核对分支、基线和依赖。若缺依赖，用 `npm ci` 安装锁定版本，不更新锁文件；执行初始 `npm run build`，先跑第 5 节的摘要/页头定向基线。真实夹具安装位置变化时只改环境变量，不改仓库配置。Windows Git Bash：

~~~bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSC_PLAYWRIGHT_PATH='C:/Users/guojl/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'
export DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
export DSC_BROWSER_CHANNEL=chrome
test -f "$DSH_ASAR" && test -d "$DSC_PLAYWRIGHT_PATH" && test -f "$DSH_BROWSER_EXECUTABLE"
~~~

### Step 1

**运行名单在上，完成计数在下。**

#### Target

`src/session-summary.js::SessionSummaryContent` 的概览 `subagents` 分支（`renderAgentList` / `renderAgentAggregate`）；`scripts/test-client.mjs::summary subagents aggregates completed agents and pages named rows`。

#### Current Behavior

概览先插完成按钮，再运行列表和展开按钮，最后未知按钮。完成按钮已有 1–4 个装饰头像加一段弱色 `{count} 完成`，组内排序和详情各有独立规则。

#### Change

- [x] **红测：** 在现有混合样例的三个分组都出来后，读取 region 的直接子元素。忽略标题，只取 `[role="list"]`、`.dsc-summary-agent-disclosure` 和 `[data-dsc-summary-agent-aggregate]`，断言顺序为 `['running-list', 'disclosure', 'completed', 'unknownStatus']`。

~~~js
assert.deepEqual(await agents.evaluate(region => [...region.children].flatMap(node => {
  if (node.matches('[role="list"]')) return ['running-list'];
  if (node.matches('.dsc-summary-agent-disclosure')) return ['disclosure'];
  const status = node.dataset.dscSummaryAgentAggregate;
  return status ? [status] : [];
})), ['running-list', 'disclosure', 'completed', 'unknownStatus']);
~~~

- [x] **最小实现：** 仅重排概览 `summarySection` 的三个 child；本步暂不删除其后的 coverage notice。

~~~js
renderAgentList(overviewAgents, overviewLimit, setOverviewLimit, agentListId + '-overview'),
renderAgentAggregate('completed'),
renderAgentAggregate('unknownStatus'),
~~~

- [x] 构建、跑绿测。保留完成行的单按钮、弱色数字文案、四头像上限与无逐名重复；详情仍先显示发生点击的分组。

#### Reason

这是视觉优先级问题，不应改写可证明的状态，也不能根据头像显示个数重算完成总数。

#### Risk

重排会改变 Tab 顺序；展开按钮须仍紧跟该名单，`aria-controls` 仍指向同一名单；不把详情的分组顺序与概览绑死。

#### Verification

红/绿：`node --test --test-name-pattern='summary subagents' scripts/test-client.mjs`。旧代码应因混合顺序失败；通过后保留 1/3/4/7 完成、六行不展开、第七行展开、每次最多 50、收起和实时状态/焦点的原断言。

### Step 2

**用稳定的本地插画替代方底几何占位。**

#### Target

`src/session-summary.js::summaryAgentAvatar`；`src/session-summary.css` 的 `.dsc-summary-agent-avatar` / `[data-variant]`；`scripts/test-client.mjs` 的聚合和实时状态用例。

#### Current Behavior

`hash % 5` 选择一个带统一圆角方底的 `span::after` 几何图形，名单和聚合共用此函数；图形大小是 16px。

#### Change

- [x] **红测：** 在完成计数样例检查 `count.locator('svg.dsc-summary-agent-avatar')` 数量等于 `Math.min(4, n)`，检查 `viewBox` 及 16px 尺寸、无头像子焦点。记录同一行首个头像的 `data-variant` 和 `path[d]`，切换 `document.body.dataset.dscColorScheme` 断言不变，恢复主题；实时用例保存 `r0` 的图案并在进入完成详情后比较。
- [x] 用 16×16、双层填充的本地自绘图案（风车、花瓣、扇叶、格纹、星形等）。将以下路径表与助手函数放在摘要现有头像渲染处；这些是图形结构，不取自原版 SVG。每个图案在 16px 深浅主题下检查辨识度。

~~~js
const SUMMARY_AGENT_GLYPHS = [
  ['M8 8V1.5C11.6 1.5 14.5 4.4 14.5 8ZM8 8v6.5A6.5 6.5 0 0 1 1.5 8Z',
   'M8 8H1.5A6.5 6.5 0 0 1 8 1.5ZM8 8h6.5A6.5 6.5 0 0 1 8 14.5Z'],
  ['M8 8C2.8 7.6 2.7 2.3 5.6 2.3 7.4 2.3 8 5.6 8 8Zm0 0c5.2.4 5.3 5.7 2.4 5.7C8.6 13.7 8 10.4 8 8Z',
   'M8 8c.4-5.2 5.7-5.3 5.7-2.4C13.7 7.4 10.4 8 8 8Zm0 0c-.4 5.2-5.7 5.3-5.7 2.4C2.3 8.6 5.6 8 8 8Z'],
  ['M2 12A6 6 0 0 1 8 6v6Zm7 0 4.8-4.8A6.8 6.8 0 0 1 15 12Z',
   'M8 12V2a10 10 0 0 1 6.2 2.1Z'],
  ['M2 2h5.5v5.5H2Zm6.5 6.5H14V14H8.5Z',
   'M8.5 2H14v5.5H8.5ZM2 8.5h5.5V14H2Z'],
  ['M8 1.5 9.8 6.2 14.5 8l-4.7 1.8L8 14.5 6.2 9.8 1.5 8l4.7-1.8Z',
   'M8 4.8 9.2 6.8 11.2 8 9.2 9.2 8 11.2 6.8 9.2 4.8 8 6.8 6.8Z']
];

function summaryAgentAvatar(id) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  const variant = hash % SUMMARY_AGENT_GLYPHS.length;
  const [ink, soft] = SUMMARY_AGENT_GLYPHS[variant];
  return h('svg', {
    key: id, className: 'dsc-summary-agent-avatar', 'data-variant': variant,
    width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true, focusable: 'false'
  }, h('path', { d: ink, fill: 'currentColor' }),
  h('path', { d: soft, fill: 'var(--dsc-summary-agent-soft)' }));
}
~~~

- [x] 样式保留 `.dsc-summary-agent-icon` 的 20px 槽和 `.dsc-summary-agent-avatars` 的 4px 间隔。删方底和伪元素规则；用当前宿主主题令牌着色，不增加独立主题状态。

~~~css
.dsc-summary-agent-avatar {
  --dsc-summary-agent-ink: var(--cx-text-2);
  --dsc-summary-agent-soft: color-mix(in srgb, var(--dsc-summary-agent-ink) 62%, var(--cx-popover-fill));
  display: block;
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--dsc-summary-agent-ink);
}
.dsc-summary-agent-avatar[data-variant="1"] { --dsc-summary-agent-ink: var(--cx-accent); }
.dsc-summary-agent-avatar[data-variant="2"] { --dsc-summary-agent-ink: var(--cx-reasoning-purple); }
.dsc-summary-agent-avatar[data-variant="3"] { --dsc-summary-agent-ink: var(--cx-warning); }
~~~

#### Reason

原版通过图案辨别身份，状态由行和文字表达。一个本地渲染入口可对齐这一点，不增加依赖或访问私有数据。

#### Risk

浅色细部可能难辨、窄窗可能挤压计数，配色也不能看成状态。保留完成计数的原有字重和弱色，不把草图或已找到原版资产当作验收通过。

#### Verification

红/绿：`node --test --test-name-pattern='summary subagents' scripts/test-client.mjs`。确认旧占位不满足 SVG 结构；绿测后检查同一 ID 在主题与状态切换前后保持结构、无图片网络请求；Step 5 按同缩放核对视觉。

### Step 3

**按已提交的附件名称显示来源。**

#### Target

`src/session-summary.js::collectSummaryChatFacts`、`SessionSummaryContent` 的 `sourceRows`；`locale/session-summary/{zh,en}.json`；`scripts/test-client.mjs` 的附件选择器与 Summary 浏览器夹具。

#### Current Behavior

`attachments.has(id)` 会跳过一切重复记录，无名图片显示「图片附件」，无名普通文件显示 ID。批注载体名可能包含技术后缀；概览与详情已共用 `sourceRows`。

#### Change

- [x] **红测：** 扩展 `summary takes durable attachments and settled root web sources…` 的 `nodes`，在 `anchorSeq=10`、`kind='steering'` 追加与 `i` 同 ID 的 `shot.__dsc_ia_01234567-89ab-4cde-8fab-0123456789ab__.png` 图片及与 `f` 同 ID 的 `ignored.txt`。断言 `Array.from(facts.attachments, ({ id, name }) => [id, name])` 为 `[['i', 'shot.png'], ['f', 'draft.txt']]`；在原用例最后另加一条始终缺名的记录，断言其 `name` 仍是 `undefined`。保留网页有效性、去重、截断和排除 pending/context 的断言。
- [x] 在现有消息和内容循环内用以下片段替换附件判断/保存逻辑，保留最初类型、排序与 key；不用 `fileName`、MIME、路径或 ID 猜名字。

~~~js
const id = block?.attachment?.attachmentId;
if ((block?.type !== 'file' && block?.type !== 'image') || !summaryText(id)) continue;
const rawName = block.attachment.name;
const displayName = summaryText(rawName) && block.type === 'image'
  ? imageAnnotationIntegrationStripCarrier(rawName) : rawName;
const name = summaryText(displayName) ? displayName : undefined;
const previous = attachments.get(id);
if (!previous) attachments.set(id, { id, type: block.type, name });
else if (!previous.name && name) attachments.set(id, { ...previous, name });
~~~

- [x] `sourceRows` 使用 `const name = row.name || t('unnamedAttachment');`，同一名称用于可见标签和完整 `title`。双语以 `unnamedAttachment: "未命名附件" / "Unnamed attachment"` 替换 `imageAttachment`；测试双语字典校验新 key。
- [x] 在 `summaryBrowser` 的 fixture 脚本加 `window.setSummaryNodes = nodes => { const chat = bindings.a.chat; chat.set({ ...chat.getSnapshot(), nodes: { values: () => nodes } }); };`，供浏览器测试提交四个来源：普通文件、有名批注图片、无名图片、额外普通文件。断言概览首三项和详情同名，行的 `title` 同文；Summary 找不到载体后缀、无名记录 ID 或「图片附件」。来源类型、预览预算和网页链接仍按原规则。

#### Reason

面板显示的身份应来自已保存的文件名；修补缺名时无需重读文件或依赖上传 UI/批注状态。

#### Risk

同字节不同提交名不能覆盖首次有效名；宿主可能已经把缺名文件保存为字面 `file`，那与真实同名文件不可区分，摘要尊重宿主持久字段。任何补拉历史或增加“原始名”字段均在本计划之外。

#### Verification

红/绿：`node --test --test-name-pattern='summary takes durable attachments|summary source names|summary inventory' scripts/test-client.mjs`。浏览器用例以 `summary source names` 开头。旧代码应无法补回 `i`、还原后缀或显示新的缺名标签；补名不产生额外行或请求。

### Step 4

**按内容显示四个分区，把被动状态与动作反馈分开。**

#### Target

`src/session-summary.js::SummaryChangesSection`、`SessionSummaryContent`、`summaryNotice`、`summaryPlus`、`SessionSummarySeat`；`locale/session-summary/{zh,en}.json`；`scripts/test-client.mjs` 的 Changes、Summary 空态/焦点和切换用例。复用 `src/style.css::.dsc-sr-only`，不改共享样式。

#### Current Behavior

Outputs 和 Sources 即使没有数据也带标题及「＋」；Changes 在加载、无权限、缺失或零记录时仍可能渲染；子智能体目录不可用时也可能留一节。`summaryNotice` 在各页可重复发 `role="status"`，另有裁剪提示和 `SessionSummarySeat` 的绑定提示。共享 `inputNotice` 目前只画在 Outputs 下，即使失败来自 Sources。

#### Change

- [x] **红测：** 新建 `summary renders only nonempty sections`。打开带默认 A 数据的浮层，再用 `setSummaryNodes([])`、`setSummaryAgents([])`、`announceSummaryChanges('a', 3, 41, true)` 清掉已显示数据（保留 `produced` 验证不算输出），不授权读取 Changes。断言浮层仍在、`aria-expanded` 仍为 `true`、四个 region 全无，无标题、占位和两个「＋」。增加部分历史的单分区状态表：依次仅保留有效 Changes、Outputs、Subagents 或 Sources；试验 Sources 只有合法搜索标记及 Changes `total > 0 && files.length === 0`。每次只出现对应 region，不出现「仅显示已加载的历史」。
  夹具顺序：A 设 `hasMore: true`，先清 Chat 节点和目录，保留默认 `report.md` 测仅 Outputs；再清交付、保持未授权测全空；随后仅放一条已结算 `web_search`（`sources: []`）测仅 Sources，清节点后再放一条可运行子智能体测仅 Subagents；最后清目录、授权并让 `changesResponse` 返回 `{ turn: 3, total: 7, files: [], added: 3, deleted: 1 }` 测仅 Changes。等待每个正向 region 出现后再断言其它 region 为空。
- [x] **同步方式：** 先等正向信号，再作不存在断言：夹具确认目标 Changes 请求被拦截/响应已收到并完成渲染、有效行出现、或被替换的旧行消失。全空与无绑定用浮层/触发器作为锚，验证空内容，不等已计划移除的提示，不靠固定延时。覆盖缺源目录、404、坏载荷、真零、加载、权限撤销与 stale 响应。
- [x] **Changes：** 保持 `useSummaryChanges` 与审阅类型订阅顺序。`SummaryChangesSection` 接收 `scope, panelRef` 作焦点回退，不再接收仅供旧占位用的 `coverage, announced`。所有 hooks 在早退前调用。替换占位分支为：

~~~js
if (!permission || permission.aborted || !request ||
    result?.state !== 'ready' || result.data.total === 0) return null;
~~~

  继续用 `data.total`、轮次和真实统计生成总计行。宿主裁剪时，用现有 `changesTruncated` 插值 `files.length / total`，同时放入总计行标签的 `title`（与轮次标签拼接）和同一行的 `h('span', { className: 'dsc-sr-only' }, truncation)`，不加独立提示行，不用 UI 三条预览长度替代 `files.length`。保留只读行、审阅按钮及原索引。只在 `feedback?.request === request` 时保留本次点击反馈；审阅类型不可用时保持只读，不新增被动说明。
- [x] **概览：** 用以下三个条件分别保护现有 `summarySection` 调用；条件不成立时连标题都不渲染。

~~~js
const hasOutputs = outputs.length > 0;
const hasSubagents = catalog !== 'unavailable' && subagents.length > 0;
const hasSources = sourceRows.length > 0 || search;
~~~

  沿用区内 `＋` 的原 composer 和可写门槛，首次添加来源仍走宿主 Composer。Sources 保持前三条加搜索标记，`sourceRows.length > 3 || search && sourceRows.length > 0` 才出现「查看全部」。移除 `summaryNotice`、概览/详情里的 `partialCatalog / truncatedWeb` 文案和 Seat 等待绑定的占位，让无 `display` 时 Popover 的内容为 `null`；不要动 `coverage`、`catalog`、`facts.webTruncated` 及数据和动作门槛。
- [x] **动作反馈：** 将 `inputNotice` 改为 `null | { section: 'outputs' | 'sources', key }`。输出草稿被阻止时记 `{ section: 'outputs', key: 'draftBlocked' }`；已有动作但交接输入框失败时记自身分区的 `unavailable`；成功时清除。在对应的可见分区中按 `inputNotice?.section === section` 渲染原 `.dsc-summary-notice[role="status"]`。保持输出按钮自己的 `opening/openError/openUnavailable`、变更审阅的 `changeReviewError/changeReviewUnavailable` 不变。
- [x] **详情与焦点：** 保留已打开详情的导航标题和「返回」；内容消失时不补占位、不自动切页。来源显式返回时先验证 `scope.isCurrent()`，尝试 `sourceNavigation.current ?? panelRef.current`；子智能体保留聚合 → 标题 → 面板的回退顺序。对本步可能消失的 Changes 审阅按钮、Outputs 按钮、Sources 链接、详情「查看全部」及两个「＋」，沿用 `rememberAgentFocus` 的 ref 解绑判断，仅在摘要私有组件内复用以下 hook：

~~~js
function useSummaryRemovedControlFocus(scope, panelRef) {
  const removed = useRef(null);
  useLayoutEffect(() => {
    const node = removed.current;
    removed.current = null;
    if (node && !node.isConnected && document.activeElement === document.body && scope.isCurrent()) {
      panelRef.current?.focus({ preventScroll: true });
    }
  });
  return navigationRef => {
    let current;
    return node => {
      if (!node && current && current === document.activeElement) removed.current = current;
      current = node;
      if (navigationRef) navigationRef.current = node;
    };
  };
}
~~~

  在 `SessionSummaryContent` 的来源导航 layout effect **之后**调用此 hook，让显式导航优先；「查看全部」与来源详情「返回」的 callback ref 同步现有 `sourceNavigation`。`summaryPlus` 可接收一个可选的 `ref` 参数，交给原按钮即可。在 `SummaryChangesSection` 也独立调用，覆盖仅审阅注册表变化、父组件未渲染的情况。只有当前作用域的原聚焦节点移除、焦点已落到 body 才回退；不抢 View、编辑器或已获得焦点的外部控件。
- [x] **清理旧预期：** 从双语移除不再引用的 `loading`、`partialHistory`、`partialCatalog`、`truncatedWeb`、`emptyChanges`、`emptyOutputs`、`emptySubagents`、`emptySources`、`changesMissing`。保留 `unavailable`（主动输入交接失败）、裁剪和动作键。同步 `summary inventory` 的 locale 断言。更新 `summary changes stays separate…`、`handles missing…`、`abandons delayed…`、`summary toggle aborts…`、`summary follows only the visible session…`、两项 `summary subagents` 用例中依赖旧占位/零记录的断言，保留状态分类、请求数量、作废和坐标断言。增加 Sources 详情条目消失后仍可返回、返回入口消失则聚焦面板、外部焦点不被抢走的断言。模拟 Sources 交接失败，确认只有 Sources 显示反馈；同理核对 Outputs 与 Changes。

#### Reason

分区是否可见取决于可显示的业务内容，不取决于后端暂态或不完整覆盖。主动操作后的反馈以及详情返回是有用内容，不能与占位一并移除。

#### Risk

易把不可用误当零、遗漏仅有搜索标记的来源、隐藏 `total > 0` 的裁剪记录或在权限撤销后残留旧轮。分区消失会带来焦点、详情返回及首次添加入口的变化；须通过测试覆盖，不为填空增加读取或劫持 View 的 Escape。

#### Verification

红/绿：`node --test --test-name-pattern='summary|viewRowPlan' scripts/test-client.mjs scripts/test-header-tabs.mjs`。旧实现应因冗余区/提示或焦点失败；通过后确认原请求数量与原索引，A/B、同绑定 reset、迟到响应、权限撤销、关闭/重开均不跨作用域。全空面板键盘打开可聚焦，Escape 回到入口但不改固定态，手动返回不发起额外请求。用 diff 复核 `summaryHistoryCoverage`、`summaryCatalogCoverage`、`useSummaryChanges` 未改。

### Step 5

**生成 bundle、运行全量回归并核对 Windows 视觉。**

#### Target

`scripts/build.mjs`（只运行），生成 `lib/client.js`；运行 `scripts/test-client.mjs`、`scripts/test-header-tabs.mjs` 和 `package.json` 已有脚本；更新本文的实际记录。

#### Current Behavior

浏览器与 VM 夹具消费生成产物，源码变化不重建会测到旧行为。仓库脚本只有 `build` 和 `test`，没有独立 lint 或 typecheck。历史上 Markdown 流式动画用例有并发时序失败，不能把历史结果当本次验证。

#### Change

- [x] **Step 1–4 通过后：** 运行以下命令并记录结果；用实际 diff 确认生成差异只来自本次摘要源码、样式和双语，其他构建产物应无差异。

~~~bash
npm run build
node --test --test-name-pattern='summary|viewRowPlan' scripts/test-client.mjs scripts/test-header-tabs.mjs
npm test
node --check src/session-summary.js
node --check scripts/test-client.mjs
node --check lib/client.js
node -e "const fs=require('node:fs'); for(const x of ['zh','en']) JSON.parse(fs.readFileSync('locale/session-summary/'+x+'.json','utf8'))"
git diff --check
git status --short
~~~

- [ ] **视觉：** 在同语言、主题、可用宽度、系统缩放下对照 Windows Codex 参考和插件。优先核对空浮层、完成计数行和六行溢出，再检查 28px 入口、约 300 CSS px 浮层、16px 头像、弱色计数、焦点和短窄窗滚动/Composer 避让。记录原版无项目例外、路由差异和自绘素材差异。实机不可用则记为未覆盖，不用浏览器夹具替代实机结果。
- [x] **收尾：** 对照实际 diff 核准第 4 节及 `Execution Log`。全量失败时，在同环境用同一条失败用例复核干净基线；区分既有时序波动与本次回归，不改无关用例以求通过。

#### Reason

测试要覆盖发布时实际装载的 bundle 和与原生 View、右栏、Composer 共用布局的情况，不能只凭源码或历史结果宣告完成。

#### Risk

在脏工作树构建会覆盖无关发布更改；缺少 ASAR 或浏览器会导致关键用例跳过。若出现额外生成差异、基线变化影响步骤或范围外改动需求，停止并写 `Plan Adjustment`。

#### Verification

Build、Node 语法、JSON、diff 检查应退出 0；匹配摘要/页头的浏览器用例必须实际运行且无失败（过滤未匹配用例不视为环境跳过）。报告全量通过/失败/跳过数和原因。Lint 和 Typecheck 无独立脚本，如实标为不适用；语法检查不代替它们。

## 4. Changed Files Tracking

根据集成候选相对主分支的实际差异整理，不包含既有发布改动或已并入主分支的 Composer 改动。

| File | Action | Change |
| ---- | ------ | ------ |
| docs/plans/2026-12-09-codex-session-summary-refinements-implementation-plan.md | Add | 实施计划及实际执行与验证记录。 |
| lib/client.js | Modify | 由构建生成，嵌入本次摘要 JS、CSS 和双语资源。 |
| locale/session-summary/en.json | Modify | 提供英文缺名标签，移除不再呈现的被动占位。 |
| locale/session-summary/zh.json | Modify | 提供中文缺名标签，移除不再呈现的被动占位。 |
| scripts/test-client.mjs | Modify | 用真实客户端产物验证排序、头像、名称、空态、动作反馈和焦点；保留请求契约断言。 |
| src/session-summary.css | Modify | 用宿主主题令牌为 16px 双层头像着色，移除旧方底占位。 |
| src/session-summary.js | Modify | 重排运行名单，渲染本地头像和保存的名称，按有效内容展示分区，保留动作、详情返回和焦点。 |

## 5. Verification Checklist

- [x] **主流程：** 运行 → 完成 → 未知；六行预览、展开/收起、完整完成计数；同 ID 图案在深浅主题和状态变化时稳定。普通文件、有名图片、带批注图片、缺名和补名在概览与详情一致。
- [x] **主流程：** 四个分区分别作为唯一非空区，再测全空；没有空标题、假行和「仅显示已加载的历史」。有效 Changes 与 Outputs 可并存，按原审阅索引和原交付坐标打开。
- [x] **关联流程：** 详情返回、Tab/Shift+Tab、Enter/Space、Escape、面板外焦点；原生 View、右栏审阅、Composer 首次添加入口仍在（未在实机提交附件）；「＋」不改已有草稿、不发送。面板重新定位无额外订阅。
- [x] **边界：** 1/3/4/7+ 完成、大名单、长名、仅搜索标记、裁剪但无预览行、404/坏载荷/真零、部分历史、权限撤销、无绑定、迟到响应、切换/reset/卸载；无额外请求或旧会话数据。
- [x] **Test：** `node --test --test-name-pattern='summary|viewRowPlan' scripts/test-client.mjs scripts/test-header-tabs.mjs`；各步红/绿；`npm test`。审查修正后的最终定向 30/0/0、全量 498/0/0，均退出 0。
- [x] **Build：** `npm run build`；产物与源码一致，单独的摘要宿主产物和清单不变。
- [x] **Lint：** 无独立 lint 脚本；不适用；另行通过 `git diff --check`、JS 语法和双语 JSON 解析。
- [x] **Typecheck：** 无独立 typecheck 脚本；不适用；已复核 `attachment.name`、`AbortSignal`、`changes.result` 和焦点 ref 契约。
- [ ] **视觉：** 同状态、语言、主题、宽度和 Windows DPR 的参考对照；另验短窄窗与减弱动效，注明实机未覆盖及像素差异。

## Plan Adjustment

### 主分支本地版本差异（已确认）

- **原计划：** 在从 `main` 新建的隔离工作树构建，避免覆盖主工作树的发布改动。
- **新发现：** 本地 `main` 的 `lib/client.js` 存在未提交的 `PLUGIN_VERSION = "0.5.7"` 差异；只读 Git 预检确认变动同一产物的合并会被拒绝。
- **为什么需要调整：** 摘要变更必须携带重新生成的产物合并，且不能夹带发布改动。
- **新增修改范围：** 不增加代码文件。合并前仅备份并临时移开该产物的既有差异（本文原未跟踪副本单独备份），验证候选提交后本地合并，再恢复并核对原版本差异；不改其余本地文件、不提交发布改动。

### 长批注图片名被宿主裁剪（已确认并完成）

- **原计划：** Step 3 对图片名调用已有载体解析器，再统一供概览与详情显示。
- **新发现：** DSH 0.2.2-rc.5 的附件存储会将规范化后的名称裁到 255 个 UTF-16 码元。带扩展名的 214 字符样例加入批注载体后长 262 字符；宿主存下的 255 字符只含部分 UUID，现有解析器不匹配。审查已在真实客户端产物的 Chrome 夹具复现：两个视图的文本及 title 均带技术后缀。
- **为什么需要调整：** 仅处理完整载体无法满足 Step 3 的不外露承诺；已丢失的扩展名不能从持久字段还原。
- **实际修改范围与验证：** 完整载体仍走现有解析器；对达到宿主裁剪上限的图片名，只有完整标记和可确认的 UUID v4 前缀才剥离。保留可恢复的名称，不猜测扩展名；普通文件、非上限长度及相似但不可确认的名字保持原样。只改摘要 JS、客户端测试和生成 bundle；不改宿主、批注发送或共享解析器。

执行中若发现影响范围扩大、原计划不准确或须修改额外文件，记录 **原计划 / 新发现 / 为什么需要调整 / 新增修改范围及验证**，立即暂停，等待重新批准。

## Execution Log

从 `main@94da331` 建立独立工作树。锁定依赖安装、初始构建和真实 DSH ASAR + Chrome 摘要/页头基线验证通过（26 通过，0 失败，0 跳过）。

### Step 1 Completed

- **Modified:** `src/session-summary.js`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes:** 概览按运行名单及展开、完成聚合、未知聚合排列。
- **Reason:** 优先显示运行状态，不改状态归类和详情分组顺序。
- **Verification:** `summary subagents` 红测捕获旧顺序；构建后 2 通过，0 失败，0 跳过。

### Step 2 Completed

- **Modified:** `src/session-summary.js`、`src/session-summary.css`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes:** 改用按子智能体 ID 选取的 16px 本地双色 SVG；完成行仍最多四个装饰头像，显示实际总数。
- **Reason:** 主题和状态变化不改变身份图案，不分发原版资产。
- **Verification:** 旧占位未通过 SVG 断言；构建后 `summary subagents` 2 通过，0 失败，0 跳过，覆盖尺寸、主题和状态变化。

### Step 3 Completed

- **Modified:** `src/session-summary.js`、两份 Summary locale、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes:** 使用已保存名称；同 ID 可补缺但不覆盖首个有效名；沿用现有解析器清除完整的图片批注传输后缀；真正缺名才用双语缺名标签。
- **Reason:** 预览与详情一致，不把类型或存储 ID 当成文件名，不补读文件或历史。
- **Verification:** 三项来源与双语定向在旧产物上按预期失败；构建后 3 通过，0 失败，0 跳过。

### Step 4 Completed

- **Modified:** `src/session-summary.js`、两份 Summary locale、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes:** 按有效内容隐藏空区和被动占位；保留总计、主动反馈、详情返回及所属面板的焦点回退。
- **Reason:** 无数据不补空行，不影响同会话的交付、审阅和输入框操作。
- **Verification:** 旧产物定向 20 通过、9 个预期失败；重新构建后摘要与页头定向 29 通过、0 失败、0 跳过。

### Step 5 Completed

- **Modified:** 本计划；重新构建并验证 `lib/client.js`。
- **Changes:** 执行全量回归、视觉检查和实际文件核对。执行期间 `main` 并入 Composer 改动 `839c6d2`；摘要提交接到该基线后仍仅包含白名单内的改动，重建没有额外差异。
- **Reason:** 验证实际将合并的客户端产物，不把独立工作树的结果当成集成结果。
- **Verification:** 真实 DSH 0.2.2-rc.5 ASAR + Chrome：`npm run build`、摘要/页头定向 29/29、初始全量 495/495、集成候选 `7763c98` 全量 497/497，全部退出 0，无跳过。JS 语法、双语 JSON 解析和 Git diff 检查通过。没有独立 Lint/Typecheck 脚本。
- **Windows Electron 实测：** 隔离配置、本地合成会话，浅色 1280×820、DPR 1。28×28 CSS px 入口、300 CSS px 面板；全空仅留 18px 外框，无区域或文案；Enter 开关、Escape 回入口而不取消固定。明确交付 `existing.txt` 后只有输出区；原生添加文件入口仍在。
- **视觉覆盖：** Chrome 夹具在 870×660 浅色、DPR 1 核对空态、7 完成/4 头像以及 7 运行/6 预览和溢出；290×310 深色、DPR 1.25、减弱动效下有纵向滚动、无横向溢出。参考原版 Windows 资源和度量；未在两款桌面应用中用相同子智能体与来源数据做逐像素对照，也未在实机提交附件。自绘头像、详情路由与原版的区别是预期行为。

### 合并前审查补验

- **Modified:** `src/session-summary.js`、`scripts/test-client.mjs`、`lib/client.js` 和本计划。
- **Changes:** 截断但可确认的批注图片名，在概览与详情的可见标签及完整 `title` 使用相同的可恢复部分。
- **Reason:** 附件存储的 255 个 UTF-16 码元限制可能裁掉 UUID 尾部或整个扩展名；摘要不补读、不猜测。
- **Verification:** 新用例在旧 bundle 上复现两个视图外露；重建后名称定向 2/2，摘要/页头定向 30/30，全量 `npm test` 498/498，最终均为 0 失败、0 跳过。JS 语法、双语 JSON 和 Git diff 检查通过。
