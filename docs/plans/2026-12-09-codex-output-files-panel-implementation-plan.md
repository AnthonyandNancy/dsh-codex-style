# Implementation Plan

- **主题：** 将 DSH 对话轮次末尾的产出文件区按图二还原为 Codex 桌面端的「网站」卡和「已编辑文件」卡。
- **状态：** `codex/output-files-panel` 独立工作树已完成 Step 1；停在 Step 2 的宿主源码门禁。
- **基线：** 插件 `codex/codex-design-five-fixes` @ `8f9253b`（原调查基线 `c43fc45`）；安装版 DSH `0.2.2-rc.5`；本机 Codex 应用包 `26.1120.50957`。除明确标注为「宿主」的路径外，均相对内层插件 Git 仓库。
- **执行方式：** 获批后使用 Superpowers `executing-plans` 和 `test-driven-development`，逐步执行、先验失败再验通过。本文的代码示例是执行指引，不是已写入源码的实现。
- **技术栈：** React `h` / hooks、Cordis、DSH session 槽、作用域 CSS、Node.js ≥20、`node:test`、Playwright；宿主侧沿用现有 TypeScript / Vitest。

## 1. Goal

- **目标：** 图二有网站和改动时，网站卡在上、变更卡在下；两张卡分别使用原版的图标、字级、描边和动作布局。变更卡默认显示三条文件行，剩余条数真实可展开。路径区分目录和文件名，增删数右侧对齐。单文件和独立交付仍各有正确样式与操作。
- **不包含：** 不重写工作区变更记录、会话事件、摘要／diff 缓存、右栏、原生文件菜单或 HTML 预览器。不对普通改动中的 HTML 自行发明交付卡，不解析收尾文字来生成路径，不把本地文件当发布网站。不改全局主题、聊天菜单或输入区，不创建新撤销 API 或前端补丁执行方式，不编辑已安装的 `app.asar`，不捆绑原版应用资产或整套参考 CSS。
- **成功标准：** 同一语言、主题、有效内容宽度、系统缩放和卡片状态下，与图二对照卡边、约 10px 卡间距、40×40 图标底块、约 64–65px 卡头、约 36px 桌面文件行、对齐和悬停／焦点；以原版同尺度实测校准，不用异宽裁片做全图差分。`查看变更`、逐行 review、折叠、授权的网页预览和现有原生动作可用。在宿主有等价能力的场景，`撤销`／`重应用`必须是真动作。现装 rc.5 只能验兼容样式和既有动作；缺呈现入口或撤销能力时，分别记录阻塞，不能把局部通过报为一比一完成。

## 2. Current Understanding

| 环节 | 当前实现与影响 |
| --- | --- |
| 入口 | 宿主 `packages/client/ui-chat/src/client/chat/TurnTailNodeView.tsx:43–64` 在正文和消息操作栏之间调用 `conversation.chat.turnTail`。`packages/client/ui-deliverables/src/client/index.ts:64–83` 用 ID `@deepseek-ai/dsh-client-ui-deliverables` 注册 `DeliverablesTail`，拥有子槽 `deliverables.file.actions`。 |
| 改动 | `dsh-workspace-changes` 捕获轮次前后工作区差异，发出 `workspace/changes`。`turn-deliverables.ts` 投影最新事件 `seq`，`Deliverables.tsx:74–98` 从 `turn.data.get('deliverables')` 派生，用 `sessionId + seq` 读取宿主摘要；开发工具关闭、无摘要、空摘要或摘要过期时不显示改动卡。 |
| 展开 / 预览 | `ChangedFiles.tsx:17–120` 持有本轮展开状态：默认四行，单文件只有头部。卡头打开索引 0，文件行打开摘要原始索引，进入同一轮 `changes-review`。悬停 500ms 才加载 diff，浮层与 review 共用缓存。 |
| 交付 / 动作 | 成功的 `present` 产生 `deliverables/presented`。投影按路径保留最后一次声明及 `seq/index`。`PresentedFileCard.tsx` 的卡面调用 `openFile(path)`；其原生应用、菜单、定位由宿主已绑定的 `deliverables.file.actions` 提供。`PresentRow`、正文文件链接和插件 `src/session-summary.js` 是各自独立的消费者；改卡片不改这三条链路。 |
| 网站预览 | `dsh-client-ui-sidebar-documentpreview` 已注册 `.html/.htm` 右栏预览；现有 `remote.workspaceFiles.readBytes` 支持会话寻址、授权、范围读取及 AbortSignal。DSH 的 `present` 数据只有路径和说明，没有 Codex 的 `website` 资源实体；原版从实际网页目标和元数据渲染网站卡，普通改动中的 HTML 文件不是同义项。 |
| 样式 | 插件 `src/client.js::apply` 注入由 `scripts/build.mjs` 聚合的 CSS，并写入／清理 `body[data-dsh-codex-style]`。`[data-slot="conversation.chat.turnTail"]`、`[data-changed-files]`、`[data-presented-files-row]`、`[data-presented-file]` 可定位卡片，不依赖当前编译哈希。`assets/tokens.css` 已有系统字体、圆角、深浅色面、焦点、增删计数语义色。 |
| 参考 | 用户图二为验收图，[设计站 Cards](https://codex-design.beacon.host/?utm_source=chatgpt.com#cards) 为度量和令牌参考。其 `.cdx-diff-card` 对应下方变更卡，不是上方网站卡；本机原版的资源组件和 `codex.unifiedDiff` 实现确认两卡独立、多文件默认三行。复用已有图标管线，参考素材足以度量，自绘缺失通用字形，不使用 Firefox 登录会话。 |

**已确认的接口限制。** 同 ID 替换不能照搬 `src/queue.js`：重复声明原生动作子槽会冲突；不声明就没有 `renderSlot` 调用权。发行版也未导出可让插件直接拼装的 `DeliverablesTail` / `FileDiff`。选用宿主原条目声明的一个可选会话 HOC 子槽；原义的 `children` 是原生视图，无注册时直接回退。rc.5 的公开 HOC 机制支持层错误时回到内层内容；不需要修改 SlotRegistry、DOM 重排、代点击或复制私有组件。

**执行前置。** 当前可读的安装归档只用来核对 rc.5 运行行为；本地 `dsh-ref-0.2.2` 源码核实为 `0.2.2-rc.1`，不当作本次宿主改动目标。Step 2 须先有明确授权且与 rc.5 插槽、事件和预览合同匹配的可构建宿主源码及测试基线；未确认则获批后也只执行 Step 1，停在 Step 2，记录受阻原因，不自行改安装包、参考仓或获取另一个版本充数。已审核的 rc.5 路径未发现按轮次应用补丁的公开撤销能力，这不是前端样式可以补齐的差异。

## 3. Implementation Steps

**执行纪律：** 收到明确批准后才进入 Coding；先从内层仓库复查 `git status --short --branch`、`git log -1 --oneline` 及源仓指引。只改下列步骤列明的文件和组件，沿用现有代码风格，不做额外重构、不提前抽象、不改变现有状态归属。每步验证结束后追加 `Execution Log`；本轮 Coding 停止时再按实际差异统一更新第 4 节，不逐文件登记。方案与事实不符、影响扩大或需要额外文件时，先记录 `Plan Adjustment` 并暂停等待批准，不先改后报。无单独授权不提交、合并或发布。

### Step 1

#### Target

插件 `src/style.css` 的轮次尾部样式；`scripts/test-client.mjs::loadClientExports` 新增的 `deliverables: native skin stays in the turn tail` 用例；`lib/client.js` 由 `npm run build` 更新。`assets/tokens.css` 只复用、不修改；新增图标留给实际消费它的 Step 3。

#### Current Behavior

原生改动卡头和交付卡为约 60px，图标底块已是 40px；列表、统计和图标由宿主 CSS Module 控制。现有插件没有针对这两个卡面锚点的规则。当前 rc.5 在缺少呈现入口时仍须正常显示原生结构和默认四行。

#### Change

- [x] 先在测试中通过原有 VM 夹具导出实际发行 CSS，跑定向用例。旧版应报缺少作用域规则，不能因读取路径或依赖失败形成假红。

~~~js
test('deliverables: native skin stays in the turn tail', async () => {
  const { CSS_TEXT } = await loadClientExports('CSS_TEXT');
  const tail = 'body[data-dsh-codex-style] [data-slot="conversation.chat.turnTail"] ';
  for (const marker of ['data-changed-files', 'data-presented-file']) {
    const selector = tail + '[' + marker + '] {';
    const start = CSS_TEXT.indexOf(selector);
    assert.notEqual(start, -1, 'missing scoped output card: ' + marker);
    const rule = CSS_TEXT.slice(start, CSS_TEXT.indexOf('}', start));
    assert.match(rule, /border-radius:\s*var\(--cx-radius-xl\)/);
  }
});
~~~

- [x] 按以下局部规则对齐背景、细描边、边角和原生交付卡外高。保留宿主 hover 的使用位置及菜单／焦点样式；`--changes-fill` 和 `--deliverable-fill` 只覆盖 rc.5 卡面已消费的局部变量，不把它们当跨版本 DOM 合同。

~~~css
body[data-dsh-codex-style] [data-slot="conversation.chat.turnTail"] [data-changed-files] {
  --changes-fill: var(--cx-surface);
  --changes-hover: color-mix(in srgb, var(--cx-surface), var(--cx-text) 3%);
  background: var(--cx-surface);
  border: 1px solid var(--cx-border-l2);
  border-radius: var(--cx-radius-xl);
}
body[data-dsh-codex-style] [data-slot="conversation.chat.turnTail"] [data-presented-file] {
  --deliverable-fill: var(--cx-surface);
  --deliverable-hover: color-mix(in srgb, var(--cx-surface), var(--cx-text) 3%);
  min-block-size: 64px;
  border: 1px solid var(--cx-border-l2);
  border-radius: var(--cx-radius-xl);
}
~~~

- [x] 重建并通过定向测试；用已安装 rc.5 的原生渲染包在隔离浏览器夹具对照深浅主题（覆盖范围见执行记录）。无稳定后代锚点的统计列、按钮布局、灰蓝图标差异留到 Step 3。不加哈希选择器或 CSS 假折叠，不调整整个 `[data-turn-tail]` 的间距。

#### Reason

先交付可验证、可随样式卸载的改进；这一步不受宿主改版阻塞，不触及数据或交互，亦不宣称结构还原。

#### Risk

局部背景可能影响单文件描边对比或卡面聚焦观感。保证原生按钮与应用菜单没有被遮盖；卸载插件应恢复原生卡，相邻正文、右栏、别的槽无变化。

#### Verification

`npm run build` 后运行 `node --test --test-name-pattern="^deliverables: native skin" scripts/test-client.mjs`，预期用例通过；在宿主中点击卡头、文件行、交付卡、菜单以及定位，确认目标和原版插件停用前一致。验证未启用样式时无卡面选择器命中、rc.5 多文件仍是原生四行。

### Step 2

#### Target

**宿主源码，需先解除执行前置：**

- `packages/client/ui-deliverables/src/client/index.ts::apply` 的原生尾部注册及注入。
- `packages/client/ui-deliverables/src/client/Deliverables.tsx::DeliverablesTail / Deliverables`。
- `packages/client/ui-deliverables/src/client/ChangedFiles.tsx::ChangedFiles / ChangedFilePreview`。
- `packages/client/ui-deliverables/src/client/PresentedFileCard.tsx::PresentedFileCard`。
- `packages/client/ui-deliverables/tests/deliverables.client.spec.tsx`，追加真实 SlotRegistry 下的呈现器回退及动作透传测试。相邻 hover、原生交付、review 测试只运行，不改。

#### Current Behavior

原生尾部条目同时选择数据、持有交付展开状态，并输出固定顺序的变更/交付。`ChangedFiles` 内部直接返回卡头和文件行。没有给插件改卡片结构、排序和默认折叠行数的公开入口，且授权子槽只能从其拥有者绑定调用。

#### Change

- [ ] 先用 `deliverables.client.spec.tsx` 的真实会话作用域／SlotRegistry 夹具写红测：追加一层测试呈现器，把站点、变更、普通交付分别渲染；以一份显式 HTML、一个普通交付和五条变更为输入，断言三行、首个剩余文件仍用原始索引 3、站点及普通交付使用各自原始 `seq/index`，且卸载层恢复原生四行和原生动作。再覆盖呈现层抛错只回退当前 occurrence、不移除其他轮次。
- [ ] 只在原生注册的 `children` 增加 `'deliverables.turnTail.presentation': { kind: 'hoc', scope: 'session' }`；在 `Deliverables.tsx` 声明 `SlotMap` 的此项、把它纳入原条目的 `PropsRenderSlots`。HOC `children` 传原生 JSX；原生 `deliverables.file.actions` 保留在同一父条目，不重声明、不透传通用 `renderSlot`：

~~~tsx
const native = <>{renderChanges()}{renderPresented()}</>
return renderSlot('deliverables.turnTail.presentation', {
  presentationVersion: 1, renderChanges, renderWebsite, renderPresented,
}, { children: native })
~~~

- [ ] 合同里的几个 render 函数都是在原生条目中构造元素的普通闭包，**不在回调内直接调用 hooks**，也不把事件坐标换成视觉索引。接口保持为这个面板所需：

~~~ts
type ReviewTrigger = Pick<ButtonHTMLAttributes<HTMLButtonElement>,
  'type' | 'onClick' | 'aria-label' | 'aria-describedby'>
type StatView =
  | { kind: 'lines'; added: string; deleted: string }
  | { kind: 'label'; label: string }
type ReviewTarget = {
  button: ReviewTrigger
  withPreview: (anchor: ReactElement) => ReactNode
}
type ChangesView = {
  title: string
  summary: StatView
  header: ReviewTarget
  rows: readonly (ReviewTarget & { index: number; display: string; stat: StatView })[]
  fold: null | { expanded: boolean; remaining: number; toggle: () => void }
}
type ChangesPresentation = { collapsedRows: 3; render: (view: ChangesView) => ReactNode }
type WebsiteView = {
  name: string
  previewButton: ComponentProps<'button'>
  actions: ReactNode
  phaseNotice: ReactNode
  readMetadata: (signal: AbortSignal) => Promise<{
    title?: string
    favicon?: { data: Uint8Array; mediaType: 'image/png' | 'image/x-icon' }
  }>
}
type DeliverablesPresentationOwner = {
  presentationVersion: 1
  renderChanges: (presentation?: ChangesPresentation) => ReactElement | null
  renderWebsite: (render: (view: WebsiteView) => ReactNode) => ReactElement | null
  renderPresented: (options?: { omitWebsite: true }) => ReactNode
}
~~~

- [ ] `ChangedFiles` 保留自己的 `expanded`、id、卡片根节点及其 ref 和 `ChangedFilePreview`；呈现器只替换根节点的内容，根节点仍是悬停预览宽度的测量锚点。不在根节点和呈现器内容上各画一次边框。有呈现器时以三行切片，无则 `COLLAPSED_ROWS = 4`；单文件依旧不画列表。分配索引后再切片；沿用 `openReview(0/index)`、原完整路径描述和带原序号的 `HoverCard`。`withPreview` 对多文件头直接返回 anchor；对单文件头／文件行用原有 500ms 浮层和隐藏完整路径描述组装。`StatView` 由已本地化的增删数字、二进制或过大状态构造，原生分支的字面、列表和 DOM 不变。
- [ ] `Deliverables` 仅从去重后的成功 `present` 记录选择唯一可按本地 `.html/.htm` 预览的候选。无候选、只有改动 HTML、外部 URL 或多个候选时保留原生交付，不自行挑选入口。`renderWebsite(render)` 返回以原 `seq:index` 为 key 的 `PresentedFileCard`，仅将卡面替换为呈现器，传原来的 `openFile`、右键触发属性、进度／错误提示及动作节点。`renderPresented({ omitWebsite: true })` 只排除同一候选，再按剩余交付重新计算原生单／多列及四项上限；零项不画空网格，有原生宿主错误提示时仍可重试。默认 `renderPresented()` 不排除任何项。
- [ ] 元数据只通过绑定当前会话与该候选的回调读取。使用 `ctx.remote.workspaceFiles.readBytes(sessionId, path, { range: { offset: 0, length: 16384 } }, signal)`，只在网站卡挂载时调用；成功结果用 `TextDecoder` 和未挂入页面的 inert template 取 `<title>`（压缩空白并截至 128 字符）。只接收同文件基准下的相对 PNG/ICO favicon，走 `baseFile` 的宿主授权解析、同大小上限，并核对文件签名和读取完整性；不请求外链、data URL 或内嵌 SVG，不执行文档。失败结果返回已取得的字段或空对象，由视图正常回退；取消不回写 UI。预览仍由原 `openFile`，不自建 iframe。若匹配的工作树没有同合同读取或须新增清单依赖／改动其它路径，在该处走调整审批，不能增写私有查询路由。

#### Reason

唯一追加的是卡面呈现入口；事件、摘要、完整路径、懒加载、子槽授权和操作继续由宿主掌握。HOC 没有消费者时原生 `children` 直接生效，避免以同 ID 替换导致原生菜单和第三方文件动作消失。

#### Risk

主要风险是子槽归属、默认回退、展开状态和交付标识串轮。对好五条测试文件的不同索引、同路径重复交付和切换会话；不要把 `renderSlot` 整体授权给插件，不替换摘要管理器，不新增持久化。宿主新增公开声明若触发额外目录、生成器或对外文档门禁，按 `Plan Adjustment` 停步。

#### Verification

仅在确认匹配的宿主源码后，在其根目录运行 `pnpm exec vitest run packages/client/ui-deliverables/tests/deliverables.client.spec.tsx packages/client/ui-deliverables/tests/changed-files-hover.client.spec.tsx packages/client/ui-deliverables/tests/presented-file-card.client.spec.tsx packages/client/ui-deliverables/tests/review-tab.client.spec.tsx`。红测必须是呈现入口／行为缺失，绿测覆盖未装层、不匹配层、卸载、层抛错、无桌面操作及元数据拒绝；原生 Review、悬停测试应不退化。执行匹配仓的 `pnpm run build`、`pnpm run lint`、`pnpm run typecheck`，确认可用宿主测试产物，不替换用户已安装应用。

### Step 3

#### Target

插件 `src/deliverables.js::mountCodexDeliverables / CodexDeliverables / CodexChangesContents / CodexWebsiteCard`（新增）；`src/client.js::apply`、`src/style.css`、`scripts/build.mjs`；新增 `locale/deliverables/en.json` 和 `locale/deliverables/zh.json`；`assets/icons.json`、`scripts/test-icon-assets.mjs`、`scripts/test-client.mjs`；生成的 `lib/client.js`。

#### Current Behavior

插件没有产出卡呈现器，也不注册该子槽。Step 1 的作用域样式只能改变相容宿主的卡面；原生视图的顺序、光标命中、四行上限和动作树不变。

#### Change

- [ ] 先在 `scripts/test-client.mjs` 增加 `deliverables: explicit website and three-row review preserve host actions` 与兼容／卸载用例。沿用 `queueFixture` 的 ASAR reader、真实 React/SlotRegistry 和浏览器入口，装载实际宿主尾部条目与插件 bundle；只替换 fixture 的摘要、文件／应用回调和域名请求，不把产品卡或槽位逻辑抄进夹具。匹配宿主用五条改动及带 `<title>测试网站</title>` 的显式 HTML 交付。核心断言：

~~~js
const panel = page.locator('[data-dsc-deliverables]');
const site = panel.locator('[data-dsc-deliverable-website]');
const changes = panel.locator('[data-dsc-deliverable-changes]');
const rows = changes.locator('[data-dsc-deliverable-row]');
assert.equal(await rows.count(), 3);
assert.ok((await site.boundingBox()).y < (await changes.boundingBox()).y);
await site.getByText('测试网站', { exact: true }).waitFor();
await changes.getByRole('button', { name: '查看变更', exact: true }).click();
await changes.getByRole('button', { name: '再显示 2 个文件', exact: true }).press('Space');
assert.equal(await rows.count(), 5);
await rows.nth(3).click();
assert.deepEqual(await page.evaluate(() => window.deliverablesFixture.reviewIndices), [0, 3]);
~~~

- [ ] `mountCodexDeliverables` 使用 `ctx.slots.inject` 随声明寿命注册 `id: 'codex-style:deliverables'`；在 `apply` 中用现有 `ctx.inject(['slots', 'locale'], mountCodexDeliverables)` 范式。仅注册面板层，不能改父条目优先级。`build.mjs` 按现有 composer-context 模式把新增 JS、zh/en 字典与 icon manifest 聚合到 bundle；使用 `locale: 'codexStyleDeliverables'`，新增文案 `website / webPreview / viewChanges / showMore / collapse / openWebsite`，含 `{count}`、`{title}` 的插值；增删、二进制和过大沿用宿主出参。无槽不挂载；版本或必要回调不匹配则返回一次 `children`：

~~~js
function CodexDeliverables(props) {
  const { children, presentationVersion, renderChanges, renderWebsite, renderPresented, t } = props;
  if (presentationVersion !== 1 || [renderChanges, renderWebsite, renderPresented, t]
    .some(value => typeof value !== 'function')) return children;
  const website = renderWebsite(view => h(CodexWebsiteCard, { ...view, t }));
  const changes = renderChanges({ collapsedRows: 3, render: view => h(CodexChangesContents, { ...view, t }) });
  const presented = website === null ? renderPresented() : renderPresented({ omitWebsite: true });
  return h('div', { 'data-dsc-deliverables': '' }, website, changes, presented);
}
~~~

- [ ] `CodexChangesContents` 用宿主 `header.button`/`header.withPreview` 与各行 `button`/`withPreview`，卡面和显式操作用并列真实按钮、不嵌套。`查看变更` 调同一个首项回调，文件行用原索引；使用真实 `ul/li` 和 `PathLabel`，窄宽从左裁剪、保留文件名和扩展名，计数区 `flex: none`、`font-variant-numeric: tabular-nums`。折叠按钮仅在 `fold !== null` 渲染，`aria-expanded` 从同一快照来，关闭时显示真实 `remaining`，打开时显示「收起」；同一按钮保留焦点。测试必须验证第四行未挂载，而非不可见。
- [ ] `CodexWebsiteCard` 将 `previewButton`、`actions`、`phaseNotice` 放进独立可达区，点击卡面打开授权的原生预览，应用／定位不串到卡面；网页名有可信标题则用标题，否则用本地化「网页预览」，次行是「网站」。以宿主交付 key 保持身份；effect 随 `readMetadata` 换源或卸载取消，清理 favicon object URL，失败时保持回退图标，不把文件名或技能提示编成 URL。普通交付继续原生视图。
- [ ] `assets/icons.json` 只加欠缺的两枚本地 24px 通用字形 `deliverableWebsite`（浅蓝地球回退）和 `deliverableDiff`（单色方框加减），`PrototypeIcon` 复用已有 SVG 管线；复用 `siteChevronRight` 作方向提示。更新图标测试精确键清单／数量（29→31，保留 `notificationBell`）及引用、24px、惰性 SVG 检查。样式仅从 `[data-dsc-deliverables]` 进入自有子树；给网站卡和变更卡约 10px 间距、40px 图标块、约 64px 卡头，桌面行约 36px，保留粗指针最小 44px、焦点环、轻 hover 和隐藏完整路径的可访问说明。不要修改右栏差异语法色或原生预览浮层门户。
- [ ] **撤销验收门禁：** 开始编写撤销按钮前，证实目标宿主已有针对本轮的授权动作，含可用性、执行中、冲突／失败、重应用状态。没有该合同，不渲染占位、不发写请求；保留 Step 3 的浏览及交付验证，标记图二「可撤销」态受阻。若这要求扩宿主路径、接口或新增数据，写 `Plan Adjustment` 等批准后才实施，不将宿主撤销能力建设视为本文已授权。

#### Reason

把截图差异收敛在卡面：顶部网站与底部变更并列为独立卡，复用原生的数据、路径显示、预览和动作授权，不吞掉 DSH 仍支持的文件操作。

#### Risk

三类可见风险是窄窗裁切路径／计数、站点元数据迟到串卡、应用菜单命中下层。分别以几何与键盘测试、会话/轮次切换及 AbortSignal、真实菜单端到端验证。旧宿主无新槽，不存在半挂载的空面板；新版卸载只移除层、无重复卡片。

#### Verification

重建后，对原装 rc.5 验证没有新层、四行与动作正常；对含 Step 2 的匹配宿主跑 `node --test --test-name-pattern="^deliverables:" scripts/test-client.mjs`，预期两张卡的视觉顺序与焦点顺序一致、五行索引以及文件动作正确、切换和卸载无重复注册。再运行 `node --test scripts/test-icon-assets.mjs` 和第 5 节全量插件检查。不要把用例跳过、桩替代真实宿主或没有撤销能力的通过报为完整验收。

## 4. Changed Files Tracking

以下是**实际记录**，不是拟改清单。上述每个 Step 的 Target 是拟改范围；产物只有真实差异时才登记。执行时按 `Add / Modify / Delete` 更新，并注明是插件还是已确认的宿主根目录。

| File | Action | Change |
| ---- | ------ | ------ |
| `src/style.css` | Modify | 在启用样式的对话轮次尾槽内调整原生变更卡和交付卡的背景、描边和圆角，交付卡最小高度为 64px。 |
| `scripts/test-client.mjs` | Modify | 新增针对实际发行 CSS 的回归测试，验证两种卡片规则限定在轮次尾槽内。 |
| `lib/client.js` | Modify | 通过构建将更新后的 CSS 编入发行包。 |
| `docs/plans/2026-12-09-codex-output-files-panel-implementation-plan.md` | Modify | 在当前分支已跟踪的计划中补充获批调整、实际改动、验证和暂停原因。 |

## 5. Verification Checklist

- [ ] **主流程：** 网站＋三条变更、仅网站、仅改动、单文件、四条与五条以上、折叠 / 展开 / 收起；卡头打开首项，逐行打开准确的原始摘要索引，轮次切换不串 file index；网站点击抵达原生 HTML 预览，文件菜单与定位保持真实操作。
- [ ] **关联流程：** 悬停 500ms 才加载 diff，复用 review 缓存，鼠标进浮层／移出、Esc、点击均保留行为；Tab、Enter、Space、焦点环、点击命中正常；正文链接、`present` 工具行、会话总结、右栏 review 和消息操作栏不受影响。启停样式、插件卸载和失配版本各能回退，不重复挂载。
- [ ] **边界：** 二进制／过大、空／过期／失败摘要、开发工具关闭、无桌面、应用读取失败和重试、重复交付、空标题／无 favicon／拒绝读取、未交付的 HTML、多个 HTML 和快速切换。若真实撤销能力已获批接入，在临时工作区验证撤销、重应用、失败／冲突及 pending，不能用用户正在修改的工作区演练。
- [ ] **Visual：** 相同主题、缩放、语言、内容宽度对比原版；以约 760px 内容宽度及 320px 内容窄窗各检查站点＋变更，测试中英文长标题、长路径、计数最宽值、hover、focus 和浅／深主题。记录两卡间距、边框、底块、行高和基线，截图只用于验收，不打包。
- [ ] **Test：** 插件根目录 `npm test`，并附定向 `node --test --test-name-pattern="^deliverables:" scripts/test-client.mjs` 的红／绿及两代宿主结果。`DSH_ASAR` 指向相应宿主归档；必要时设 `DSC_PLAYWRIGHT_PATH`、`DSH_BROWSER_EXECUTABLE`。若全套中 body smoothing 用例需选择浏览器，它有独立 `DSC_BROWSER_CHANNEL`。报告 pass/fail/skip 和原因。宿主源码确认后执行 Step 2 的定向 Vitest。
- [ ] **Build：** 插件 `npm run build`，确认实际构建差异只在计划内，`git diff --check`；宿主路径已批准时执行其 `pnpm run build`。`lib/client.js` 不手改。
- [ ] **Lint：** 插件 `package.json` 无 `lint` 脚本，记录「无配置」，运行 `git diff --check` 做补充，不替代 lint。宿主阶段运行 `pnpm run lint`，被阻断则明确记录。
- [ ] **Typecheck：** 插件无 `typecheck` 脚本，不把 `node --check src/deliverables.js` 和构建内 `vm.Script` 语法检查称为类型检查；执行过哪些如实记录。宿主阶段运行 `pnpm run typecheck`，验新增 HOC owner/props 和所有消费者。未获批或无匹配构建则记录阻塞，不标记通过。

## Plan Adjustment

- **原计划：** 从 `c43fc45` 执行；Step 3 在 28 枚图标基础上增加两枚（28→30）。
- **新发现：** 基础分支 `codex/codex-design-five-fixes` 已合入通知功能，`8f9253b` 的 `assets/icons.json` 和 `scripts/test-icon-assets.mjs` 都包含 `notificationBell`，基线为 29 枚。
- **调整原因：** 按用户确认，从 `8f9253b` 建立 `codex/output-files-panel` 工作树，保留通知图标；Step 3 的期望数量改为 29→31，组装及交付方案不变。
- **新增文件和范围：** 无；Step 1 不改图标文件。宿主源码和真实撤销能力仍是原计划的执行门禁。

## Execution Log

### Step 1 Completed

**Modified**

- `src/style.css`
- `scripts/test-client.mjs`
- `lib/client.js`（生成）

**Changes**

- 两条卡面规则仅匹配 `body[data-dsh-codex-style]` 中的 `conversation.chat.turnTail`，复用现有明暗色、圆角与描边令牌。
- 测试读取生成 bundle，未替换宿主渲染，不改变默认四行、摘要索引、悬停加载或动作链路。

**Reason**

在现有 rc.5 上改善卡面，同时保留原生结构和回退能力；解锁宿主入口前不模拟三行折叠、网站或撤销。

**Verification**

- 工作树基线 `npm test`：453 通过，0 失败，0 跳过。定向红测按预期报 `missing scoped output card: data-changed-files`；执行 `npm run build` 后，`node --test --test-name-pattern="^deliverables: native skin" scripts/test-client.mjs` 通过。
- 使用 rc.5 `DSH_ASAR`、Playwright 和 Chrome 运行改后 `npm test`：454 通过，0 失败，0 跳过。`npm run build` 与 `git diff --check` 通过。插件无独立 lint、typecheck 脚本，未运行；未修改宿主，未运行宿主构建、Vitest、lint 或 typecheck。
- rc.5 原生渲染包隔离验收通过：浅／深色 × 760／320px 内容宽度都实测到白／`#111111` 卡面、12px 圆角、1px 描边、64px 交付卡；检查了相应截图。轮次尾槽仍由原生条目持有，关闭插件恢复 60px 交付卡，槽外对照与消息操作不受两条规则影响。
- 隔离验收覆盖折叠 4→5→4、卡头／文件行原始 review 索引、悬停延迟及 Esc、二进制／过大、单文件、空／失效摘要、关闭代码工作工具、无桌面和未交付 HTML。点击交付卡送达原始 `openFile` 路径，默认应用、指定应用及定位走原始 `seq/index` 的原生请求。只验证了原生前端和路由参数，右栏与 HTTP 回应由隔离夹具记录；没有启动真实系统应用、资源管理器或渲染实际 HTML 右栏，也未完成同态的原版桌面逐像素对比。

### Step 2 — Blocked

已安装 rc.5 可用于隔离验收，但未确认有明确授权、合同匹配且可构建的宿主源码；本地宿主参考树为 `dsh-v0.2.2-rc.1`。按原计划停止，不修改安装包、参考树或插件之外的代码。用户确认不修改 DSH 源码或安装包，因此暂停 Step 2 / Step 3；网站卡、三行结构、独立「查看变更」均未开始，真实轮次撤销／重应用能力仍待宿主提供。本次仅将 Step 1 样式适配和执行记录纳入本地合并，不发布。
