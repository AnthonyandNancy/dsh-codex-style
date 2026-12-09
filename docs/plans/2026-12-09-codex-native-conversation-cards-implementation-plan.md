# Implementation Plan

- **主题：** DSH 对话原生卡片的 Codex 桌面外观对齐。图一先做，再处理正文、轮次尾部与输入区。
- **状态：** 在独立工作树 `codex/native-conversation-cards`（基线 `9f9f566`）实施。步骤 1–4 已完成；步骤 5 的隔离真机已确认获批的暗色材料修正，同平台、同状态的逐像素验收仍未完成。本地合并复验见文末；未推送或部署到日常配置。
- **执行方式：** 获批后使用 Superpowers `executing-plans`、`using-git-worktrees` 和 `test-driven-development`；逐步执行并记录验证。不改宿主、业务逻辑或注册优先级。
- **技术栈：** DSH / Cordis session slots、React 原生组件、作用域 CSS、Node.js（遵循 `package.json` 的 engines）、`node:test`、Playwright。
- **调查基线：** 内层插件仓库 `codex/codex-design-five-fixes` @ `a6aba44`；本机 Windows DSH `0.2.2-rc.5`、构建提交 `3f85d888b1297107937d9bd5b853f7e733e179a4`。除明确标注的宿主源码外，文件路径均相对于内层插件仓库。 写作期间分支合入独立的设置启动器改动（复核时 HEAD 为 eccace7）；执行前以第 3 节的基线门禁为准，不把调查提交当作可直接开工的基线。

## 1. Goal

- **目标：** 让图一的「后台任务状态更新」「继续执行目标」及已确认的同族卡片融入原版 Codex 桌面视觉，并用同状态桌面截图校验有直接参照的卡面，例如变更卡和 diff 预览。保留原生数据、顺序、展开、时间和本地化。
- **不包含：** 不改目标推进、任务结算、消息投影、工具检查器、会话滚动管理、审批/提问仲裁或计划审阅动作。不修改 DSH 安装包，不替换整个节点/尾槽/输入链，不引入依赖、全局主题或光栅截图、原版 SVG/字体等分发资产。Goal/Todo/Queue、消息气泡、附件、会话摘要和只读输入提示作为回归对象，不另行改版。
- **成功标准：** 图一两个来源在同一原生实现上正确显示，键盘能够展开/收起，原文和时间不丢失；正文、尾卡和输入区的改动只命中已列出的目标；原生动作、焦点和滚动保留。视觉对照须记录参考版本、语言、宽度、主题、缩放与状态。图一未找到原版同语义卡，使用原版线程披露行作**外观映射**；没有原版同状态或宿主能力的场景不得算作 1:1 通过。
- **已知能力缺口：** rc.5 变更卡默认四条（单文件只有卡头），不是原版三条；没有等价的公开撤销/重应用动作或独立 Website 资源。保留真实行数、原有 review 和文件打开方式，不用 CSS 隐藏第四条、不伪造按钮、不把 HTML 文件认作网站。

## 2. Current Understanding

| 环节 | 当前实现、调用链与影响 |
| --- | --- |
| 图一：触发通知 | 宿主 `tool-jobs/src/index.ts:360–407` 和 `goal-round-driver/src/index.ts:182–210` 分别产生 `tool-jobs`、`goal` 来源消息。Chat `conversation-nodes/message.ts:93–111,137–157` 依据 inbox 认领和轮次位置把真正唤醒的非人工消息投影为 `turn-trigger`；非唤醒通知仍是 `context`。`ChatNodeSeat` → `conversation.chat.node` → `TurnTriggerNodeView` 按来源显示标题/图标并用组件本地状态展开。`NoticeBody` 渲染原始内容；空 `retry` 分支是 `[data-generation-continuation]`，不在完整卡根内。 |
| 其他正文 | `ChatFlow`/节点 Seat 维持轮次、焦点和滚动锚点。普通上下文与系统提示用 `DisclosureRow`；命令分发到 `conversation.chat.commandview`；工具由 `ToolCallTree` 维持身份和嵌套，经 `tool.call.toolview` 选择专用或通用视图。另有压缩、重试、错误、token 上限、问题回执和工作流节点。不同包的原生语义不集中于一个通用卡组件。 |
| 轮次尾部 | `TurnTailNodeView` 在收尾正文和消息动作之间调用 `conversation.chat.turnTail`。`workspace/changes` 按 session/seq 读摘要，`ChangedFiles` 按摘要原始索引打开 review；悬停 diff 延迟约 500ms，与 review 共用缓存。成功的 `present` 产生 `deliverables/presented`，`PresentedFileCard` 保留打开文件和 `deliverables.file.actions`。计划、日程、提案来自各自的 artifact、目录与 actionCards 投影。 |
| 输入区 | `ConversationContent` 把 fallback 与选中的 overlay 放在 sticky composer seat。`ApprovalPanel` 调原生 `conversation.approval.card`，允许/拒绝和 detail 子槽保持会话语义。`QuestionComposer`、`PlanReviewPanel` 持有各自交互；已回答回执属于正文。只读与 Goal/Todo/Queue 是独立 overlay/dock。 |
| 插件 | `src/body.js::mountCodexBody` 安装 `BODY_CSS_TEXT`，并且只覆盖 `turn-process`；图一目前无覆盖。独立正文组件可能拿不到主插件的 `--cx-*`，新增声明须回退到宿主令牌。`src/style.css` 已在 `turnTail` 美化改动和交付卡，在 composer/dock 有独立规则。`scripts/build.mjs` 将两份 CSS 聚合到 `lib/client.js`，源文件是唯一编辑入口。 |
| 扩展合同 | [DSH Slots](https://deepseek-harness.github.io/deepseek-harness/en/reference/subsystems/slots.md) 和 [Web Client](https://deepseek-harness.github.io/deepseek-harness/en/reference/subsystems/web-client.md)：`data-slot` 是无布局的 outlet，不是卡面；同 key/ID 盖掉原项，不继承子槽。新增 CSS 只依赖已核实的 native 标记和窄子结构；不用哈希类名、文案、通用标签或人工移 DOM 兜底。 |
| 视觉证据 | [设计文档](https://codex-design.beacon.host/design.md)、[参考 CSS](https://codex-design.beacon.host/codex-design.css)、[tokens](https://codex-design.beacon.host/tokens.json) 提供度量；[real](https://codex-design.beacon.host/real/) 是原 CSS 加复原标记，[audit](https://codex-design.beacon.host/audit/) 提供 macOS ChatGPT.app `26.901` 实机裁片。参考披露行 36px、14px、6px gap、16px leading/12px chevron；变更卡 12px 圆角、0.5px 边、64px 卡头、40px tile、36px 文件行。没有拿重建样式当成本机 Codex 的实测结果。 |

**已确认影响范围：**

- 卡片和详情增高会影响 `ChatView.module.css` 的 4/12/16px 轮次节奏，以及历史分页、流式跟随、浏览器查找和调用跳转；不调整宿主 Seat、`hidden`、节点 key 或流容器。
- 交付列表和 `src/session-summary.js` 同时消费 native 数据，但会话摘要是独立入口；不能为了对齐卡片修改坐标、缓存或右栏路由。portal 预览必须单独锚定。
- 输入区样式可能影响 sticky 高度和焦点恢复；不改变宽度轴、scroll clearance、覆盖层选择或 `src/queue.js` / `src/todo.js`。
- **获批后允许修改：** `src/body.css`（步骤 1–2）、`src/style.css`（步骤 3–4）、`scripts/test-body-work-steps.mjs`（步骤 1–2）、`scripts/test-client.mjs`（步骤 3–4）、`lib/client.js`（仅步骤 5 生成）及本文。其他文件为只读参考。

## 3. Implementation Steps

**审批与基线门禁：** 收到明确确认前只保留本文。获批后先在内层仓库复核 `git status --short --branch`、`git log -1 --oneline`，记录工作区/暂存区差异与已存在的未跟踪文件。拟修改路径中有他人或已有改动（包括当前的发布者迁移），不暂存、覆盖或捎带。按 `using-git-worktrees` 从核实后的执行基线隔离工作；若有效基线仍在未提交的并行改动中，先记录 `Plan Adjustment`，等用户确定基线再继续。未经授权不提交、合并或发布。

**逐步执行：** 顺序不可跳。样式步骤先让本步骤的可见样式断言在原生皮肤下失败，再做最小 CSS，复跑样式和原行为。每步验证后汇报结果；全部 Coding 结束后按实际 Git 差异统一更新第 4 节，并汇总 `Execution Log`，有阻塞就如实记录而不是勾选通过。发现计划假设不成立、影响扩大或需要额外文件，立即停止 Coding，追加 `Plan Adjustment`（原计划／新发现／调整原因／新增范围），等待再次确认；不得先改后报。

### Step 1

#### Target

`src/body.css` 的正文皮肤；`scripts/test-body-work-steps.mjs` 的 ASAR `expose()`、Cordis 单会话注册和正文浏览器用例。宿主 `TurnTriggerNodeView` 及投影 `messageDefinition` 只加载和测试。

#### Current Behavior

原生 `section[data-turn-trigger]` 圆角灰底；直接按钮内依次为来源图标、标题、`time` 和 chevron，卡头 padding 为 12px 16px。展开正文是带 ID 的直接相邻 `div`，其内内容滚动上限 240px。插件对触发卡没有专用规则。

#### Change

- [x] 在现有正文夹具暴露宿主 `TurnTriggerNodeView,messageDefinition`，增加原生 `turn-trigger` 注册（只限测试 ctx）。通过 rc.5 的 `messageDefinition.start()` 与 `messageDefinition.buildViewNode()`造可控 inbox 认领，确认 `goal` / `tool-jobs` 在唤醒时投影为 `turn-trigger`，相同输入未认领时为 `context`。将这些节点放进真实 ChatFlow，沿用其 locale、snapshot 和折叠夹具；不在本地造仿卡。
- [x] 在 `src/body.css` 正文规则内追加下列卡头/卡根规则。DOM 顺序、`aria-controls`、datetime 和原 `NoticeBody` 均不改；仅用视觉顺序让箭头贴标题，时间留在末端。

```css
body[data-dsc-codex-body] [data-chat-flow-kind="turn-trigger"] [data-turn-trigger] {
  background: transparent;
  border: 0;
  border-bottom: 0.5px solid var(--cx-border-l2, var(--dsw-alias-border-l1));
  border-radius: 0;
}
body[data-dsc-codex-body] [data-chat-flow-kind="turn-trigger"] [data-turn-trigger] > button[aria-expanded] {
  min-height: calc(36px + var(--dsh-content-font-delta, 0px));
  gap: 6px;
  padding: 4px 0;
  color: var(--cx-text-2, var(--dsw-alias-label-secondary));
}
body[data-dsc-codex-body] [data-chat-flow-kind="turn-trigger"] [data-turn-trigger] > button[aria-expanded] > span[aria-hidden] {
  flex: none;
  width: 16px;
  justify-content: center;
}
body[data-dsc-codex-body] [data-chat-flow-kind="turn-trigger"] [data-turn-trigger] > button[aria-expanded] > span:not([aria-hidden]) {
  flex: 0 1 auto;
}
body[data-dsc-codex-body] [data-chat-flow-kind="turn-trigger"] [data-turn-trigger] > button[aria-expanded] > svg { order: 1; }
body[data-dsc-codex-body] [data-chat-flow-kind="turn-trigger"] [data-turn-trigger] > button[aria-expanded] > time { order: 2; margin-inline-start: auto; }
body[data-dsc-codex-body] [data-chat-flow-kind="turn-trigger"] [data-turn-trigger] > button[aria-expanded] + div[id] {
  padding-inline-start: 22px;
}
@media (hover: hover) {
  body[data-dsc-codex-body] [data-chat-flow-kind="turn-trigger"] [data-turn-trigger] > button[aria-expanded]:hover {
    background: var(--cx-hover, var(--dsw-alias-interactive-bg-hover));
  }
}
body[data-dsc-codex-body] [data-chat-flow-kind="turn-trigger"] [data-turn-trigger] > button[aria-expanded]:focus-visible {
  outline: 2px solid var(--cx-focus, var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)));
  outline-offset: -2px;
}
```

#### Reason

保留 DSH 所有来源归因和内容回退，复用已有正文生命周期与主题令牌；无需复制 React 披露、推断来源或监听 DOM。

#### Risk

源顺序与视觉顺序不同，但互换的只有非交互的 `time`/图标；需实测长标题、字体放大、窄宽和焦点。减小卡头不应触发整轮折叠或改变历史锚点。主插件未启用时宿主令牌仍需提供有效色值。

#### Verification

- [x] `node --test scripts/test-body-work-steps.mjs`。对两个源分别断言 native 卡一张、存在正确本地化名称和 ISO `datetime`；默认未打开；点按、Enter、Space 依次切换且保持焦点。打开后用按钮的 `aria-controls` 找原生正文，核对多段内容和滚动仍在。非唤醒案例没有卡根，空 `retry` 只有 compact 回执；schedule、Webhook、未知来源保留标题/回退。
- [x] 对短标题在默认字号读取 `getComputedStyle(button).minHeight` 和 `columnGap`，断言分别为 `36px`、`6px`；用 rect 验证标题 → 箭头 → 时间。在窄宽和调大字号后测容器没有横溢。撤正文样式则属性和原交互保留、皮肤恢复。

正文夹具在只展示一个完整触发节点的场景中执行的核心断言（外层轮换来源与主题）：

```js
const header = page.locator('[data-turn-trigger] > button[aria-expanded]');
assert.equal(await header.count(), 1);
assert.equal(await header.getAttribute('aria-expanded'), 'false');
assert.match(await header.locator('time').getAttribute('datetime'), /^\d{4}-\d{2}-\d{2}T/);
const metrics = await header.evaluate(el => {
  const { minHeight, columnGap } = getComputedStyle(el);
  const [, title, time, chevron] = el.children;
  return { minHeight, columnGap, titleThenChevronThenTime:
    title.getBoundingClientRect().right <= chevron.getBoundingClientRect().left &&
    chevron.getBoundingClientRect().right <= time.getBoundingClientRect().left };
});
assert.deepEqual(metrics, { minHeight: '36px', columnGap: '6px', titleThenChevronThenTime: true });
const bodyId = await header.getAttribute('aria-controls');
await header.focus();
await header.press('Enter');
assert.equal(await header.getAttribute('aria-expanded'), 'true');
assert.equal(await page.locator('[data-turn-trigger] > div[id]').getAttribute('id'), bodyId);
await header.press('Space');
assert.equal(await header.getAttribute('aria-expanded'), 'false');
assert.equal(await header.evaluate(el => el === document.activeElement), true);
```

### Step 2

#### Target

`src/body.css` 的上下文、系统提示、命令/工具详情和状态呈现；`scripts/test-body-work-steps.mjs` 的相邻正文回归。宿主边界为 `DisclosureRow`、`ToolRow`、`GenericCommandCard`、`CompactionItem`、`QuestionReplyView` 和 `WorkflowRunPanel`。

#### Current Behavior

过程组、工具卡头和思考行已有插件规则；上下文/系统提示共享原生披露组件与 141px 的代码式正文。工具详情分别有 terminal/diff/read/search/web 标记；工作流、错误、重试、压缩和问题回执保留自己的语义及行为。

#### Change

- [x] 继续用已核实的节点 kind 和卡根标记，添加以下可独立回滚的窄规则。上下文/系统提示只改披露行和已展开面。工具详情只改在 `tool-call` 和 call 实例内、有真实输出标记的表面与圆角；不改滚动、wrap 行为、tab 顺序或 header。命令和状态只调整材料或文字层级，保留状态色。
- [x] 按结构先断言选择器确实命中目标、未命中相邻卡。无可区分标记的通用输入/输出、专用命令或未知卡保持原样，不借哈希类名或接口替换补齐；不新增动画。

```css
body[data-dsc-codex-body] :is([data-chat-flow-kind="context"], [data-chat-flow-kind="system-prompt"]) [data-disclosure-row] {
  min-height: calc(36px + var(--dsh-content-font-delta, 0px));
  color: var(--cx-text-2, var(--dsw-alias-label-secondary));
}
body[data-dsc-codex-body] :is([data-chat-flow-kind="context"], [data-chat-flow-kind="system-prompt"]) :is([data-context-injection-body], [data-system-prompt-body]) {
  background: var(--cx-hover, var(--dsw-alias-markdown-code-block));
  border-radius: var(--cx-radius-xl, 12px);
}
body[data-dsc-codex-body] [data-chat-flow-kind="tool-call"] [data-chat-call-id] :is([data-terminal], [data-diff], [data-read], [data-search], [data-web]) {
  background: var(--cx-surface, var(--dsw-alias-markdown-code-block));
  border-radius: var(--cx-radius-xl, 12px);
}
body[data-dsc-codex-body][data-dsh-codex-style] [data-chat-flow-kind="command"] [data-slot="conversation.chat.commandview"] [data-variant="others"][data-state] {
  --dsw-alias-label-secondary: var(--cx-text-2);
}
body[data-dsc-codex-body] [data-chat-flow-kind="model-retry"] > [data-slot="conversation.chat.node"] > details > summary,
body[data-dsc-codex-body] :is([data-chat-flow-kind="compaction"], [data-chat-flow-kind="manual-compaction"]) button:has([data-compaction-icon="context"]) {
  min-height: calc(36px + var(--dsh-content-font-delta, 0px));
}
body[data-dsc-codex-body] [data-workflow-run][data-run-status],
body[data-dsc-codex-body] [data-question-reply][data-reply-outcome],
body[data-dsc-codex-body] :is([data-chat-flow-kind="turn-error"], [data-chat-flow-kind="turn-max-tokens"]) > [data-slot="conversation.chat.node"] > [role="status"] {
  color: var(--cx-text-2, var(--dsw-alias-label-secondary));
}
```

命令局部令牌只在主插件启用时覆盖。错误和 token 上限的标题状态色不覆盖。手动压缩没有结构化记录时继续走原生命令回退。

#### Reason

复用原生内容和已有正文主题，实现视觉统一而不重写每个工具、上下文或状态节点。

#### Risk

内容高度变化会影响查找揭示、流式跟随、行间距；全局命中工具块会污染右栏，故仅在实际 call 元素内命中。相邻过程行与工具仍依赖原有 `data-disclosure-*`、`data-tool`、`data-sample`、`data-process-activity`。

#### Verification

- [x] 用原生系统提示和非唤醒上下文验证展开面计算样式及完整内容；断言 141px scrollport 未变。用真实工具实例核对输出卡圆角、终端/读文件滚动和嵌套锚点；在 inspector 额外渲染同种输出，确认不被正文 CSS 命中。
- [x] 运行 `node --test scripts/test-body-work-steps.mjs scripts/test-body-reasoning.mjs scripts/test-body-message-fold.mjs scripts/test-body-smoothing.mjs scripts/test-body-markdown.mjs`。验证运行到结算、失败、重试、停止、压缩无重复、折叠层不串扰；真机复核另列：Electron 原生查找已验证揭示折叠工具行；工具检查器调用跳转、工作流焦点内不强制收起未实测。

正文夹具在原生 system-prompt 节点和嵌套工具已展开后执行：

```js
const prompt = page.locator('[data-chat-flow-kind="system-prompt"] [data-system-prompt-body]');
assert.equal(await prompt.count(), 1);
assert.deepEqual(await prompt.evaluate(el => {
  const { maxHeight, borderRadius } = getComputedStyle(el);
  return { maxHeight, borderRadius };
}), { maxHeight: '141px', borderRadius: '12px' });
const diffs = page.locator('[data-chat-flow-kind="tool-call"] [data-chat-call-id] [data-diff]');
assert.ok(await diffs.count() > 0);
assert.ok((await diffs.evaluateAll(nodes => nodes.map(el => getComputedStyle(el).borderRadius)))
  .every(radius => radius === '12px'));
assert.ok(await page.locator('[data-chat-call-id] [data-subcalls] [data-chat-call-id]').count() > 0);
```

### Step 3

#### Target

`src/style.css` 现有 `conversation.chat.turnTail` 样式；`scripts/test-client.mjs` 的 `openModelPickerAsar()`、真实 React/SlotRegistry loader 和新增用例 `native conversation cards: turn tail`。宿主 `ChangedFiles`、`PresentedFileCard`、`PlanCards`、`ScheduleTurnCard` 和 `ActionCardTail` 保持由宿主渲染。

#### Current Behavior

文件卡已有 1px 边、12px 圆角，交付卡最小 64px；原生改动卡头 60px、tile 40px。多文件按四项折叠，粗指针目标更大。预览可能挂在 portal，计划/日程/提案仍用各自皮肤。

#### Change

- [x] 复用 ASAR loader 挂真实尾槽条目。仅 session/seq/index、摘要/diff、计划、日程和提案数据用 fixture，原回调接 spy。保留原条目注册与子槽，不复制造卡。
- [x] 将文件卡边框换成 0.5px，保留 12px 圆角、原 40px tile、既有 64px 交付卡最小高度与专用 hover 令牌。依真实 DOM 选中直接卡头、文件按钮和计数；计划、日程、提案只调整表面；portal 只命中专属预览标记。对应 CSS：

```css
body[data-dsh-codex-style] [data-slot="conversation.chat.turnTail"] :is([data-changed-files], [data-presented-file]) {
  border-width: 0.5px;
  box-shadow: none;
}
body[data-dsh-codex-style] [data-slot="conversation.chat.turnTail"] [data-changed-files] > button:not([aria-expanded]),
body[data-dsh-codex-style] [data-slot="conversation.chat.turnTail"] [data-changed-files][data-single="true"] > span > button[aria-describedby] {
  height: 64px;
}
body[data-dsh-codex-style] [data-slot="conversation.chat.turnTail"] [data-changed-files] > ul > li > span > button[aria-describedby] {
  min-height: 36px;
}
body[data-dsh-codex-style] [data-slot="conversation.chat.turnTail"] [data-changed-files] > ul > li > span > button[aria-describedby] > span:last-child {
  margin-inline-start: auto;
  text-align: end;
  font-variant-numeric: tabular-nums;
}
@media (pointer: coarse) {
  body[data-dsh-codex-style] [data-slot="conversation.chat.turnTail"] [data-changed-files] > ul > li > span > button[aria-describedby] {
    min-height: 44px;
  }
}
body[data-dsh-codex-style] [data-slot="conversation.chat.turnTail"] [data-plan-card] {
  --plan-card-fill: var(--cx-surface);
  --plan-card-hover: color-mix(in srgb, var(--cx-surface), var(--cx-text) 3%);
  border-radius: var(--cx-radius-xl);
}
body[data-dsh-codex-style] [data-slot="conversation.chat.turnTail"] :is([data-tool="schedule_create"], [data-action-card]),
body[data-dsh-codex-style] [data-changes-hover-preview] {
  background-color: var(--cx-surface);
  border-radius: var(--cx-radius-xl);
}
```

- [x] 用原生 HoverCard 验证单文件卡头、列表按钮均位于一个 span 包裹层下，多文件卡头仍是直系按钮。不放宽成通用按钮匹配；不改卡内路径描述、预览切换、语义计数/超限文案、原回调、折叠阈值或布局顺序。

#### Reason

改文件卡的可测度量，不接管文件坐标、摘要缓存和路径授权；计划、日程、提案保留与 diff 不同的内容结构。

#### Risk

Windows 缩放使细线舍入；长路径和大计数需复核宽度。尾卡增高会影响滚动；预览不应新增裁切。不能以同 ID 换皮破坏 `deliverables.file.actions`。

#### Verification

- [x] `node --test --test-name-pattern='native conversation cards: turn tail' scripts/test-client.mjs`。覆盖单文件仅卡头、多文件默认四行/正确展开、64px 卡头、40px tile、至少 36px 桌面文件行和计数右对齐；补测窄宽长路径、二进制、超限和空/缺数据。
- [x] 悬停对应行，断言约 500ms 延迟后以正确 `sessionId/seq/index` 请求 diff，再点该行，review 使用同坐标、缓存可复用。夹具验证交付打开/原生文件动作、计划预览的资源请求、日程打开/删除和提案业务体/等待/决定；正文里的日程工具行与右栏不受尾卡影响。原生计划审阅右栏渲染在步骤 4 的夹具中另行验证。

尾部夹具在桌面细指针、仅有一张五文件变更卡的场景中执行：

```js
const changes = page.locator('[data-slot="conversation.chat.turnTail"] [data-changed-files]');
assert.equal(await changes.count(), 1);
const head = changes.locator(':scope > button:not([aria-expanded])');
assert.equal(await head.evaluate(el => el.getBoundingClientRect().height), 64);
const rows = changes.locator(':scope > ul > li > span > button[aria-describedby]');
assert.equal(await rows.count(), 4);
assert.ok(await rows.first().evaluate(el => el.getBoundingClientRect().height >= 36));
assert.equal(await rows.first().locator(':scope > span:last-child')
  .evaluate(el => getComputedStyle(el).fontVariantNumeric), 'tabular-nums');
await changes.locator(':scope > button[aria-expanded="false"]').click();
assert.equal(await rows.count(), 5);
```

### Step 4

#### Target

`src/style.css` 的 composer 区域；`scripts/test-client.mjs` 复用 `bootComposerContextFixture()` 的 session 与 slot 安装方式，新增 `native conversation cards: composer`。目标组件为原生 `ApprovalCard`、`QuestionComposer`、`PlanReviewPanel`，不修改 sticky 外壳。

#### Current Behavior

插件已给普通输入卡和 dock 换皮，三种原生覆盖层未单独处理。审批内卡是 `[data-approval-key]` 下直接包含 `[data-approval-scroll]` 的 div；提问和计划审阅的内卡是相应 key 容器的直接 section。宿主负责卡内滚动、忙碌状态、selector 仲裁和输入草稿。

#### Change

- [x] 在原生 composer 夹具中切换真实待审批、待回答和待审阅对象。只用内存数据和 spy 代替业务后端，selector、详情及审阅子槽仍使用原生注册。用 seat 外的同工厂审批作反例，不复制卡 DOM。
- [x] 在 `src/style.css` 现有输入卡规则附近加入限定样式。只调整卡面、圆角和局部焦点令牌，保留审批警告条和语义描边、原有阴影、布局及滚动上限。

```css
body[data-dsh-codex-style] [data-composer-seat][data-conversation-region="composer"]
  :is([data-approval-key] > div:has(> [data-approval-scroll]), [data-question-key] > section, [data-plan-review-key] > section) {
  background-color: var(--cx-dock-surface-raised);
  border-radius: var(--cx-radius-2xl);
  --dsw-focus-ring-color: var(--cx-focus);
}
```

#### Reason

复用输入区已有表面和 16px 圆角令牌，无需修改 composer 选举、提交流程、键盘语义或原生详情。

#### Risk

窄窗口、长问题和多个 dock 叠放时，卡脚、焦点及 sticky clearance 容易回归。定义在 seat 内，避免改变一般只读提示或跨应用审批消费者。

#### Verification

- [x] `node --test --test-name-pattern='native conversation cards: composer' scripts/test-client.mjs`。对三种内卡断言四角为 16px、背景使用活动主题的 `--cx-dock-surface-raised`；对普通输入、seat 外审批、dock 做启停前后对照。长问题在窄宽下保留滚动选项和可达卡脚。
- [x] 夹具测点击、键盘与合成中文 IME 事件；允许/拒绝只能提交一次，IME 确认不替审批回答。提问输入、翻页、最小化、取消和计划审阅 approve/dismiss、原生审阅动作继续可用。验证切会话、关闭插件、Goal/Todo/Queue 和只读状态下的焦点、滚动与草稿。

在待审批／待提问／待审阅场景各调用一次；反例单独读启停前后的内卡属性：

```js
const overlay = page.locator('[data-composer-seat][data-conversation-region="composer"]')
  .locator(':is([data-approval-key] > div:has(> [data-approval-scroll]), [data-question-key] > section, [data-plan-review-key] > section)');
assert.equal(await overlay.count(), 1);
assert.equal(await overlay.evaluate(el => getComputedStyle(el).borderRadius), '16px');
assert.equal(await overlay.evaluate(el => {
  const style = getComputedStyle(el);
  const palette = document.createElement('span');
  palette.style.color = 'var(--cx-dock-surface-raised)';
  el.appendChild(palette);
  try { return style.backgroundColor === getComputedStyle(palette).color; }
  finally { palette.remove(); }
}), true);
```

### Step 5

#### Target

执行既有 `scripts/build.mjs`，只保留授权的生成改动 `lib/client.js`。运行前四步涉及的测试入口和全量套件，更新本文文件表与步骤日志。

#### Current Behavior

构建把 `src/style.css` 和 `src/body.css` 分别装入 `CSS_TEXT`、`BODY_CSS_TEXT`，同时会重写其他生成入口。正文夹具用 `FOLD_BUNDLE=1` 切换产物；未配置 ASAR 或浏览器的用例会跳过，不能视作交互验证通过。

#### Change

- [x] 步骤 1–4 的浏览器用例先用测试内源码 CSS 验证 RED/GREEN，不提前刷新仓库产物。正文夹具继续走 `mountCodexBody`；尾卡／输入区夹具在源码模式从 `assets/tokens.css`、`src/style.css` 读样式，令牌首个 `:root` 与现有 build 一致地替换为 `body[data-dsh-codex-style]`，不注入竞相覆盖的旧产品 CSS。两组新增客户端用例同样以 `FOLD_BUNDLE=1` 选择已构建的 `CSS_TEXT`，复用同一套交互断言；不改变旧用例的装载模式。
- [x] 隔离执行目录中记录构建前差异，生成 bundle，逐路径比较构建后净差异。构建应只使允许的 `lib/client.js` 产生净变化；不要手改 bundle 或将其他已存在的生成差异归入本任务。出现计划外净变化时按 `Plan Adjustment` 停止。
- [ ] 在真实 Windows DSH 补冒烟及截图对照。两张触发卡及部分相邻流程已通过隔离桌面验收；暗色修正后，变更卡和 diff 预览的背景取样与原版实机裁片一致。没有同平台、同状态的 Codex 证据，逐像素验收仍未完成。

#### Reason

分开证明源码、生成 bundle 和真实宿主的效果，避免将旧产物、被跳过的浏览器用例或参考站重建版当成验证结果。

#### Risk

其他生成入口若存在基线漂移，不能借这次修复。Beacon 参考的 macOS 字体和像素舍入与 Windows 不同；不能用异宽、异缩放图片宣称逐像素一致。真机不可用则视觉验收保持待验证。

#### Verification

- [x] 在获准的隔离工作树运行以下构建、自动化及静态检查（结果见执行日志）。两个 Playwright 变量都指向已安装模块；若缓存路径不存在，先用 `node -p "require.resolve('playwright')"` 定位实际模块。不临时安装新依赖；必要时设置 `DSH_BROWSER_EXECUTABLE` 为已有浏览器绝对路径。

```bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export CODEX_PLAYWRIGHT_MODULE="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"
export DSC_PLAYWRIGHT_PATH="$CODEX_PLAYWRIGHT_MODULE"
export DSC_BROWSER_CHANNEL=chromium
unset FOLD_BUNDLE
node --test scripts/test-body-work-steps.mjs
node --test --test-name-pattern='native conversation cards' scripts/test-client.mjs
npm run build
npm test
FOLD_BUNDLE=1 node --test scripts/test-body-work-steps.mjs
FOLD_BUNDLE=1 node --test --test-name-pattern='native conversation cards' scripts/test-client.mjs
git diff --check
git diff --cached --check
node --check scripts/test-body-work-steps.mjs
node --check scripts/test-client.mjs
node --check lib/client.js
git status --short --branch
```

- [x] 已记录命令退出码、通过/失败/跳过、ASAR 版本、差异路径和真机结果。新增真实宿主用例必须实际运行；例行或平台跳过逐项注明。Lint/Typecheck 按下节单独标记，语法检查不当成类型验证。

## 4. Changed Files Tracking

只记录本任务实际改动。执行结束后按实际 Git 差异更新；不把基线中已有的并行改动归入本任务。Action 只用 Add、Modify、Delete。

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-09-codex-native-conversation-cards-implementation-plan.md` | Add | 记录实际变更、已批准调整、自动化/桌面证据和剩余验收项。 |
| `src/body.css` | Modify | 步骤 1–2：原生触发通知、正文披露与工具输出；局部状态令牌直接作用于错误和 token 上限说明。 |
| `src/style.css` | Modify | 步骤 3–4：原生轮次尾卡与 composer seat 的交互卡样式；已批准的变更卡和专属 diff 预览暗色表面。 |
| `scripts/test-body-work-steps.mjs` | Modify | 步骤 1–2：真实 ChatFlow 和相邻卡回归；已批准的测试等待修正只跨重开调度帧。 |
| `scripts/test-client.mjs` | Modify | 步骤 3–4：原生轮次尾卡与输入区的浏览器测试；暗色取值、亮色不变与相邻作用域回归，支持源码和产物装载。 |
| `lib/client.js` | Modify | 步骤 5：由既有构建脚本重建；只有 `CSS_TEXT` 和 `BODY_CSS_TEXT` 两个常量变动。 |

文件表依据最终的 `git diff --name-status`（5 项 Modify）和 `git ls-files --others --exclude-standard`（本文 1 项 Add）；暂存区无差异。

## 5. Verification Checklist

- [x] **主流程：** 两张唤醒卡的原生时间、原文和键盘披露已在 Windows 实测；未唤醒、schedule/Webhook、未知来源及空 retry 用真实宿主组件夹具验证。
- [ ] **关联流程（部分真机覆盖）：** 真机已验证流式跟随、会话搜索重开、Electron 查找揭示、文件 review / portal diff、交付卡与输入区提问；工具检查器调用跳转、工作流焦点、历史分页锚点未在真机验收。审批、计划审阅、日程、提案等有相应组件夹具验证，不计作真机通过。
- [ ] **边界情况（部分真机覆盖）：** 已验证 Windows 100%、Electron 强制 DPR 1.25、深浅色、窄窗长问题、字号增大、重开会话和模拟减少动态；未覆盖 Windows 系统 125%、系统级减少动态、真实中文输入法和桌面插件完整启停。其余组件边界与夹具结果见各步骤。
- [ ] **视觉：** 已记录 DSH 实机与 Codex macOS 原版裁片的近宽、同主题对照。获批修正后，变更卡与悬停预览的背景取样一致；未做同平台、同状态的一比一验收。图一两张卡是 DSH 专属语义映射。
- [x] **Test：** 定向 RED/GREEN、全量 `npm test`、两组 `FOLD_BUNDLE=1` 验证及独立 Windows 冒烟均有退出结果或对应证据；未覆盖项不计通过。
- [x] **Build：** `npm run build` 退出 0，`lib/client.js` 来自已验证源码，无未获准的生成差异。
- [x] **Lint：** 项目无已配置 lint 命令；运行 `git diff --check`，将 lint 记为未配置而非通过。
- [x] **Typecheck：** 项目无已配置 typecheck 命令；对两个测试脚本和 bundle 运行 `node --check`，仅记为语法检查。

## Plan Adjustment

### 已批准：rc.5 夹具入口和 Chromium 基线

- **原计划：** Step 1 通过 `messageDefinition.start/project` 生成真实节点；Step 5 未指定流式用例的浏览器 channel。
- **新发现：** 正式投影入口是 `buildViewNode()`；`scripts/test-body-smoothing.mjs` 默认用未安装的 Edge，导致首次基线 447 通过、19 启动失败。用现有 Chromium 重跑这 19 项全部通过。
- **调整原因：** 用实际宿主接口覆盖投影，并让基线与最终验证在现有浏览器中可复现。
- **新增修改范围：** 无。仅更正 Step 1 的测试接法和 Step 5 命令，不修改流式测试、产品接口或既定顺序。

### 已批准：变更卡 HoverCard 包裹层

- **原计划：** 按卡根的直系按钮、列表项的直系按钮匹配卡头和文件行。
- **新发现：** rc.5 的 HoverCard 在单文件卡头和每个文件行按钮外渲染一层 span；只有多文件卡头是卡根的直系按钮。
- **调整原因：** CSS 和浏览器断言都要命中真实原生按钮，保留区分两种卡头的窄结构。
- **新增修改范围：** 无。仅校正 Step 3 在原授权的 `src/style.css`、`scripts/test-client.mjs` 中使用的选择器；不改宿主或交互。

### 已批准：正文产物用例的连续开合等待

- **原计划：** Step 5 用同一套正文断言检查源码和产物；在构建后执行 `FOLD_BUNDLE=1 node --test scripts/test-body-work-steps.mjs`，不变更生产动画。
- **新发现：** 产物命令退出 1（2 通过、1 失败、0 跳过）；新增两项正文卡通过，已有连续开合断言偶发失败。相同夹具分别用本次 bundle 和基线 `9f9f566:lib/client.js` 独立复跑，各有 2/3 次报同一错误。失败帧探针捕捉到：等待函数先看到“无动画、52px”，约 8–10ms 后断言取样时重开动画已经挂上，读取为 0px、透明度 0；实际动画结束后恢复 52px。不是把真实高度不恢复当作成功。
- **调整原因：** 最后一次点击将重开动画排到下一帧。现有等待把旧动画已撤销、新动画尚未创建的间隙误判为结束。先跨过该帧，再执行原完成与最终状态检查，可避免采到两次动画之间的间隙。
- **新增修改范围：** 仅在已获准文件 `scripts/test-body-work-steps.mjs` 的连续开合案例中，在最后一次重开后等待调度帧；保留动画检查、可见高度、透明度和 `aria-expanded` 断言。不加固定延时、不跳过，不改运行时、样式或构建产物。修改后复跑源码、两组产物和全量；真机证据单独记录。

### 已批准：使正文错误与额度提示实际采用目标文字色

- **原计划：** Step 2 调整两类状态卡的说明文字层级，保留标题状态色；在原生 `role="status"` 容器上设置文字颜色。
- **新发现：** rc.5 在错误详情和额度说明上直接用 `--dsw-alias-label-secondary`，容器的 `color` 并未传到可见说明；原回归只检查了容器。
- **调整原因：** 在两种已限定的原生状态容器局部覆写宿主次级文字令牌；保留原生错误／警告标题、状态点和错误码。只在主皮肤与正文皮肤同时启用时覆写，单独启用正文时仍用宿主令牌。
- **新增修改范围：** 无新增文件；只更新原获准的 `src/body.css`、`scripts/test-body-work-steps.mjs`，并由既有脚本重建 `lib/client.js`。测试直接断言可见说明和未改变的语义色。

### 已批准：深色变更卡与 diff 预览的局部表面

- **原计划：** 步骤 3 对齐变更卡尺寸与边框，沿用变更卡现有表面；diff 预览明确使用 `--cx-surface`。步骤 5 要用原版桌面参照验证视觉结果。
- **新发现：** Windows DSH 暗色、系统 100%、卡宽 736 CSS px 下，变更卡头、文件行、展开按钮行的主背景均为 `#111111`；Beacon 的 Codex macOS `26.901` 暗色实机裁片中对应区域分别为 `#272727`、`#1b1b1b`、`#222222`。悬停预览头部背景分别为 `#111111` 与 `#2d2d2d`，内容底色分别为 `#111111` 与 `#181818`。语言、系统、文件数、diff 内容及有效宽度并不完全相同，不能把这些截图作为同状态像素验收。
- **调整原因：** 已验证的几何、review、缓存和折叠行为无需修改；现有表面选择不足以复现直接参照的暗色层次。不能靠改全局令牌或隐藏第四行弥补，也不能以测试全绿判定视觉对齐。
- **批准与范围：** 用户回复「确认」后实施。仅在 `src/style.css` 将三层填充限定到暗色轮次尾槽的变更卡、将两层填充限定到专属 diff portal；保持 64/40/36px 尺寸、12px 圆角、行数和交互。只在现有 `scripts/test-client.mjs` 原生尾卡用例补断言，重建 `lib/client.js`，并复拍相近宽度的暗色截图。不改全局令牌、交付卡、通知、composer、共享 diff、右栏、宿主或亮色。逐像素验收仍需同平台、同状态的原版证据。

## Execution Log

获批后先验证全量基线；步骤完成情况按以下格式在执行收尾时汇总：

```markdown
### Step N Completed

Modified:
- 本步骤实际修改的文件

Changes:
- 具体改动

Reason:
- 修改原因

Verification:
- 实际命令、结果（通过/失败/跳过）及未验证项
```

### Step 1 Completed

Modified:
- `src/body.css`、`scripts/test-body-work-steps.mjs`。

Changes:
- 将图一的任务／目标触发通知改成线程披露行外观；原生投影、标题、时间、正文和键盘语义保持不变。

Reason:
- 保留 DSH 来源归因；两类通知无原版同语义卡，这是外观映射。

Verification:
- 新测试在旧样式的高度、间距、视觉顺序断言上失败，应用规则后通过。源码正文入口最终 3 项通过、无跳过，含本地化、窄宽、放大字号、展开原文、非唤醒和空 retry。

### Step 2 Completed

Modified:
- `src/body.css`、`scripts/test-body-work-steps.mjs`。

Changes:
- 只在已确认的正文 kind、call 实例和实际输出表面内换皮；在正文外使用同一原生工具视图作反例。

Reason:
- 不改变原生滚动、回执、状态和工具树；避免影响检查器。

Verification:
- 系统提示旧圆角 0px，应用后 12px，原 141px 滚动上限保留。正文相关五个源码套件共 29 项通过、无跳过；后续桌面已通过 Electron 原生查找揭示，工具检查器调用跳转仍待验证。

### Step 3 Completed

Modified:
- `src/style.css`、`scripts/test-client.mjs`。

Changes:
- 在原生尾槽内对齐文件卡、计划、日程和提案的样式；专属 portal diff 另行限定。保留单文件形态、多文件默认四行、原 review 及交付文件操作槽。

Reason:
- 不隐藏第四行，也不补宿主没有的撤销／重应用或独立 Website 动作。

Verification:
- 多文件卡头旧值 60px，修正后 64px。尾卡及相邻 deliverables 定向 2 项通过、无跳过；涵盖单／多文件、悬停请求及缓存、原始索引、交付路径、日程／计划／提案、粗指针和隔离。

### Step 4 Completed

Modified:
- `src/style.css`、`scripts/test-client.mjs`。

Changes:
- 审批、提问、计划审阅三类原生内卡仅在 composer seat 中使用 16px 圆角、主题背景与局部焦点变量。

Reason:
- 保留 sticky shell、语义警告、审批仲裁、草稿和邻近 dock。

Verification:
- 原生审批 20px 的红测转绿；composer 和相邻上下文两项均通过、无跳过，包括键盘、合成中文 IME 事件、切会话、窄宽、只读与草稿。

### Step 5 — 首轮构建与功能验证（历史记录）

Changed:
- `lib/client.js` 由既有脚本生成；本文登记 Git 实际差异和验收证据。用户已批准的两处更正限于步骤 1–2 已列文件，不涉及宿主。

Summary:
- 保留已验证的候选产物，不提交或部署；将桌面功能实测与原版视觉对照分开。本轮未改暗色材料；用户随后批准该修正，见后续执行记录。

Verification:
- **环境：** Windows DSH `0.2.2-rc.5`，ASAR build `3f85d888b1297107937d9bd5b853f7e733e179a4`，Node `v24.19.0`，Chromium。初次默认 Edge 基线 447 通过、19 项启动失败；现有 Chromium 完整基线 466/466，无跳过。基线一度出现通知队列数量偶发失败，隔离及原样重跑通过，不修改通知。
- **最终源码和产物：** 五个正文源码入口 29/29（其中正文 work-steps 3/3），客户端定向 2/2；`npm run build` 退出 0；`FOLD_BUNDLE=1` 正文 3/3、客户端 2/2，连续开合再独立重复两次、各 1/1；`npm test` 470/470。以上最终命令全部退出 0，0 失败、0 跳过。首次正文产物的连续开合竞态（2 通过、1 失败）和说明文字 RED/GREEN 见批准记录。
- **差异与静态检查：** 比对构建前后 Git 差异及生成文件哈希，生成净差异只涉及 `lib/client.js`；相对基线只变动 `CSS_TEXT` / `BODY_CSS_TEXT`，两者与源码完全匹配。`git diff --check`、`git diff --cached --check`、两个测试脚本和 bundle 的 `node --check`、未跟踪本文的空白检查均通过。没有配置 lint 或 typecheck，不作通过声明。

#### Windows 桌面冒烟

- **实际产物：** 用全新隔离的 `DSH_HOME` / Electron `userData` 与回环合成模型，未使用日常配置或凭据。安装的 `lib/client.js` 与工作树逐字节相同（SHA-256 `703fbb23093548e5bd1156f43e04d6fbbf147ea9685ed4dcca882f50000faefa`）；两个实例均逐字比较实际注入的两份 CSS。桌面 `zh-CN`、`Asia/Singapore`。
- **图一：** 真的 PowerShell 后台任务结算和真的 goal 自动续跑各产生一张 native 卡。Windows 系统 100%（Win32 96 DPI，Electron DPR 1）、1280×820，正常行高 36px、宽 736px、间距 6px、图标 16/12px、可见顺序为标题→箭头→时间；鼠标、Enter/Space、ISO 时间、焦点和原始正文均核对。历史会话按标题重开再现两张卡，重启后时间仍一致。深色正文设置由 14 放大至 16px，标题随宿主设置放大、行高由 36 到 38px、时间无横溢；减少动态使用 Electron 的 `prefers-reduced-motion` 模拟，不等同 Windows 设置。
- **滚动与查找：** 流式输出增长 701px，底部间隙最终为 0；桌面标题搜索能重新打开同一会话。Electron 原生全文查找命中唯一的已折叠后台命令行，三层 `until-found` 折叠揭示，调用 ID 不变；首次查找探针未收回事件，不计入通过。
- **尾卡与输入区：** 真实原生文件工具写入五个一次性文件，默认四行、Space 展开五行后可收起，卡头/图标底座/桌面行分别 64/40/36px，圆角 12px。悬停显示真实 diff，点击已有文件行用宿主右栏审阅；单独验证交付卡与原生动作入口。首次 PowerShell 回放因运行环境没有 `Set-Content` 未生成文件，改用原生写入工具后复验；等待预览实际内容再断言。原生提问卡为 sticky、16px 圆角；在 720×720、右栏关闭时可滚到第 16 个选项，键盘收起/展开保留选择，并提交生成原生回执。右栏开启时曾挡住窄窗点击，不计为两者并存通过。
- **125% 渲染：** 在同一系统 100% 的显示器上以 `--force-device-scale-factor=1.25` 启动隔离 Electron，实测 DPR 1.25、1282×822 CSS px。两张通知重开后各一张，36px 行高、14px 标题、6px 间距、16/12px 图标及 Enter/Space、ISO 时间、原文均核对；新轮变更卡仍为 64/40/36px、四行，悬停 diff 和右栏审阅通过。宿主未在重启后返回旧轮变更卡，重新触发新轮只证明渲染/交互，不证明旧变更摘要恢复。CSS 0.5px 边在 DPR 1 / 1.25 分别计算为 1 / 0.8 CSS px，不等于系统 125% 已测试。

#### 视觉证据与未验收项

| 证据类别 | 结论 |
| --- | --- |
| 直接原版参照 | [Beacon audit](https://codex-design.beacon.host/audit/) 的 macOS Codex `26.901` 暗色实机裁片。变更卡原裁片 760×240，有效卡宽约 738px；DSH 暗色卡宽 736 CSS px（裁图 737×249）。几何对齐不等于材料对齐，首轮颜色取样见调整记录；预览裁图分别 680×425、689×114，内容和尺寸不同，不做像素级判定。 |
| DSH 专属映射 | 「后台任务状态更新」「继续执行目标」无同语义 Codex 卡；以原版线程披露行的尺寸和视觉层级为参考，保留 DSH 的来源、时间、正文和操作。 |
| 未验收 | 未在本机 Codex `26.1120.6357.0` 获取同状态截图。原生 Windows 系统 125%、系统级减少动态、真实中文 IME、工具检查器调用跳转、工作流内焦点、部分尾卡和输入覆盖层的桌面生命周期，以及当前窄窗与审阅右栏并存未通过或未测。没有原版三行的逐像素等价，也不模拟 rc.5 未提供的撤销/重应用或独立 Website 资源。 |

截图及对应桌面记录保留在临时验收目录 `native-cards-win-qa.Z4s4Q9`，不纳入源码差异。图一两张卡的截图为 `100-task-expanded.png` 和 `100-goal-expanded.png`；暗色对比使用 `100-dark-turn-tail-four.png` 和 `100-dark-diff-hover.png`。

### Step 5 — 获批的暗色修正与复验

Changed:
- `src/style.css`：限定暗色变更卡的卡头、文件区、展开行，以及专属悬停预览的头部和内容底色。
- `scripts/test-client.mjs`：现有原生 turn-tail 用例补测暗色取值、亮色不变、单文件卡头以及交付卡、原生工具和右栏审阅的隔离。
- `lib/client.js`：重建候选产物。相对首轮候选只变更 `CSS_TEXT`，`BODY_CSS_TEXT` 及其余生成文件不变。

Summary:
- 保留原生 HoverCard、行数和 review 路由。卡头仍由宿主处理 hover / focus，用新卡头底色计算原有的 3% 高亮；文件行和展开按钮仍使用宿主的交互态。
- 此次只修正已证实的暗色材料差异。同平台、同状态的 Codex 逐像素验收未做，图一两张卡仍是 DSH 专属语义映射。

Verification:
- **RED/GREEN：** 首次试跑仅因 Playwright 链式 `:scope … :has()` 定位超时；原生 DOM 可查询到预览标题，修正到已有路径标记的父元素后，在未改 CSS 时按预期报出五个暗色背景的差异（1 失败、0 跳过，退出 1）。局部修改后源码定向 2/2，通过且无跳过。
- **构建：** `npm run build` 退出 0，重建的 `lib/client.js` 为 855397 字节，SHA-256 `57516aa069662b3217bb9dba5b5d2990f640387be7cb6bad46e4779d46290c6a`；嵌入 CSS 与源码相符。隔离桌面安装文件逐字节相同，运行时两份样式文本也相同。
- **实机：** Windows DSH `0.2.2-rc.5`，暗色、`zh-CN`、1280×820 CSS px，系统 100%（Win32 96 DPI、DPR 1）。新轮由原生工具写入五个一次性文件，变更卡宽 736px，保持 64/40/36px、12px 圆角和键盘四→五→四行；悬停打开实际 diff，点击同一文件进入原生右栏且显示对应行。
- **截图对照：** 对照同主题、近宽的 Codex macOS `26.901` 原版裁片；变更卡头、文件区、展开行取样分别匹配 `#272727`、`#1b1b1b`、`#222222`，预览头部与内容底色匹配 `#2d2d2d`、`#181818`，已匹配的新增行 `#1f3124` 不变。DSH 两张裁图为 737×249 和 689×114；原版为 760×240 和 680×425。行数、内容、语言和系统不同，只记录上述取色与交互证据。
- **证据位置：** 临时目录 `native-cards-dark-pass.WxfvIg` 的 `100-dark-turn-tail-four-updated.png`、`100-dark-diff-hover-updated.png`、`desktop-evidence.json`。隔离桌面和回环模型已退出；不纳入仓库，不触及日常配置。
- **本轮最终回归：** `npm test` 470/470；`FOLD_BUNDLE=1` 正文 3/3、客户端 2/2，三组均退出 0，0 失败、0 跳过。两个测试入口和 bundle 的 JavaScript 语法检查、Git 空白检查及未跟踪计划的空白检查通过。Git 仍只有文件表列出的五项修改及本计划一项新增，未暂存。

## 本地合并复验

- 用户授权本地合入当前分支 `codex/codex-design-five-fixes`。在隔离工作树上以 `b777885` 为目标基线，合入功能提交 `8ff1d49`；未拉取、推送或部署。
- 源码和测试均自动整合，仅生成的 `lib/client.js` 冲突，使用合并后的源码重建。逐项核对两边的源码与测试变更完整保留，生成包除两份内嵌 CSS 外与目标基线一致。
- 合并候选构建退出 0，`npm test` 484/484；产物正文 3/3、客户端 2/2；0 失败、0 跳过。合并后的改动只涉及文件表所列六个路径。
- 目标目录的同任务旧计划已先备份；其他未跟踪文档不纳入合并。这里的回归基于合并候选，前文的桌面截图证据仍对应此前的隔离候选。
