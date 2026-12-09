# Implementation Plan

> **后续：** 以下是原圆环方案的历史执行记录；未解决的来源验证留在该方案内，后续改用宿主投影的实现与验收见[圆环与分层背景信息窗口计划](../superpowers/plans/2026-12-09-codex-composer-context-window.md)。

- **主题：** Codex 风格的输入区上下文圆环与背景信息窗口
- **状态：** 已获批执行；Step 3 因安装版桌面未提供可验证的统计注册来源而阻塞。保留原生界面，未进入 Step 4。
- **调查基线：** 内层仓库 `codex/codex-design-five-fixes` @ `e7066c2`；已读取 Windows DSH `0.2.2-rc.5` 的安装包源码。本文路径相对于内层仓库。
- **技术栈：** DSH/Cordis 客户端槽位、React `h()` 和 portal、现有 CSS tokens、Node.js ≥20、`node:test` 和 Playwright/Chromium。
- **执行方式：** 审批后按 Superpowers `executing-plans` 顺序执行；行为改动按 `test-driven-development` 做红测、最小实现、绿测。保留工作区原有文件。只改下列步骤列出的文件；不自行提交、合并或部署。发现范围变化、合同与计划不符或必须修改额外文件时，先写入 **Plan Adjustment**，停下等待重新批准。

## 1. Goal

- 把输入卡下方的「会话步骤／命中缓存」收进模型选择器**左侧**的单枚圆环。收起时不显示数字或胶囊标签；圆弧只表示**上下文窗口占用**，不是会话步骤、命中率或 Todo 进度。
- 悬停或键盘聚焦出现图三的三行摘要：「背景信息窗口」、占用百分比、已用／总量。鼠标点击、键盘激活或触屏打开同一入口的非模态详情，保留宿主上下文构成、原会话统计、缓存与用量下钻，以及宿主「精简／详细」设置。浅、深色和原图按同一缩放核对，不能把裁图像素直接写成 CSS 尺寸。
- **成功标准：** 支持的 composer 只有一个可见入口，无重复旧环或空统计行；统计值和设置行为与原生一致；无有效占用时用中性环和不可用文案，不假装 0%；兼容条件失效、插件卸载或未绑定会话时，原生展示按宿主裁决正常恢复。窄窗仍可选模型和发送／停止；统计下钻与父面板正常独立关闭。

**不包含：** 不改宿主 `app.asar`、Agent／计量／日志／压缩、模型路由、权限、输入和提交回调、统计设置存储、聊天逐轮或独立统计视图。不上移、替换或重排 `conversation.input.dock` 的 Todo／Goal／Queue；不改顶部会话摘要。无新 Host RPC、运行时依赖、全局 Tooltip 皮肤、额外配置或未来抽象。

## 2. Current Understanding

| 模块 | 当前实现、数据所有者与调用链 | 变更边界 |
| --- | --- | --- |
| 输入卡和底栏 | 安装版 `dsh-client-ui-conversation/src/client/skeleton/InputBar.tsx:536–545` 在右工具组渲染 `conversation.input.right`，紧接着是 `conversation.input.model`；活动模式会隐藏这一工具组。`:596–600` 在 `[data-composer-dock]` 渲染 `conversation.composer.dock`（仅已绑定的常规 composer），再直接渲染 `ContextMeter`。末尾 dock 与 `[data-composer-card]` 同父；空 dock 也可能有 display:contents 的槽位锚，不一定命中 `:empty`。 | 新按钮用公开的 Session list 槽；不复制 InputBar，不挂进模型 picker，也不手挪 React 管理的宿主节点。旧环不是可用同 ID 覆盖的条目。 |
| 上下文占用 | Agent 准备实际请求路由，容量变化时持久化 `request/context`。`dsh-token-meter/src/usage-projection.ts` 用结算的 Provider 用量确定 `pressureTokens`，再按内容增减（包括压缩）估算 `projectedTokens`；`contextWindow` 是最近记录的路由容量。`context-occupancy.ts` 优先 `projectedTokens ?? pressureTokens`。切模型到下一次请求之间，容量和用量样本可以来自不同时点；UI 不自行绑定选中的模型。 | `useProjection('contextPressure')` 只读，百分比 0–100%，不采用缓存比、累计 Token 或模型选择器数据。 |
| 上下文构成 | `contextBreakdown` 的 `systemTokens`／`toolsTokens`／`messageTokens` 是启发式构成，不保证相加等于上述用量。原 `ContextMeter.tsx` 使用 14px SVG，点击打开构成面板；不作为可直接导入的公开客户端组件。 | 保留可用的构成与近似语义；不把构成求和作为 SVG 分母或计费值。 |
| 会话步骤 / 缓存 | `dsh-session-stats/src/projection.ts` 折叠 `step/end`、工具与结算事件。`dsh-token-meter` 把整个持久日志中的请求尝试汇总为 `tokenUsage`，由 `StatsPills.tsx` 消费。步骤无投影时才从已结算的聊天窗口节点回退；缓存分子是缓存读，分母是未缓存输入 + 缓存读 + 缓存写，输出不计入分母。 | 复用 `ActivityPill` / `UsagePill` 原组件及格式化、空值、计时、缓存精度和下钻，不复制算法或折叠逻辑。 |
| 框架与设置 | Host baseline、projection frame → 每个会话的 `projection-store.ts` → 槽位的标准 `useProjection` 和 `useChat`。安装版 `ui-chat/src/client/apply.ts:341–350` 注册 `activity` / `usage`，顺序 0/1，`locale: 'chat'`，共用 `inject: statPillInject`；后者的 `hooks.performanceUsage` 绑定宿主同一个 live store。原生下钻是 body portal，用 `--dsh-stat-…` 连接所属的触发器及对话框；关闭由宿主处理。 | 子列表仍是 Session scope，由 renderer 注入会话、聊天和语言。只复制两条已确认的宿主注册描述，不执行原 `inject`、不读私有设置、不抢第三方同 ID 的胜出者。原生逐轮与独立统计消费者不变。 |
| 插件构建与浮层 | `src/client.js::apply`、`src/todo.js::mountCodexTodo/TodoProgressRing`、`src/chrome.js::useSlotVersion` 提供生命周期、SVG 和注册订阅先例。`src/client.js::Popover` 已有 portal、边界、焦点、`extraRoots`；其默认 top 为右对齐，不支持“原生子对话框先处理 Escape”。`src/style.css:66` 预留 20px，宿主 CSS 也有 dock 最小高度。 | 新 module 使用既有 bundle 和 `--cx-*`。两份语言 JSON 只作为 `scripts/build.mjs` 输入，嵌入 `lib/client.js`，无安装器清单、运行时文件读取或新 locale export。 |
| 视觉证据 | 用户图二：约 12px 可见环，模型控件左侧、同轴。图三：浅色界面上近黑圆角面板，图中本体约 178×70 像素、前两行灰而末行亮白。[design.md](https://codex-design.beacon.host/design.md)、[CSS](https://codex-design.beacon.host/codex-design.css)、[组件](https://codex-design.beacon.host/components/#composer-footer-controls)、[审计](https://codex-design.beacon.host/audit/)可核验工具行及通用 tooltip，未找到本控件专用样式或对应 SVG，通用浅色 tooltip 白底不适用于图三。 | 优先对齐用户截图；深色使用局部 Codex tooltip tokens 再实测。沿用现有 SVG 圆弧几何即可，不引入图像资产或访问个人浏览器。 |

## 3. Implementation Steps

### Step 1 — 确认真实宿主接入合同和回退基线

#### Target

只读取证：`docs/plans/2026-12-09-codex-composer-context-ring-implementation-plan.md`（记录版本、DOM 和基线）；安装版 `InputBar`、`ActivityPill`、`UsagePill`、`ContextMeter`，及 `scripts/test-client.mjs::openModelPickerAsar` 的宿主加载方式。

#### Current Behavior

有源码证据证明槽位的声明、分支和两条统计注册；仍需确认实际运行中的 registrant、渲染节点、子槽位注入、主题和窗口行为，不能只凭视觉截图或测试 mock。

#### Change

- [ ] 审批后跑 `git rev-parse --short HEAD && git status --short --branch && git diff --name-only`；比对列出的文件，保留已有未跟踪计划。如其他工作已改变同位置的契约，先调整并停下。用临时测试 profile 或隔离 fixture，不修改日常配置。
- [ ] 在 DSH `0.2.2-rc.5` 验证 `conversation.input.right` 是 Session list，且提供 `useProjection`、`useChat` 和所属 `sessionId`，确实位于模型之前；从 ledger 记录两条原生 winner 的 **实际 registrant 字符串**、locale、order、共享 inject 及是否有 store／children。核对子列表声明由新右槽条目拥有，可由 renderer 按同一 binding 注入；不可用则记录并暂停，不把 `renderSlot` 当成可任意调用宿主槽位的 API。
- [ ] 对有数据、缺容量和无会话三种状态确认 dock 中 `[data-slot="conversation.composer.dock"]`、两个 `[data-composer-stat]` 的结构，以及旧环直系节点的 `style.anchorName` 前缀 `--dsh-context-`。点进原生统计下钻，记录按钮的 `aria-expanded`、`--dsh-stat-` 和子对话框 `style.positionAnchor` 的关联。对图二／图三记录缩放、裁图、间距和取样位置；深色不声称有未经验证的相同截图。
- [ ] 为真实宿主测试提供 `DSH_ASAR`，必要时指定 `DSC_PLAYWRIGHT_PATH` 和 `DSH_BROWSER_EXECUTABLE`；用现有模型选择器和 Todo 浏览器用例做基线：
  `node --test --test-name-pattern='model picker keeps original|Todo portal preserves' scripts/test-client.mjs`。若刚检出的受跟踪 bundle 与源码不同，先确认基线来源，不直接覆盖别人的产物。

#### Reason

先证实最容易随宿主版本变化的两处接缝：原生条目复用和旧环识别；同时固定已有输入区行为供后续对照。

#### Risk

源代码和当前装载客户端版本可能不同；模拟槽位验证不了真实 renderer 授权。没有真实宿主、无法证明原生来源或不能隔离 profile 时，记录未验证项与原因，不进入会隐藏原生入口的步骤。

#### Verification

真实宿主和当前 Git baseline 有记录；两组统计原本可打开；上述浏览器用例确实执行而非跳过。留下后四步要使用的原生 registrant、DOM 合同和截图测量证据。

### Step 2 — 实现同排入口、上下文读数和构建接入

#### Target

新增 `src/composer-context.js::deriveComposerOccupancy/ComposerContextRing/mountComposerContext`、`locale/composer-context/zh.json`、`locale/composer-context/en.json`。修改 `src/client.js::apply`、`scripts/build.mjs` 和 `scripts/test-client.mjs::loadClientExports` 的测试调用；由构建更新 `lib/client.js`，不手改。

#### Current Behavior

`src/client.js` 注册模型和 Todo，但不向右侧槽位贡献用量环。宿主原生环在 dock，Todo 环是独立组件且有任务专用动画。

#### Change

- [ ] 写测试 `composer context derives occupancy from provider projections`，沿用完整 bundle 的 `loadClientExports`。红测要报函数或行为缺失，不把环境错误当红测：

```js
const { derive } = await loadClientExports(
  'derive: typeof deriveComposerOccupancy === "function" ? deriveComposerOccupancy : null');
assert.equal(typeof derive, 'function');
assert.deepEqual({ ...derive({ projectedTokens: 145000, pressureTokens: 110000, contextWindow: 258000 }) },
  { used: 145000, capacity: 258000, percent: 56 });
assert.equal(derive({ pressureTokens: 0, contextWindow: 128000 }).percent, 0);
assert.equal(derive({ pressureTokens: 20, contextWindow: 20 }).percent, 100);
assert.deepEqual({ ...derive({ pressureTokens: 21, contextWindow: 20 }) },
  { used: 21, capacity: 20, percent: 100 });
for (const pressure of [undefined, { pressureTokens: 10 }, { contextWindow: 100 },
  { projectedTokens: NaN, contextWindow: 100 }, { pressureTokens: -1, contextWindow: 100 },
  { pressureTokens: 10, contextWindow: 0 }, { pressureTokens: 10, contextWindow: Infinity }]) {
  assert.equal(derive(pressure), null);
}
```

- [ ] 实现最小纯函数 `deriveComposerOccupancy(pressure) → {used, capacity, percent} | null`。0 是合法已用值；满环只钳制百分比，不改原 Token 值：

```js
function deriveComposerOccupancy(pressure) {
  const used = pressure?.projectedTokens ?? pressure?.pressureTokens;
  const capacity = pressure?.contextWindow;
  if (!Number.isFinite(used) || used < 0 || !Number.isFinite(capacity) || capacity <= 0) return null;
  return { used, capacity, percent: Math.min(100, Math.round(100 * (used / capacity))) };
}
```

- [ ] `apply` 使用 `ctx.inject(['slots', 'locale'], mountComposerContext)`，和模型目录等服务无关。用 `ctx.slots.inject('conversation.input.right', ...)` 注册唯一 ID `codex-style:composer-context`，默认 priority，末端 `order: 1000`；声明自有 child `codex-style.composer-context.stats` 为 `{kind:'list', scope:'session'}`，并指定 `locale:'codexStyleComposerContext'`。不改同槽其他贡献及隐藏条件。
- [ ] Session entry 只对当前绑定读取 `useProjection('contextPressure')`，为交互子组件挂 `key: sessionId`。用真 `button type="button"`、图标 `aria-hidden`、可读名称及 `aria-haspopup="dialog"`。空绑定不渲染。中性状态只有 track；0% 有 track 但读出 0%。SVG 参考 Todo 的 `viewBox="0 0 12 12"`、`cx=cy=6`、`r=5`、`pathLength=100`、`strokeDasharray=100`、`strokeDashoffset=100-percent`、从十二点起，采用专用 class，**不调用** Todo 专有计时及动效。按图校准 stroke，收起时只显示图形。不在仅完成此步时启用新入口：由后续详情绑定与 dock 兼容检查共同放行，避免暂时出现两个入口。
- [ ] 两份字典键一致：`context.title`（「背景信息窗口」／`Context window`），`context.used`（「已用 {percent}%」／`{percent}% used`），`context.tokens`（「{used} / {total} Token」／`{used} / {total} tokens`），`context.unavailable`（「用量暂不可用」／`Usage unavailable`），`context.system`、`context.tools`、`context.messages`（系统提示词、工具定义、对话消息及对应英文）。读取 `src/composer-context.js` 及两个 JSON，在 `scripts/build.mjs` 主客户端模板内拼入源码和 `COMPOSER_CONTEXT_MESSAGES`，沿用 `new Script` 语法校验 + `lib/client.js` 单一产物；用 `ctx.effect(() => ctx.locale.register(...))` 负责装卸。
- [ ] 增加 `composer context registers a session right entry`，从模块的 inject 回调断言只注册一次、正确 child 声明、移除后原条目不变。构建后回读内置两份字典，防止开发时能用但已安装 bundle 读不到文案。

#### Reason

把数据读数、挂载和国际化锁在输入区，与模型配置、宿主设定及任务圆环解耦；先验证投影口径再接管展示。

#### Risk

切会话时复用旧 local state、原生 compact 布局被撑开、暂无数据误显示 0%。没有通过第三、四步兼容门槛时保持原生。

#### Verification

`npm run build` 后运行 `node --test --test-name-pattern='composer context' scripts/test-client.mjs`。记录预期红测、实现后零失败；至少验证同一投影从 undefined → 56% → undefined，模型目录不可用时不报错、不写配置。

### Step 3 — 复用原生统计并实现图三摘要与点击详情

#### Target

`src/composer-context.js::readNativeComposerStats/bindComposerContextStats/ComposerContextPanel`；`src/client.js::Popover` 的加性选项；`scripts/test-client.mjs` 的 registry 生命周期与 ASAR 浏览器夹具；`lib/client.js` 仅构建生成。

#### Current Behavior

原生两条统计在旧 dock 消费 Session scope、Chat locale 及同一性能设置。原生统计下钻独立 portal；共享 `Popover` 默认上方右对齐、捕获 Escape 并还焦，不能原样处理上下层关系。

#### Change

- [ ] 写红测 `composer context preserves native registration faces`：用原生描述 fixture 比对新子槽位注册的 `component`、`inject`、`locale`、`order`；外部同 ID 胜出、缺失、再注册、卸载都要验证，`inject` 用 spy 保证未被插件手动求值。另写红测 `composer context preview and drilldown keep their owners`，覆盖 hover、focus、touch click、Escape 与焦点回归；先在可控的兼容 fixture 启用入口，生产入口仍等 Step 4 放行。
- [ ] `readNativeComposerStats(slots, chatRegistrant)` 从 `entriesOfSlot('conversation.composer.dock')` 取当前 winner（不是原始 ledger 的首行）。只接受 Step 1 记录的原生 registrant、`locale === 'chat'`、明确的 `activity/usage` 和 `order:0/1`、同一 `inject` 函数、可用的 component，且不带 store 或 children 的原生合同。遇第三方覆写、条目缺失或合同变化，返回 `null`，**不绕过 winner**。定点绑定规则：

```js
// statsReady 是插件装载作用域内的 snapshot store，只发布注册就绪状态。
function bindComposerContextStats(ctx, statsReady, chatRegistrant) {
  const dockName = 'conversation.composer.dock';
  const detailName = 'codex-style.composer-context.stats';
  return ctx.slots.inject(detailName, () => {
    let sources = null;
    const disposers = [];
    const clear = () => {
      statsReady.set(null);
      for (const dispose of disposers.splice(0).reverse()) dispose();
      sources = null;
    };
    const sync = () => {
      const next = readNativeComposerStats(ctx.slots, chatRegistrant);
      if (next && sources && next.every((entry, index) => entry === sources[index])) return;
      clear();
      if (!next) return;
      try {
        for (const entry of next) disposers.push(ctx.slots.register({
          name: detailName, id: entry.options.id, order: entry.options.order,
          locale: entry.locale, inject: entry.inject
        }, entry.component));
      } catch (error) {
        clear();
        console.warn('codex-style: 无法复用输入区原生统计', error);
        return;
      }
      sources = next;
      statsReady.set(sources);
    };
    const stop = ctx.slots.subscribe(dockName, sync);
    sync();
    return () => { stop(); clear(); };
  });
}
```

- [ ] 从父条目在交互面板内调用 `renderSlot('codex-style.composer-context.stats', {})`，不把 foreign slot 的 render 函数、组件 hook 或缓存移出原会话。详情中发现自己的 `[data-slot-error]` 则按当前会话及注册版本降级为原生，直到绑定或注册更新；不在关闭状态常驻一份额外统计组件。用 `useProjection('contextBreakdown')` 显示有数据的构成，标出近似值；不把估算相加成为总用量。保留宿主原有构成顺序（系统提示词、工具定义、对话消息），无投影不渲染该分组；逐轮统计正文不变。
- [ ] 实现 `closed → preview → details` 局部状态。鼠标 hover 可短延迟（以设计测量为准，从 200ms 起校准），键盘焦点直接查看预览；鼠标焦点不重复弹出。预览三行、非交互 `role="tooltip"`，不抢焦点，`aria-describedby` 只关联当前已挂载摘要。未知占用显示标题和不可用，不显示假百分比或假容量。点击／Enter／Space／触屏打开 `role="dialog"`（非模态）并更新 `aria-expanded`、`aria-controls`；详情包括摘要、已有上下文构成及原生统计。失焦离开时关闭预览，Tab 在详情中不陷获；停用、解绑、切会话或工具组隐藏时取消定时器与卸载浮层。预览允许指针跨过锚点与浮层的间隙，离开两者则收起；Escape 关闭后不因程序还焦立刻重开。
- [ ] `Popover` 只新增调用方显式选择的 `placement: 'top-center'` 及 `deferEscape(event)`；现有默认行为保持。定位沿用其 portal、resize/scroll 监听和面板测量：按按钮中心水平对齐，左右夹在 12px 边界内；上方够用优先上方，否则下翻到可用空间较大的一侧，面板 `maxHeight` 不超过该侧可用高度，details 允许滚动。复用 `fitAnchorViewport` 处理锚点离开布局；preview 传 `autoFocus:false`，`role="tooltip"` 不设焦点位。用 `anchorGap` 表示图二／图三按同一缩放校准的间隔，不改其他菜单缺省值。
- [ ] 下钻打开时，`extraRoots` 仅加入与本面板 `[data-composer-stat]` 的 `--dsh-stat-…` 完全相等的 `style.positionAnchor` 的子对话框；以现有 `.current` ref 界面在事件时解析，避免抓取无关外部 dialog。父层 Escape 检查事件归属后，若自己的原生下钻展开，把位于子对话框的焦点还给对应统计按钮，`deferEscape(event)` 返回 true，不阻止事件，由原生关子层。第二次 Escape 关闭父层并还焦到仍可见的环；外部点击不夺回用户已点到的焦点。模型菜单和其他 portal 不计入点内范围。
- [ ] 三行摘要按 `title → used → tokens` 居中排版，数值沿用宿主 K/M 显示习惯（不足千不缩写、缩放后 ≥100 取整数，其余一位小数），预计量标近似；详单由宿主自行做精确分组和缓存计算。不新增运行时语言依赖，非中英文使用宿主字典回退规则。

#### Reason

三行摘要能贴图三，详情保留图一原有能力。由 renderer 继续绑定同一个宿主偏好和 Session scope，比复制统计、读 DOM 文本或维护第二套设置更可靠。

#### Risk

原生细节不是独立公共组件导出；`StoredEntry` 上读到的注册描述仍可能随版本变化。原生下钻有自己的 capture/click 与 Escape 逻辑，少做一层归属判定就会误关闭或抢焦点。不能证明子槽位授权、焦点或数据口径时，不用手工对象组装或 DOM 搬运兜底，记录 Plan Adjustment。

#### Verification

`npm run build && node --test --test-name-pattern='composer context' scripts/test-client.mjs`。复刻宿主条目必须用已有 registry/ASAR 夹具加真实临时 profile 验证；检查 live 精简／详细切换一次就同时影响对应展示，活动项无耗时、只有缓存或无计费用量时，与旧 dock 显示一致。子层内点击、第一／二次 Escape、相邻会话切换和解绑均有自动化断言；宿主本体验证隐式注入，mock 通过不能代替。

### Step 4 — 校准视觉与替换旧 dock，执行整体验证

#### Target

`src/composer-context.js::useComposerContextDock` 的局部兼容适配；`src/style.css` 的 composer dock 和 `[data-dsc-composer-context-*]` 规则；`scripts/test-client.mjs`、`scripts/test-theme.mjs`；`lib/client.js` 由构建更新。

#### Current Behavior

旧统计条可与第三方贡献同槽。宿主环无公开挂载标记，专用定位前缀是当前安装版可识别的接缝。即使统计暂无内容，宿主和插件都为常规 composer 保留高度。

#### Change

- [ ] 先加红测 `composer context replaces only the same composer readings` 和 CSS 断言：双 composer fixture 中，只在有合规入口的一侧替换；未知同槽条目仍可见，空壳锚点不留竖向占位；版本标记不符、源条目被替换或组件卸载时恢复。继续通过 `scripts/test-theme.mjs` 的 hero 与 Todo 样式约束。
- [ ] 在会话内以自身的无布局 marker 找 `closest('[data-composer-card]')`，只查该 card 的同父 `:scope > [data-composer-dock]`。接管需同时满足：该 occurrence 有 session binding 和标准读取钩子、工具组可见且不在 `hidden`／`inert` 祖先下、详情已注册且来自已核实的同一对 native winner、没有正在打开的原生详情；占用已知则旧环应有**唯一**匹配（直系 span + 原生 dialog button + inline `--dsh-context-`），占用未知则不应有旧环。已知旧环应出现却未识别、重复候选、slot error 或 anchor 失效时回退整块，不留半替换状态。用 marker 查 card，不以“先画出按钮才检查可见”为前提，也不用模型标签文本找位置。
- [ ] 只标记当前 native dock outlet 的直系 `[data-composer-stat="activity"]`／`"usage"`（允许宿主因 compact 或缺数据不渲染某项）和已识别旧环，使用组件所有的 `data-dsc-composer-context-replaced`。判空只把已标记节点、注释、纯空白及**经验证**的空 `conversation.composer.dock` 锚视为无内容；未知节点一律保留布局：

```js
function hasRemainingComposerDockContent(dock, nativeOutlet, replaced) {
  const hasContent = node => {
    if (replaced.has(node)) return false;
    if (node.nodeType === 3) return node.textContent.trim() !== '';
    if (node.nodeType !== 1) return false;
    return node !== nativeOutlet || Array.from(node.childNodes).some(hasContent);
  };
  return Array.from(dock.childNodes).some(hasContent);
}
```

- [ ] 把 `data-dsc-composer-context-empty` 只标在同一已接管且无剩余内容的 dock。CSS 只在 `body[data-dsh-codex-style]` 和 `[data-slot="conversation.composer.bar"]` 范围隐藏标记的原生项；只在 empty 标记时重置 dock 的 `display/min-height/padding`，保留现有 hero `:empty` 规则及未接管时的占位。不接管时不出现新可见入口或空 flex item；不删宿主 DOM、不改全局 `[role=tooltip]`、不改整个 dock 的注册表。
- [ ] 复用已有 resize/卸载清理模式：监听当前 dock 的必要子树变化（包含原生按钮开合）、工具组的 `hidden` 和当前卡挂载／尺寸；不扫全页或监听页面流式正文。注册重绑、不再符合条件及 effect 清理时移除本次设置的标记、关闭窗口、断开监听；只在替换集合发生变化时更新。旧原生开着时先保持原样，关闭后再接管，不让失去锚点的原生 dialog 留在 body。原位原生统计不卸载，打开新详情才挂载其第二个消费者，但两套入口不能同时可见。
- [ ] 用专用样式匹配环的可见尺寸、右组同轴、小间距、无实色底、键盘焦点和稳定的 hit area；环不得把模型或发送按钮挤出。三行摘要仅该 tooltip 使用图三的浅色黑底及灰／白层级、圆角／阴影从 `--cx-*` 和图像取样校准；深色用局部 tooltip 表面。对重用的 `.dsc-menu` 只加自身变体，不改变其他面板。遵循 `prefers-reduced-motion`，首帧不闪现错位，动画不会延迟数值。按 Step 1 记录的比例留桌面叠图，复核高 DPI 和窄窗。
- [ ] 跑整体验证、检查生成文件差异、填 Execution Log。若安装器实际要求额外文件，或必须动共享布局、宿主、其他模块才能符合要求，停在本步而不是临时追加文件。

#### Reason

只有在替代入口真实可用且可访问时才收起原生；移除的只是空统计行和重复展示，不影响主输入区或第三方扩展。

#### Risk

旧环接缝可能漂移；局部 CSS 可能被宿主 min-height 更高特异度覆盖；展开活动控制、侧栏调整或缩放会移动锚点；额外订阅和观察器可能给流式渲染增加负担。真实宿主及 fallback 测试都必须通过，不因视觉对齐跳过。

#### Verification

运行 `npm run build`、`node --test scripts/test-client.mjs scripts/test-theme.mjs`、`npm test`，并执行第 5 节真实 DSH 验收。修改前的复现必须失败在预期断言，修改后目标没有 skip、零失败；其他 skip 如实列出。跟踪文件差异只涉及第 4 节允许范围；无运行时文件读取、无安装器改动。

## 4. Changed Files Tracking

下表仅记**已发生**的改动，按 `codex/composer-context-ring` 工作树相对 `e7066c2` 的实际文件状态填写。未提交。

| File | Action | Change |
| --- | --- | --- |
| `docs/plans/2026-12-09-codex-composer-context-ring-implementation-plan.md` | Add | 执行规格、变更跟踪与真实桌面阻塞记录。 |
| `src/composer-context.js` | Add | 会话占用值、圆环注册、原生统计复用及浮层交互草稿；兼容入口未放行。 |
| `locale/composer-context/en.json` | Add | 英文摘要与详情字典。 |
| `locale/composer-context/zh.json` | Add | 中文摘要与详情字典。 |
| `src/client.js` | Modify | 接入会话圆环；为共享 Popover 增加选择性居中定位和 Escape 委托。 |
| `scripts/build.mjs` | Modify | 将组件和两份字典打进客户端 bundle。 |
| `scripts/test-client.mjs` | Modify | 占用值、注册、原生统计与浮层的单测和安装版 ASAR 夹具。 |
| `lib/client.js` | Modify | 构建生成，包含截至 Step 3 暂停点的产品变更。 |

**批准的产品与测试范围：** Add `src/composer-context.js`、`locale/composer-context/zh.json`、`locale/composer-context/en.json`；Modify `src/client.js`、`src/style.css`、`scripts/build.mjs`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`、构建生成的 `lib/client.js`；无 Delete。此表之外的文件须走 Plan Adjustment。

## 5. Verification Checklist

- [ ] **主流程：** 确认环在模型左侧且是唯一可见入口；已用 `145,000 / 258,000` 取整 `56%`，概要三个层次与图三一致。真实鼠标、键盘、触屏分别能读取，不要求 hover 才能发现详情。对照宿主确认步骤、时延、缓存比分子／分母和精确用量值不变，「精简／详细」即时生效。
- [ ] **关联流程：** 模型及推理强度菜单、长模型名、按宽收缩、附件、权限、发送／停止、回到底部与正文宽度、活动工具组、Todo／Goal／Queue、会话摘要、第三方同槽贡献均无行为回归。在窄窗、两侧栏开合、缩放和字号变化时，工具行和详情不超出视口。
- [ ] **边界情况：** 正常 0%、满 100%、超过容量、无容量、无计费输入、缓存部分／接近 100% 的部分命中／全量命中、请求失败与重试、压缩／分页、切换模型后请求尚未发出、切换会话／断联／解绑、活动模式隐藏、配置缺位与第三方覆盖均有断言或人工记录。缺值不冒充 0%，不串会话。已打开值更新不闪退；兼容失败与禁用主题恢复原布局。
- [ ] **浮层／视觉：** 同缩放与图二、图三对照（记录光学框和视口），浅／深色、中文／英文、普通与减弱动效、窄窗翻转、焦点、指针跨空隙、只关闭自己的子层及 Escape／还焦行为。既有模型菜单、其他 popup 和原生逐轮详情照常使用。
- [ ] **Build：** 依赖已就绪后跑 `npm run build`；该脚本用 `vm.Script` 解析产物。检查 `lib/client.js` 确含两语言、CSS 和新组件；不要手改产物。其他构建文件有额外差异时停下核对来源。
- [ ] **Test：** `node --test scripts/test-client.mjs scripts/test-theme.mjs`，再 `npm test`。在 Git Bash 通过 `export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'` 提供版本基线；没有可探测的 Playwright 或 Chromium 时按实际提供 `DSC_PLAYWRIGHT_PATH`、`DSH_BROWSER_EXECUTABLE`。记录失败和跳过计数；本功能目标浏览器用例跳过不可算通过。
- [ ] **Lint：** 基线 `package.json` 未提供独立 lint 命令。复核后执行 `git diff --check`，并检查新增文件的空白和编码；注明不是运行了 linter，不新增 lint 配置。
- [ ] **Typecheck：** 基线为 JavaScript，未提供独立 typecheck 命令。不添加配置或声称静态类型检查通过；执行 `node --check src/composer-context.js && node --check src/client.js && node --check scripts/build.mjs`，以构建解析和真实宿主 fixture 补充语法及运行时合同验证。
- [ ] **报告：** 从实际 Git 差异、第 4 节和 Execution Log 汇总 `Implementation Result`，列出 Changed Files、Completed Steps、Verification Result（含 skip）、Remaining Risks、Final Summary（含未做内容和与 Mini Plan 的符合度）。

## Plan Adjustment

- **原计划：** 用 Step 1 的 ASAR 夹具得到的 `@deepseek-ai/dsh-client-ui-chat` 作为 `activity`／`usage` 胜出条目的来源校验。
- **新发现与证据：** Windows DSH Desktop `0.2.2-rc.5` 的隔离 profile 中，两条统计及非 Chat 的 `conversation.composer.bar`、`conversation.input.attachments` 同用 `registrant: "WC"`。两条统计其余形状符合预期：顺序 0／1、`chat` locale、React memo、同一 inject、无 store／children。安装版 SlotRegistry 将 Cordis fiber 显示名写进诊断字段；胜出记录不带 fiber 或包 ID。加载器知道包 ID，但没有公开的记录到包 ID 映射；安装版 Chat 客户端也不导出统计组件或注册描述供身份比较。
- **调整原因：** 用户确认先核实可验证的来源；没有可靠来源则保留原生。目前不能依据共享诊断标签或条目形状确定归属，不能硬编码 `WC`、绕过第三方 winner、改宿主或以复制统计代替复用。
- **新增修改范围与恢复条件：** 此调整只增加隔离取证和本计划记录。保留原有兼容门，未进入 Step 4。若宿主后续暴露稳定的包来源标识或可比较的原生注册身份，再用桌面真实加载及第三方同 ID 胜出夹具验证，之后继续 Step 3。

## Execution Log

### Step 1 Completed

- **Changed:** 无产品文件；ASAR 取证在独立临时夹具中执行，基线构建未改动跟踪文件。
- **Summary:** 验证同一 Session binding 的右槽和子槽授权、模型相邻、旧 dock 及原生下钻锚点；核对无占用数据及无会话行为。夹具所得来源标识仅适用于该加载方式，已由上述桌面取证纠正，不能作为桌面来源证据。
- **Verification:** 基线模型／Todo 定向浏览器测试 6 通过、0 失败、0 跳过；当时全量 342 通过、0 失败、19 跳过。

### Step 2 Completed

- **Changed:** 新增 `src/composer-context.js` 和两个字典；修改 `src/client.js`、`scripts/build.mjs`、`scripts/test-client.mjs` 和构建生成的 `lib/client.js`。
- **Summary:** 接入当前会话的占用读数和圆环注册，保持隐藏直到原生统计复用和本地兼容检查通过。
- **Verification:** 缺少读数函数和右槽注册时观察到红测；构建后 `composer context` 定向测试 4 通过、0 失败、0 跳过，且 `git diff --check` 通过。

### Step 3 Blocked

- **Changed:** `src/composer-context.js`、`src/client.js`、`scripts/test-client.mjs`、构建生成的 `lib/client.js`；用户确认来源复核后只更新本计划，不放宽产品来源检查。
- **Summary:** 统计复用、摘要、详情与归属交互已在 ASAR 夹具实现，真实桌面来源合同不满足。Step 4 的局部 dock 标记和最终样式都未开始。
- **Verification:** 两个 Step 3 红测先因入口行为缺失而失败。随后 ASAR 定向测试 6 通过、0 失败、0 跳过（夹具启用尚未发布的入口和临时层级规则）。真实桌面用独立 profile 和回环模型生成了 56% 样本；复验即使仅在探针中放开 Step 4 的定位门，来源检查仍拦住新入口，原生两条统计及 56% 环均可见。未在桌面通过新详情和视觉验收。
- **Regression:** `node --test scripts/test-client.mjs scripts/test-theme.mjs` 为 81 通过、1 失败、0 跳过。齿轮第三方分组的既有断言在整个 bundle 禁止出现 `entry.component`；Step 3 的原生统计复用触发了这条断言。没有改动该断言或齿轮功能。`npm test` 为 344 通过、2 失败、19 跳过；另一失败为工作步骤动画断言（全量报 shell detail，独立复测报 process narration），该测试默认使用未改动的 `src/body.js`、`src/body.css`，不加载本次构建产物。
- **Build / syntax:** `npm run build` 成功；`git diff --check`、新增文件 UTF-8 与行尾空白检查、`node --check`（组件、客户端源码、构建脚本和 bundle）通过。生成包包含两份字典且生产兼容门仍关闭。仓库未配置独立 lint／typecheck。
