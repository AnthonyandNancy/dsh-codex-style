# Implementation Plan

**Feature:** Codex Style 整轮折叠隐藏语义兜底与行跳过选择器收紧
**日期：** 2026-12-18（Asia/Singapore）
**状态：** Implemented — Verification recorded（2026-12-18）
**代码基线：** 当前分支 `codex-local-rendering` HEAD `f031027`；工作树干净（本计划涉及文件与调查时 `main` HEAD `3ad4e90` 一致）
**自检状态：** 已对照已确认需求、第一阶段调查结论与实际源码复核；Step 1 / Step 2 的回归断言已在仓库外临时副本中验证：应用本计划 CSS 前按预期失败，应用后通过（自检阶段未修改仓库产品代码）。
**宿主环境：** 本机安装 DSH Desktop `0.3.0-rc.3`；当前 desktop profile 的 bundle 包含 `dsh-perf-boost@0.2.5`，其持久化配置为 `lazyList: true`
**需求与方案依据：**
- 已确认需求：每轮会话完成后，工具/命令过程本应折叠隐藏，却在界面中直接显示；需从第一性原理定位根因并修复。
- 已完成代码调查与复现：折叠状态逻辑正确，直接触发源是第三方作者样式在聊天流列表子项上设置 `content-visibility: auto` / `visible`，覆盖了宿主用于 `hidden="until-found"` 的 UA `content-visibility: hidden` 规则；本插件自身的行跳过规则也存在同类未排除隐藏状态的写法。

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` after this plan is approved. Steps use checkbox (`- [ ]`) syntax for tracking. Do not modify product code before approval. Update `## 4. Changed Files Tracking` for every file actually changed, and append an `## Execution Log` entry after each Step.

## Global Constraints

- 本计划只修复整轮折叠在外部 `content-visibility` 优化规则下失效的问题，以及本插件行跳过规则未排除隐藏状态的同类风险。
- 不修改宿主 DSH、`dsh-perf-boost` 或其他外部插件；不修改 profile、安装包、package 版本、dist 产物。
- 不修改 `src/body.js` 中的折叠状态计算、`CodexTurnProcess` 渲染与点击逻辑、宿主 turn-process store 交互。
- 不改用 `display: none` 隐藏折叠组：必须保留宿主 `hidden="until-found"` 的浏览器查找与 `beforematch` 揭示能力。
- 不删除 `mountChatRowSkip`、`content-visibility` 行跳过或 `data-dsc-chat-laid-out` 机制。
- 不顺手修改本插件中与宿主 `foldedReplies` 重叠的 `data-dsc-turn-reply-hidden` 回复隐藏逻辑。
- 不新增依赖、配置项、通用抽象或新观察器；不进行无关重构。
- 只修改本计划列出的文件。`lib/client.js` 只允许由 `npm run build` 生成，禁止手改。
- 若执行中发现影响范围扩大、原计划不准确或需要修改额外文件，先暂停并追加 `## Plan Adjustment`，等待确认后再继续。

---

## 1. Goal

### 1.1 本次修改目标

1. 在正文效果启用时的聊天作用域内，恢复 `hidden="until-found"` 的隐藏语义：
   - 即使聊天流容器存在第三方作者规则（如 `.dpb-cv > * { content-visibility: auto; contain-intrinsic-size: auto ... }`，以及 `:nth-last-child(-n+4) { content-visibility: visible }`），折叠后的过程组根与过程行仍必须不可见且不占折叠高度。
   - 保留 `hidden="until-found"` 属性值，不将隐藏改为 `display: none`，确保浏览器查找与宿主 `beforematch` 揭示继续工作。
2. 收紧本插件行跳过的 CSS 规则，使其只在行真正可见时设置 `content-visibility: auto`，与 `dscChatRowEligible` 的 JS 资格判断一致。
3. 增加隔离回归测试，直接覆盖“外部 `content-visibility` 优化规则 + 整轮折叠”和“隐藏行不得命中行跳过规则”两个场景。
4. 通过 `npm run build` 重新生成受版本控制的 `lib/client.js`，确保安装/加载构建产物时也包含 CSS 修复。

### 1.2 不包含的内容

- 不修改 DSH 宿主源码或 CSS，不要求宿主将 `hidden="until-found"` 规则改为 `!important`。
- 不修改外部插件 `dsh-perf-boost` 的 `.dpb-cv` 规则；只在本插件作用域内提供防御性兜底，并记录上游根治建议。
- 不修改 `CodexTurnProcess`、`turnProcessOpen`、`setTurnProcessOpen`、`outerHidden`、`processHidden` 等折叠状态计算。
- 不修改 `dscBodySyncTurnReplies`、`dscBodyClearTurnReplies`、`data-dsc-turn-reply-hidden` 及 `src/body.css:99-100` 的回复隐藏策略。
- 不修改 `mountChatRowSkip` 的 JS 扫描、缓存、观察器和测量时序；只收紧其 CSS 应用条件。
- 不调整 `hidden="until-found"` 的宿主搜索揭示逻辑，不增加新事件监听。
- 不打包、不安装到 profile、不发布 npm 包、不提交或推送 Git。
- 不修复其他界面列表（侧栏会话列表、搜索结果、原生 Session Panel）的 `content-visibility` 行为。

### 1.3 成功标准

1. **折叠主流程：**
   - 在真实宿主 `ChatFlow` / `ChatGroupSeat` 夹具中注入等价外部规则：
     `[data-slot="conversation.chat.flow"] > * { content-visibility: auto; contain-intrinsic-size: auto 40px; }`
     与 `[data-slot="conversation.chat.flow"] > :nth-last-child(-n+4) { content-visibility: visible; }`。
   - 回合完成后回合头 `aria-expanded="false"`；过程组根保留 `hidden="until-found"`，计算样式 `content-visibility` 为 `hidden`，边界盒高度为 `0`，`isVisible()` 为 `false`；最终回答仍可见。
   - 点击回合头展开后过程组恢复可见；再次收起后仍满足上述隐藏断言。
2. **行跳过关联流程：**
   - 已具有 `data-dsc-chat-laid-out` 的行在设置 `data-turn-process-hidden` 后，计算 `content-visibility` 不得为 `auto`。
   - 同一行设置 `hidden="until-found"` 后，在 MutationObserver 清理标记之前，计算 `content-visibility` 必须已经是 `hidden`（UA 规则生效，不被本插件行跳过规则覆盖）。
   - 行恢复可见后，行跳过仍能正常重新生效。
3. **回归与构建：**
   - `scripts/test-body-work-steps.mjs`、`scripts/test-body-smoothing.mjs` 目标用例通过。
   - `npm test` 在可用环境中通过（记录实际 pass/fail/skip，不虚报因环境缺失而跳过的用例）。
   - `npm run build` 成功，`lib/client.js` 与源码一致；`FOLD_BUNDLE=1` 的构建产物折叠测试通过。
   - 现有整轮/局部组折叠、运行中/停止/出错/插话、无最终回答、最终回答保留测试不回归。

---

## 2. Current Understanding

### 2.1 当前实现方式

- **宿主状态与折叠：**
  - DSH `@deepseek-ai/dsh-client-ui-chat@0.3.0-rc.3` 的 `ChatNodeSeat` 根据 `ChatTurnProcessPresentation`、`ChatStoreState.turnProcesses` 与会话底部状态计算 `processOpen`、`foldable`、`turnProcess`。
  - `ChatGroupSeat` 独立计算 `outerHidden = foldCompleted && presentation?.turnClosed === true && spec !== undefined && !alwaysOpen && !storedOpen`。
  - `ChatNodeSeat` / `ChatGroupSeat` 通过 `useGroupAction` 调用 `useSearchableHidden`；隐藏时给宿主 `.flowItem` 或 `[data-chat-group-key]` 根节点写入 `hidden="until-found"`，恢复时移除该属性。
  - `searchable-hidden.ts` 中 `commit()` 只设置 `hidden` 属性，没有额外宿主样式表；因此 `hidden="until-found"` 依赖浏览器 UA 规则 `content-visibility: hidden` 生效。
- **插件渲染与投影：**
  - `src/body.js:16-61` 的 `CodexTurnProcess` 替换 `conversation.chat.node` 中 `turn-process` 渲染器，只消费宿主传入的 `turnProcess`，输出“已处理 …”文本、折叠箭头与 `aria-expanded`；点击时调用 `turnProcess.setOpen(!open)`。
  - `src/body.js:109-127` 的 `dscBodySyncTurnReplies` 与 `src/body.css:99-100` 独立隐藏折叠回合中的中间 Assistant 回复。
  - `src/body.js:756-995` 的 `mountChatRowSkip` 给通过资格检查的行设置 `data-dsc-chat-laid-out` 与内联 `contain-intrinsic-size`；`src/body.css:378-380` 对带 `data-dsc-chat-laid-out` 的 `[data-chat-flow-kind]` 行设置 `content-visibility: auto`。
- **外部性能插件：**
  - `dsh-perf-boost@0.2.5` 在 `lazyList: true` 时通过 `collectTargets()` / `pickListIn()` 查找直接子项达到 24 个以上的列表容器，并由 `markContainer()` 添加 `.dpb-cv`。
  - 其注入 CSS 包含：
    - `.dpb-cv > * { content-visibility: auto; contain-intrinsic-size: auto var(--dpb-cis, 220px); }`
    - `.dpb-cv > :nth-last-child(-n+4) { content-visibility: visible }`
  - 长会话聊天流容器（`[data-slot="conversation.chat.flow"]`）直接子项通常超过 24 个，过程组根节点是这些规则的直接命中目标。

### 2.2 数据流 / 调用链

1. 会话事件 → DSH Conversation 投影 → `ChatSnapshot`（节点、组、`ChatTurnProcessPresentation`）与 Session 级 Chat Store。
2. `ChatFlow` 根据 `entries` 渲染 `ChatNodeSeat` 与 `ChatGroupSeat`。
3. 回合结束时，宿主更新 `turnClosed=true`；`CodexTurnProcess` 从宿主收到 `turnProcess.open=false`，渲染带 `aria-expanded="false"` 的回合头。
4. 宿主 `ChatGroupSeat` 计算 `outerHidden=true`，经 `useSearchableHidden` 给组根写入 `hidden="until-found"`；`ChatNodeSeat` 同样给过程成员写入 `hidden="until-found"`。
5. 若聊天流容器带 `.dpb-cv`，`dsh-perf-boost` 的 `.dpb-cv > *` 作者规则把组根和行元素的 `content-visibility` 覆盖为 `auto`，`:nth-last-child(-n+4)` 甚至覆盖为 `visible`。`hidden="until-found"` 不再产生视觉隐藏。
6. 局部组正文仍由 `ChatGroupSeat` 的本地 disclosure 隐藏；中间回复由插件 `data-dsc-turn-reply-hidden` 的 `display:none` 隐藏。最终画面仅残留大量过程组头。

### 2.3 根因与证据

- **不是折叠状态错误：** 截图会话头显示向下箭头；隔离运行中观察到回合头 `aria-expanded="false"`，组根同时保有 `hidden="until-found"`，说明宿主已正确发出折叠状态。
- **是 CSS 级联覆盖：** `hidden="until-found"` 只依赖 UA 规则设置 `content-visibility: hidden`，该 UA 规则可被任意作者规则覆盖。在真实宿主 `ChatFlow` / `ChatGroupSeat` 与本插件源码组成的隔离夹具中，仅向聊天流父容器追加 `.dpb-cv > * { content-visibility: auto; contain-intrinsic-size: auto 40px; }`，整轮折叠后组根 `isVisible()` 即从 `false` 变为 `true`，与截图一致；不追加该规则时现有折叠测试全部通过。
- **需要重置占位尺寸：** 仅强制 `content-visibility: hidden !important` 时，作者规则中的 `contain-intrinsic-size: auto 40px` 仍可能让隐藏节点保留约一个行高的布局盒；必须同时重置 `contain-intrinsic-size: 0 0 !important`。
- **本机配置证据：** desktop profile bundle 包含 `dsh-perf-boost@0.2.5`；其 Local Storage 持久化配置为 `{"lazyList":true,...}`；其 README 说明“长对话省渲染”默认开启。
- **本插件的同类风险：** `src/body.css:378-380` 未排除 `[hidden]` / `[data-turn-process-hidden]`。虽然这次截图中的组根不是该规则直接命中（组根没有 `data-chat-flow-kind`），但它在观察器 `unmark()` 前会覆盖宿主隐藏语义，应在同一修复中收紧。

### 2.4 已确认的影响范围

- **直接代码改动：** `src/body.css`、`scripts/test-body-work-steps.mjs`、`scripts/test-body-smoothing.mjs`，以及由 `npm run build` 生成的 `lib/client.js`。
- **无需修改：** `src/body.js` 的折叠状态/渲染/回复同步/行跳过 JS；宿主 DSH 代码；外部 `dsh-perf-boost` 代码。
- **需要验证的关联消费者：** 宿主 `use-chat-viewport`、`use-chat-scroll`、`flow-motion` 对可见行高度的测量；插件 `mountBodyExpansion` 的展开动画；浏览器 `beforematch` 查找揭示；`foldedReplies` 两种策略下过程组与回复的显隐。

### 2.5 与已确认需求及方案的一致性

- **需求目标一致：** 已确认需求要求“回合完成后工具/命令过程本应折叠隐藏，不改变折叠语义”；本计划只恢复宿主 `hidden="until-found"` 被第三方作者 `content-visibility` 规则覆盖后的隐藏语义，不改变状态计算、文案、布局或用户手动开合选择。
- **范围最小：** 不改宿主与 `dsh-perf-boost` 的源码；上游根治建议（宿主为隐藏语义提供自身高优先级规则、`dsh-perf-boost` 排除 `[hidden]`）仅作为外部风险记录，符合本仓库可独立交付的最小修复边界。
- **不扩大行为变化：** 不改变 `foldedReplies`、运行中/停止/出错/插话与无最终回答的既有折叠策略，不顺手修改回复隐藏或行跳过 JS 实现。

---

## 3. Implementation Steps

### Step 1: 增加外部 `content-visibility` 优化下的整轮折叠回归测试

#### Target

- 文件：`scripts/test-body-work-steps.mjs`
- 位置：文件末尾，现有 `test('work steps distinguish whole-turn and local group folding', ...)` 之后新增独立测试
- 测试对象：真实宿主 `ChatFlow` / `ChatGroupSeat` + `CodexTurnProcess` + `mountCodexBody` + 外部作者 `content-visibility` 规则

#### Current Behavior

`scripts/test-body-work-steps.mjs` 目前只在无第三方 `content-visibility` 覆盖的夹具中验证整轮折叠。夹具中的聊天流容器是：

```js
h('div',{'data-slot':'conversation.chat.flow',style:{display:'contents'}},h(C.ChatFlow,{...}))
```

没有外部规则时，宿主 `hidden="until-found"` 通过 UA `content-visibility: hidden` 生效，组根 `isVisible()` 为 `false`；但加入等价 `dsh-perf-boost` 的作者规则后，组根会重新可见，现有测试无法捕获该回归。

#### Change

在 `scripts/test-body-work-steps.mjs` 末尾追加以下测试（保留现有测试不变）：

```js
test('external content-visibility optimization cannot defeat whole-turn fold', { skip }, async t => {
  const { page, errors } = await workStepsFixture(t);
  await page.evaluate(() => { finish('completed'); });
  await page.waitForFunction(() => document.querySelector('.dsc-body-turn__label')?.getAttribute('aria-expanded') === 'false');
  const header = page.locator('.dsc-body-turn__label');
  assert.equal(await header.getAttribute('aria-expanded'), 'false');

  // 模拟 dsh-perf-boost 的长列表内容可见性优化：直接子项 auto/固定占位，
  // 末尾 4 项 visible；两者都是作者规则，会覆盖 UA hidden="until-found" 的隐藏。
  await page.evaluate(() => {
    const style = document.createElement('style');
    style.id = 'fixture-external-content-visibility';
    style.textContent = [
      '[data-slot="conversation.chat.flow"] > * { content-visibility: auto; contain-intrinsic-size: auto 40px; }',
      '[data-slot="conversation.chat.flow"] > :nth-last-child(-n+4) { content-visibility: visible; }'
    ].join('\n');
    document.head.appendChild(style);
  });
  await page.waitForTimeout(100);

  const readGroups = async () => page.evaluate(() =>
    ['g', 'g2'].map(key => {
      const group = document.querySelector(`[data-chat-group-key="${key}"]`);
      const style = getComputedStyle(group);
      return {
        key,
        hidden: group.getAttribute('hidden'),
        visibility: style.contentVisibility,
        height: group.getBoundingClientRect().height
      };
    })
  );

  for (const group of await readGroups()) {
    assert.equal(group.hidden, 'until-found', `${group.key} keeps searchable hidden state`);
    assert.equal(group.visibility, 'hidden', `${group.key} ignores external content-visibility while folded`);
    assert.equal(group.height, 0, `${group.key} occupies no folded height`);
  }

  const finalAnswer = page.locator('[data-chat-node-key="a2"][data-chat-group-part="response"]');
  assert.equal(await finalAnswer.isVisible(), true, 'external optimization cannot hide the final answer');

  await header.click();
  await page.waitForFunction(() => document.querySelector('.dsc-body-turn__label')?.getAttribute('aria-expanded') === 'true');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('[data-chat-group-key="g"]').isVisible(), true, 'whole-turn expansion restores process group g');
  assert.equal(await page.locator('[data-chat-group-key="g2"]').isVisible(), true, 'whole-turn expansion restores process group g2');

  await header.click();
  await page.waitForFunction(() => document.querySelector('[data-chat-group-key="g"]')?.getAttribute('hidden') === 'until-found');
  await page.waitForTimeout(50);
  for (const group of await readGroups()) {
    assert.equal(group.hidden, 'until-found', `${group.key} returns to searchable hidden state`);
    assert.equal(group.visibility, 'hidden', `${group.key} remains hidden under external optimization after refold`);
    assert.equal(group.height, 0, `${group.key} occupies no height after refold`);
  }
  assert.equal(await finalAnswer.isVisible(), true, 'final answer remains visible after refold');
  assert.deepEqual(errors, []);
});
```

- [x] 在 `scripts/test-body-work-steps.mjs` 末尾加入上述测试。
- [x] 先不修改 `src/body.css`，运行该测试确认它因组根 `visibility !== 'hidden'` 或 `height !== 0` 而失败（实际命中 `visibility: visible`）。

#### Reason

先建立外部规则触发条件的自动化回归，确保修复不是靠移除性能优化或人工目测，而是明确满足“折叠状态在作者 `content-visibility` 规则下仍生效”。

#### Risk

- 新测试需要真实浏览器的 `content-visibility` 计算样式与 `getBoundingClientRect()`，依赖现有 `DSH_ASAR` / Playwright 跳过条件；未配置宿主 ASAR 时会按既有规则 skip，不伪造通过。
- 测试注入的是等价作者规则而非直接加载 `dsh-perf-boost`，因此不耦合外部插件类名；如果未来宿主将 `hidden="until-found"` 改为内联 `display:none`，该测试的 `visibility === 'hidden'` 断言可能需要按新宿主行为更新。

#### Verification

修复前运行：

```bash
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
  node --test --test-name-pattern='external content-visibility optimization' \
  scripts/test-body-work-steps.mjs
```

预期：**FAIL**，失败点应为 `g`/`g2` 的 `visibility` 为 `visible` 或 `height > 0`。

Step 3 完成后再运行同一命令，预期：**PASS**。

---

### Step 2: 增加行跳过规则不得覆盖隐藏状态的 CSS 回归断言

#### Target

- 文件：`scripts/test-body-smoothing.mjs`
- 测试：`test('chat row skipping caches measured heights, preserves exclusions, and relays after width settle', ...)`
- 插入位置：现有初始断言 `assert.equal(initial.nestedMarked, false);` 之后、替换 `f.answer` 的 `page.evaluate` 之前

#### Current Behavior

现有夹具已确认：
- `answer` 行在可见时会被标记 `data-dsc-chat-laid-out`，计算 `content-visibility` 为 `auto`；
- 创建时就带 `hidden` 的行不会被打标；
- 但现有断言没有覆盖“已经打标的行在隐藏属性出现后，行跳过 CSS 是否立即停止生效”。

`src/body.css:378-380` 当前选择器为：

```css
body[data-dsc-codex-body] [data-chat-flow-kind][data-dsc-chat-laid-out] {
  content-visibility: auto;
}
```

它没有排除 `[hidden]` 或 `[data-turn-process-hidden]`。在 `onRecords` 执行 `unmark` 之前，即使行已带隐藏语义，计算样式仍会被作者规则覆盖为 `auto`。

#### Change

在 `scripts/test-body-smoothing.mjs` 的初始断言之后插入以下断言：

```js
  const hiddenStyles = await page.evaluate(() => {
    const row = window.rowFixtures.answer;
    const visible = getComputedStyle(row).contentVisibility;
    row.setAttribute('data-turn-process-hidden', '');
    const processHidden = getComputedStyle(row).contentVisibility;
    row.removeAttribute('data-turn-process-hidden');
    row.setAttribute('hidden', 'until-found');
    const untilFound = getComputedStyle(row).contentVisibility;
    row.removeAttribute('hidden');
    return { visible, processHidden, untilFound };
  });
  assert.equal(hiddenStyles.visible, 'auto', 'visible laid-out row keeps row-skip optimization');
  assert.notEqual(hiddenStyles.processHidden, 'auto', 'row skip must not apply while whole-turn process hiding is requested');
  assert.equal(hiddenStyles.untilFound, 'hidden', 'row skip must not override searchable hidden rows');
  await page.waitForTimeout(50);
  await page.waitForFunction(() => window.rowFixtures.answer.hasAttribute('data-dsc-chat-laid-out'));
```

- [x] 在 `scripts/test-body-smoothing.mjs` 的初始断言后插入上述代码。
- [x] 先不修改 `src/body.css`，运行目标测试确认 `processHidden` / `untilFound` 断言失败（实际命中 `processHidden`）。

#### Reason

该断言在同一个 `page.evaluate` 调用中同步读取计算样式，故意抢在 MutationObserver 清理 `data-dsc-chat-laid-out` 之前，直接验证 CSS 选择器本身的资格条件，而不是只验证异步 `unmark` 的最终结果。

#### Risk

- 同步修改属性后触发 MutationObserver 清理与重新测量，因此脚本在断言后短暂等待并再次等待 `data-dsc-chat-laid-out` 恢复，避免影响后续“替换行高”步骤的时序。
- 该测试依赖 Chromium 对 `hidden="until-found"` 的 UA `content-visibility: hidden` 计算值；与宿主当前实现一致。
- `scripts/test-body-smoothing.mjs` 需要仓库既有的 Playwright 环境（`DSC_PLAYWRIGHT_PATH` 与可用浏览器通道 `DSC_BROWSER_CHANNEL`）；环境缺失时按脚本内建 skip 规则处理，不将 skip 记为通过。

#### Verification

修复前运行：

```bash
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
  node --test --test-name-pattern='chat row skipping caches measured heights' \
  scripts/test-body-smoothing.mjs
```

预期：**FAIL**，至少 `hiddenStyles.processHidden` 为 `auto` 或 `hiddenStyles.untilFound` 为 `auto`（自检临时副本中先命中 `processHidden`）。

说明：本命令需按仓库既有方式提供 Playwright 与可用浏览器通道（`DSC_PLAYWRIGHT_PATH` / `DSC_BROWSER_CHANNEL`）；环境缺失时脚本会 skip，不得把 skip 记为通过。

Step 3 完成后再运行同一命令，预期：**PASS**。

---

### Step 3: 在 `src/body.css` 增加隐藏语义兜底并收紧行跳过选择器

#### Target

- 文件：`src/body.css`
- 位置：第 377–380 行附近现有行跳过规则
- 模块：`BODY_CSS_TEXT`（由 `mountCodexBody` 注入到 `style[data-dsc-codex-body]`）

#### Current Behavior

当前 `src/body.css:377-380` 为：

```css
/* 只跳过已完成真实布局的离屏行；未标记、流式、折叠和活动行仍按正常流布局。 */
body[data-dsc-codex-body] [data-chat-flow-kind][data-dsc-chat-laid-out] {
  content-visibility: auto;
}
```

问题：
- `hidden="until-found"` 的隐藏依赖 UA 规则；`dsh-perf-boost` 等作者规则可设置 `content-visibility: auto` / `visible` 覆盖它。
- 本插件自己的行跳过规则也使用作者级 `content-visibility: auto`，没有排除隐藏行。

#### Change

把 `src/body.css:377-380` 替换为：

```css
/* 宿主用 hidden="until-found" 折叠过程内容；第三方懒渲染会以作者规则覆盖
   UA 的 content-visibility:hidden，折叠作用域内必须恢复隐藏语义并清零占位。 */
body[data-dsc-codex-body] :is([data-slot="conversation.chat.flow"], [data-chat-flow]) > [hidden="until-found"],
body[data-dsc-codex-body] [data-chat-group-key][hidden="until-found"] {
  content-visibility: hidden !important;
  contain-intrinsic-size: 0 0 !important;
}

/* 只跳过已完成真实布局且仍可见的离屏行；未标记、流式、折叠和活动行仍按正常流布局。 */
body[data-dsc-codex-body] [data-chat-flow-kind][data-dsc-chat-laid-out]:not([hidden]):not([data-turn-process-hidden]) {
  content-visibility: auto;
}
```

- [x] 用上述规则替换 `src/body.css:377-380`。
- [x] 不改动 `src/body.js`、`src/body.css` 其他规则。
- [x] 运行 Step 1、Step 2 的目标测试确认均通过。

#### Reason

- 新守卫只在 `body[data-dsc-codex-body]` 启用时生效，并只作用于聊天流直接子项与 `[data-chat-group-key]`，不依赖外部插件类名，因此能兜底任何在聊天流行上设置作者 `content-visibility` 的优化。
- 使用 `content-visibility: hidden !important` 而非 `display: none`，保留 `hidden="until-found"` 的可搜索隐藏协议与宿主 `beforematch` 揭示。
- 使用 `contain-intrinsic-size: 0 0 !important`，抵消 `dsh-perf-boost` 写入的 `auto var(--dpb-cis, 220px)` 或插件行跳过的内联 `auto Npx`，避免隐藏节点留下空白占位。
- 行跳过规则增加 `:not([hidden]):not([data-turn-process-hidden])`，与 `dscChatRowEligible()` 已排除隐藏状态的 JS 条件保持一致，消除本插件自己的覆盖风险。

#### Risk

- `!important` 必须严格限定在正文作用域与聊天流隐藏子项内；若未来其他组件故意用作者 CSS 覆盖 `hidden="until-found"` 来显示内容，本规则会恢复其隐藏，这是本需求的预期语义。
- 如果未来出现新的第三方规则也使用 `content-visibility: visible !important`，单靠本仓库兜底仍会失效，需要宿主或外部插件从根因修复。
- 隐藏时重置 `contain-intrinsic-size` 可能影响依赖 intrinsic 占位进行滚动补偿的第三方测量；修复后应有真实隐藏高度 0，宿主滚动/分页应基于此正确计算，需通过验证方案确认滚动锚点无跳动。
- 本守卫只恢复折叠隐藏语义，不改变 `dsh-perf-boost` 对可见行/可见组根的 `content-visibility: auto` 与 `contain-intrinsic-size`；外部优化对展开动画的测量影响属于外部插件与宿主协作范围，不在本次修改内。

#### Verification

运行：

```bash
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
  node --test scripts/test-body-work-steps.mjs scripts/test-body-smoothing.mjs
```

预期：**全部 tests 通过、0 失败、0 跳过**（在已配置宿主 ASAR 与浏览器时）。

---

### Step 4: 通过构建生成 `lib/client.js` 并验证构建产物路径

#### Target

- 文件：`lib/client.js`（仅由 `npm run build` 生成）
- 构建脚本：`scripts/build.mjs`（不修改）
- 验证：`FOLD_BUNDLE=1` 的 `scripts/test-body-work-steps.mjs`

#### Current Behavior

`lib/client.js` 是受 Git 跟踪的构建产物，其中内嵌 `BODY_CSS_TEXT = ${JSON.stringify(bodyCss)}`。只修改 `src/body.css` 不会让实际加载的 bundle 生效，必须运行构建脚本重新嵌入 CSS。

#### Change

运行：

```bash
npm run build
```

执行后检查：
- `lib/client.js` 已更新，且其 `BODY_CSS_TEXT` 包含新增的隐藏语义守卫与 `:not([hidden]):not([data-turn-process-hidden])`。
- `git diff --name-only -- lib` 只包含 `lib/client.js`；若其他生成文件发生非预期差异，暂停并更新 `Plan Adjustment`。

- [x] 执行 `npm run build`，生成 `lib/client.js`。
- [x] 检查 `lib/client.js` 中的构建输出包含新 CSS，且其他 `lib/*` 无意外改动。
- [x] 使用构建产物运行目标折叠测试。

#### Reason

让源码修改与受版本控制的客户端构建产物一致，避免实际加载 `lib/client.js` 的安装方式缺失修复。

#### Risk

- 构建会按脚本重写多个 `lib/*` 文件；正常情况下内容不变，Git 仅应显示 `lib/client.js`。如出现时间戳/生成差异影响其他文件，应先暂停确认。
- `FOLD_BUNDLE=1` 依赖 `lib/client.js` 暴露 `CodexTurnProcess,mountCodexBody,CSS_TEXT,bodyDuration`；若暴露接口变化，应暂停而非手改 bundle。

#### Verification

```bash
FOLD_BUNDLE=1 DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
  node --test scripts/test-body-work-steps.mjs
```

预期：**全部 tests 通过、0 失败、0 跳过**。

---

## 4. Changed Files Tracking

> 下表按实际代码修改结果登记；`lib/client.js` 仅由 `npm run build` 生成。

| File | Action | Change |
| ---- | ------ | ------ |
| `src/body.css` | Modify | 增加 `body[data-dsc-codex-body]` 作用域内的 `hidden="until-found"` 恢复规则（`content-visibility: hidden !important`、`contain-intrinsic-size: 0 0 !important`）；行跳过选择器增加 `:not([hidden]):not([data-turn-process-hidden])` |
| `scripts/test-body-work-steps.mjs` | Modify | 新增 `external content-visibility optimization cannot defeat whole-turn fold` 回归测试，覆盖外部作者规则下的整轮折叠、展开与再次折叠 |
| `scripts/test-body-smoothing.mjs` | Modify | 在行跳过夹具中加入 `[data-turn-process-hidden]` 与 `[hidden="until-found"]` 下的同步计算样式断言及观察器恢复等待 |
| `lib/client.js` | Modify | 由 `npm run build` 重新生成，嵌入更新后的 `BODY_CSS_TEXT`（仅替换对应 CSS 规则） |
| `docs/plans/2026-12-18-codex-turn-fold-hidden-semantics-implementation-plan.md` | Add | 新增本执行计划文档，并登记最终实际修改、验证结果与 Execution Log |

## 5. Verification Checklist

- [x] **主流程验证**
  - [x] 在真实宿主夹具注入 `.dpb-cv` 等价外部 `content-visibility` 规则后，整轮折叠仍隐藏过程组头与过程行（新增用例通过）。
  - [x] 回合头 `aria-expanded="false"`，组根保留 `hidden="until-found"`，计算 `content-visibility` 为 `hidden`，`getBoundingClientRect().height === 0`，`isVisible() === false`。
  - [x] 最终回答在外部优化规则存在时仍可见。
  - [x] 点击回合头展开后过程组恢复可见，再次点击收起后重新隐藏。
  - [ ] 真实 DSH 长会话（含 56 分钟回合/大量过程组）且 `dsh-perf-boost` 的 `lazyList` 开启/关闭实机验证：本轮按计划未打包/安装到 profile、未重启 DSH 实机；由等价外部规则夹具覆盖，记录为未覆盖手动验证。
- [x] **关联流程验证**
  - [x] 可见且已布局的行仍命中行跳过规则：计算 `content-visibility: auto`，内联 `contain-intrinsic-size` 保持原测量值。
  - [x] 行设置 `data-turn-process-hidden` 后不再命中行跳过规则（计算值不为 `auto`）。
  - [x] 行设置 `hidden="until-found"` 后，在 MutationObserver 清除标记前计算 `content-visibility` 即为 `hidden`。
  - [x] 展开/收起动画结束后，可见组恢复到自然高度，无 `contain-intrinsic-size` 残留空白（既有 `work-steps` 的 `verifySettled` 通过）。
  - [ ] 宿主 `use-chat-viewport` / `use-chat-scroll` 在叠加外部规则时的实际滚动锚点：本轮未做专项实机测量；全量既有测试无新增失败。
  - [ ] 浏览器查找（Ctrl+F）触发 `beforematch` 揭示：本轮未做手工浏览器验证；CSS 保留 `content-visibility: hidden` 而未改为 `display: none`。
  - [x] 运行中、正常完成、无最终回答、停止、出错：既有 `work-steps` 回归通过；中途插话（`hasInterleavedInput`）本次未单独执行且未被修改。
  - [ ] `foldedReplies: all` 与 `foldedReplies: final` 的两种策略切换：本次未修改该路径，未新增专项复核。
- [x] **边界情况验证**
  - [x] 外部规则包含 `:nth-last-child(-n+4) { content-visibility: visible }` 且组根落入该范围时仍隐藏（新用例的 `g` / `g2` 位于 5 个直接子项的末 4 项）；`.dpb-cv` 的 ≥24 子项触发阈值属外部插件，未单独构造。
  - [ ] 历史记录重新加载时首帧已处于 `hidden="until-found"` 的组根不短暂露出：未单独构造该时序验证。
  - [x] 快速连续展开/收起：既有 `work-steps` 的 `rapid open-close-open` 回归通过；组内大量工具调用/单组多行未单独构造。
  - [x] 正文效果卸载后兜底规则不生效：守卫全部限定在 `body[data-dsc-codex-body]`；既有 `work-steps` 结束处验证该属性被移除。
  - [x] 仅作用于正文聊天流作用域，不影响侧栏/搜索/原生 Session Panel：选择器限定在聊天流直接子项与 `[data-chat-group-key]`；全量测试无新增失败。
- [x] **Test**
  - [x] 新回归修复前：work-steps 目标测试 FAIL（`visibility: visible`）；smoothing 目标测试 FAIL（`processHidden: auto`），均符合预期。
  - [x] `DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' DSC_PLAYWRIGHT_PATH='C:/Users/guojl/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright' DSC_BROWSER_CHANNEL=chrome node --test scripts/test-body-work-steps.mjs scripts/test-body-smoothing.mjs`：**32 pass，0 fail，0 skipped**。
  - [x] `FOLD_BUNDLE=1 DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' node --test scripts/test-body-work-steps.mjs`：**4 pass，0 fail，0 skipped**。
  - [x] 全量 `DSH_ASAR=... DSC_PLAYWRIGHT_PATH=... DSC_BROWSER_CHANNEL=chrome npm test`：**750 tests，723 pass，24 fail，3 skipped**；24 个失败均位于 `test-client.mjs` 与 `test-host-signatures.mjs`，在未修改基线 `f031027` 上对同一两文件复跑得到完全相同的 24 个失败（317 tests，293 pass，24 fail），确认非本次修改引入；3 个 skipped 为需要 `DSC_BASE` 的会话切换样式等价测试。
- [x] **Build**
  - [x] `npm run build` 成功；`git diff --name-only -- lib` 仅包含 `lib/client.js`。
  - [x] `lib/client.js` 仅 2 行替换，已嵌入新增隐藏守卫与收紧后的行跳过选择器。
- [x] **Lint**
  - [x] 仓库 `package.json` 无 `lint` 脚本；确认并记录，不虚报 lint。
- [x] **Typecheck**
  - [x] 仓库 `package.json` 无 `typecheck` 脚本；`node --check scripts/test-body-work-steps.mjs`、`node --check scripts/test-body-smoothing.mjs` 与 `git diff --check` 全部通过，不虚报 typecheck。

## Plan Adjustment

当前无。执行期间若发现影响范围扩大、原计划不准确或需新增/修改额外文件，将在此记录原计划、新发现、调整原因与新增范围，并暂停等待确认后再继续。

## Execution Log

### Step 1 Completed

Modified:
- `scripts/test-body-work-steps.mjs`

Changes:
- 新增 `external content-visibility optimization cannot defeat whole-turn fold` 测试，注入外部 `content-visibility:auto/visible` 与 `contain-intrinsic-size` 规则，断言折叠、展开和再次折叠时组根、最终回答与可搜索隐藏状态。

Reason:
- 先以回归测试锁定第三方懒渲染规则覆盖宿主 `hidden="until-found"` 的问题。

Verification:
- 修改 CSS 前运行目标测试：**FAIL**，`g ignores external content-visibility while folded` 得到 `visible` 而非 `hidden`。

### Step 2 Completed

Modified:
- `scripts/test-body-smoothing.mjs`

Changes:
- 在现有行跳过夹具中加入 `data-turn-process-hidden` 与 `hidden="until-found"` 的同步计算样式断言，并等待观察器恢复 `data-dsc-chat-laid-out`。

Reason:
- 直接验证行跳过 CSS 选择器不得覆盖两种隐藏状态，避免异步 `unmark` 掩盖问题。

Verification:
- 修改 CSS 前运行目标测试：**FAIL**，`row skip must not apply while whole-turn process hiding is requested` 得到 `auto`。

### Step 3 Completed

Modified:
- `src/body.css`

Changes:
- 增加 `body[data-dsc-codex-body]` 作用域内针对聊天流隐藏子项的 `content-visibility: hidden !important` 与 `contain-intrinsic-size: 0 0 !important` 兜底规则。
- 行跳过规则增加 `:not([hidden]):not([data-turn-process-hidden])`。

Reason:
- 恢复宿主 `hidden="until-found"` 的隐藏语义并消除残余占位，同时与本插件行跳过 JS 的资格判断保持一致。

Verification:
- `node --test scripts/test-body-work-steps.mjs scripts/test-body-smoothing.mjs`：**32 pass，0 fail，0 skipped**（含新增回归与既有折叠/行跳过测试）。

### Step 4 Completed

Modified:
- `lib/client.js`（`npm run build` 生成）

Changes:
- 重新构建客户端 bundle，嵌入更新后的 `BODY_CSS_TEXT`；构建仅改变 `lib/client.js`。

Reason:
- 让受版本控制的构建产物与 `src/body.css` 保持一致。

Verification:
- `npm run build` 成功；`git diff --name-only -- lib` 仅 `lib/client.js`，`git diff --numstat -- lib` 为 `2 2 lib/client.js`。
- `FOLD_BUNDLE=1 DSH_ASAR=... node --test scripts/test-body-work-steps.mjs`：**4 pass，0 fail，0 skipped**。
- 全量 `npm test`：**750 tests，723 pass，24 fail，3 skipped**；基线 `f031027` 上 `test-client.mjs` + `test-host-signatures.mjs` 复跑同样为 24 fail，确认无新增失败。
- `node --check` 两个修改后的测试文件通过；`git diff --check` 通过；仓库无 lint/typecheck 脚本。
