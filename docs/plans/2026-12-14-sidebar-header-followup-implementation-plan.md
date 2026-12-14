# Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Feature:** 左侧栏固定扩展项移到「更多」上方，并隐藏顶部官方会话面板入口  
**Date:** 2026-12-14  
**Branch:** `codex-performance-followup`  
**Starting HEAD:** `787321d`

## 1. Goal

### 本次修改目标

让插件自有左侧轨道中的固定扩展面板，包括 Forge 的「代码评审」，显示在「更多」上方，并与「更多」保持与其它图标一致的 `4px` 间距。

隐藏顶部官方会话面板入口：该按钮在子智能体活动时显示为“子智能体 N”，视觉上与 Codex 顶部重复。

### 不包含

- 不修改 DSH 宿主、`app.asar`、Forge 插件注册或 `sidebar.panellist` 契约。
- 不修改「更多」页面、固定/取消固定流程、扩展面板点击处理或宿主生命周期。
- 不重构 `useNativeExtensionNavigation` 的整体设计。
- 不删除或修改 DSH 官方 Session Panel 的注册、内容、状态或面板本身，只隐藏其顶部入口。
- 不修改子智能体命名代码；第 2 条需求已经由现有 `entry.label` 优先逻辑满足，本次只做回归确认。
- 不提升版本号、不修改安装器、不推送远程。

### 成功标准

1. 固定 Forge「代码评审」后，实际轨道顺序为：
   `首页 → 定时任务 → 自定义 → 代码评审 → 其它固定扩展项 → 更多`。
2. 原生扩展导航的行数、顺序、图标、点击、右键固定和内部滚动行为保持不变。
3. 扩展项为 0、1、多个以及窗口高度不足时，「更多」都位于扩展区域之后且可见，不与扩展按钮重叠。
4. 顶部官方会话面板入口 `[data-session-panel-toggle]` 在插件 Codex header 生效时不可见；插件自有会话摘要入口 `[data-dsc-session-summary-trigger]` 保持可见。
5. 子智能体摘要继续以 `label`（智能体描述）作为显示名，优先于 `name` 和 `displayTitle`。
6. `npm run build`、定向回归和相关现有测试通过，工作树只包含本计划声明的文件。

### Global Constraints

- 源码和测试只修改：`src/chrome.js`、`src/style.css`、`src/header.css`、`scripts/test-client.mjs`、`scripts/test-header-tabs.mjs`。
- `lib/client.js` 只允许由 `npm run build` 生成，不手工编辑。
- 保持现有轨道 `36px` 图标、`4px` 间距和原生 panellist 的 React 所有权。
- 不搬移、不复制宿主 React 所拥有的 DOM。
- 不新增与本次需求无关的抽象、状态或依赖。

## 2. Current Understanding

### 2.1 左侧栏当前调用链

1. DSH Forge 通过 `sidebar.panellist` 注册「代码评审」：
   - panel id：`forge-review`
   - order：`20`
   - 原生条目包含图标、选中状态、点击和 pin 行为。
2. `usePanelDirectory(ctx)` 读取并按 order 排序全部 `sidebar.panellist` 项。
3. `useNavigationDirectory(ctx, sidebar)` 计算：
   - `panels`：全部已注册面板；
   - `hasMore`：是否存在 `entry-customization` 动作；
   - `pins`：固定/未固定状态；
   - `pluginRows`、`pinnedTaskRows`。
4. `makeNavigationRail` 当前渲染顺序：
   `首页 → 定时任务 → 自定义 → 更多 → extension anchor`。
5. `useNativeExtensionNavigation` 给原生 panellist 按钮加标记，并把原生 nav 以 fixed 定位覆盖到 extension anchor：
   - `--dsc-extension-top` 来自锚点顶部；
   - `--dsc-extension-height` 来自锚点高度；
   - 原生 nav 超出高度时内部滚动。
6. 由于 extension anchor 当前位于「更多」之后，所有固定扩展项都被排到「更多」下方，形成截图中的错误顺序。

### 2.2 子智能体命名当前调用链

1. 父会话投影：`projectionsBySession[parentSessionId].values.subagentCatalog`。
2. DSH 子智能体工具把工具参数 `description` 写入 catalog 的 `label`。
3. `selectSummarySubagents` 当前生成：
   ```js
   title: [entry.label, entry.name, id].find(summaryText)
   ```
4. 会话摘要概览和详情均消费同一个 `row.title`。
5. 现有测试已证明：当 `label: 'Review changes'`、`name: 'reviewer'`、`displayTitle: 'Message title'` 同时存在时，两处均显示 `Review changes`。

### 2.3 顶部官方“子智能体 N”入口

1. DSH 的 `@deepseek-ai/dsh-client-ui-session-panel` 注册
   `SessionPanelToggle` 到 `conversation.session.header.utilities`：
   - slot id：`session-panel`
   - order：`-10`
   - 根按钮带稳定宿主属性 `data-session-panel-toggle`。
2. 当子智能体活动源处于运行状态且 Session Panel 收起时，该按钮的 island 内容显示为：
   - 子智能体图标
   - `子智能体`
   - 活动计数，例如 `4`
3. 插件当前的 `createConversationHeaderPresenter` 已把该 slot 的父容器标记为
   `data-dsc-header-utilities`；插件自有会话摘要按钮标记为
   `data-dsc-session-summary-trigger`。
4. 仅隐藏 `[data-dsc-header-utilities] [data-session-panel-toggle]` 即可移除截图中的官方入口，
   不会命中插件自有摘要按钮。
5. 宿主没有公开的“只隐藏 island 中 subagent part、保留同一按钮其它内容”的过滤接口；
   通过哈希类名或文本选择器只隐藏计数会破坏宿主布局。因此本次按“隐藏整个官方入口”处理。

### 2.4 已确认影响范围

- 必须改动：轨道 DOM 顺序、锚点保留高度、锚点空态、原生 nav 高度来源。
- 必须改动：Codex header 生效时的官方 Session Panel 顶部入口可见性。
- 可能受影响：固定/取消固定、扩展项增删、窗口缩放、侧栏折叠、底部更新提示留白、官方 Session Panel 可达性。
- 不改动：Forge 注册、DSH 宿主 API、官方 Session Panel 内容/注册、子智能体 catalog、摘要命名逻辑、locale。

## Plan Adjustment

- **原计划：** 调整左侧轨道，使固定扩展项位于「更多」上方；子智能体命名只做现有实现验证。
- **新发现：** 用户补充要求隐藏顶部官方的“子智能体 N”入口。定位到该入口实际是 DSH
  `SessionPanelToggle`，渲染为 `[data-dsc-header-utilities]` 内的
  `button[data-session-panel-toggle]`；其可见文案来自子智能体 activity island。
- **为什么需要调整：** 新需求不在原 Mini Plan 的轨道顺序范围内，必须增加 header 样式和对应测试。
- **新增修改范围：**
  - `src/header.css`：仅在插件 Codex header 激活时隐藏官方 Session Panel 切换按钮。
  - `scripts/test-header-tabs.mjs`：断言隐藏规则存在，且不会隐藏插件自有摘要入口。
  - 构建产物 `lib/client.js` 随 `npm run build` 更新。
- **不采用的做法：**
  - 不修改或卸载宿主 `session-panel` slot 注册。
  - 不按“子智能体”文本或哈希 CSS 类名匹配。
  - 不隐藏 `conversation.session.header.utilities` 整列。
- **范围确认：** 本调整会隐藏整个官方“会话面板”顶部按钮，而不只是其中的子智能体计数徽标；
  这是当前宿主 DOM 下最稳定、最小的隐藏边界。

## 3. Implementation Steps

### Step 1

#### Target

- 文件：`scripts/test-client.mjs`
- 文件：`scripts/test-header-tabs.mjs`
- 模块：
  - `railFixture`
  - `navMeasureBrowser`
  - 轨道结构测试
  - 原生扩展导航清理测试
  - 新增扩展锚点浏览器测试
  - 新增生成 CSS 断言

#### Current Behavior

- 轨道测试只验证图标和标签，没有断言 extension anchor 与「更多」的 DOM 顺序。
- `navMeasureBrowser` 的锚点快照不包含新增的高度变量和空态标记。
- 原生导航清理测试不覆盖 extension anchor 的新增内联变量/属性。
- 没有覆盖 0 行扩展项时锚点回到 `0px` 并隐藏的行为。
- 没有断言生成的 CSS 将锚点设为可收缩的固定行高槽位。
- header 测试没有断言官方 Session Panel 顶部入口被隐藏，也没有保护插件自有摘要入口不被误伤。

#### Change

1. 扩展 `railFixture` 的导出，暴露纯高度计算函数：

   ```js
   const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
     .replace(
       '    return module.exports;',
       'module.exports.fixture = { makeNavigationRail, extensionNavigationHeight, PrototypeIcon, PROTOTYPE_ICONS }; return module.exports;'
     );
   ```

2. 在现有 `rail uses the ChatGPT artwork and switches only available source states` 用例中增加：

   ```js
   const {
     makeNavigationRail, extensionNavigationHeight, PrototypeIcon, PROTOTYPE_ICONS
   } = await railFixture();

   assert.deepEqual(
     [0, 1, 2, 4].map(extensionNavigationHeight),
     [0, 36, 76, 156]
   );

   // 现有 rail 创建逻辑之后：
   const railChildren = rail.children[0].children;
   const anchorIndex = railChildren.findIndex(node =>
     node?.props?.className?.split(' ').includes('dsc-extension-navigation-anchor'));
   const moreIndex = railChildren.findIndex(node =>
     node?.props?.['data-dsc-preview-trigger'] === 'more');

   assert.ok(anchorIndex >= 0, 'extension navigation anchor exists');
   assert.ok(moreIndex >= 0, 'More exists');
   assert.equal(moreIndex, anchorIndex + 1, 'More follows extension navigation');
   assert.match(
     railChildren[anchorIndex].props.className,
     /dsc-extension-navigation-anchor--above-more/
   );
   ```

3. 在 `navMeasureBrowser` 中给扩展按钮容器加稳定 id：

   ```html
   <nav>
     <div id="nm-extension-entry">
       <button aria-label="Extension">
         <span data-slot="sidebar.panellist"><svg width="20" height="20"></svg></span>
         <span>Extension</span>
       </button>
       <button aria-label="Unpin">Pin</button>
     </div>
     <button aria-haspopup="menu">More</button>
   </nav>
   ```

4. 扩展 `navMeasureBrowser` 的快照和测试接口：

   ```js
   const attrs = [
     'data-dsc-extension-nav',
     'data-dsc-extension-entry',
     'data-dsc-extension-hidden',
     'data-dsc-extension-row',
     'data-dsc-extension-pin',
     'data-dsc-extension-glyph',
     'data-dsc-extension-label',
     'data-dsc-extension-empty',
     'title'
   ];
   const props = [
     '--dsc-extension-left',
     '--dsc-extension-top',
     '--dsc-extension-width',
     '--dsc-extension-height',
     '--dsc-extension-content-height'
   ];
   const nodes = [nav, ...nav.querySelectorAll('*'), anchor];
   ```

   在现有 `window.navMeasure` 对象中追加以下字段，保留已有
   `paint`、`rect`、`counts`、`reset`、`geometry`、`before`、`snapshot`、
   `focus`、`unmount` 和 `workload` 不变：

   ```js
   anchor,
   removeExtension: () => {
     stage.querySelector('#nm-extension-entry')?.remove();
   },
   ```

5. 新增浏览器测试：

   ```js
   test('native extension anchor reserves row height and clears the empty state', {
     skip: modelPickerBrowserSkip
   }, async t => {
     const { page, errors, consoleErrors, failedRequests } = await navMeasureBrowser(t);
     const result = await page.evaluate(async () => {
       const f = navMeasure;
       await f.paint();
       const mounted = {
         height: f.anchor.style.getPropertyValue('--dsc-extension-content-height'),
         empty: f.anchor.hasAttribute('data-dsc-extension-empty')
       };
       f.removeExtension();
       await f.paint();
       return {
         mounted,
         empty: {
           height: f.anchor.style.getPropertyValue('--dsc-extension-content-height'),
           marked: f.anchor.hasAttribute('data-dsc-extension-empty')
         }
       };
     });

     assert.deepEqual(result.mounted, { height: '36px', empty: false });
     assert.deepEqual(result.empty, { height: '0px', marked: true });
     assert.deepEqual(errors, []);
     assert.deepEqual(consoleErrors, []);
     assert.deepEqual(failedRequests, []);
   });
   ```

6. 新增生成 CSS 测试：

   ```js
   test('rail extension slot keeps native row rhythm and collapses when empty', async () => {
     const { CSS_TEXT } = await loadClientExports('CSS_TEXT');
     assert.match(
       CSS_TEXT,
       /\.dsc-extension-navigation-anchor--above-more\s*\{[^}]*flex:\s*0 1 var\(--dsc-extension-content-height/
     );
     assert.match(
       CSS_TEXT,
       /\.dsc-extension-navigation-anchor--above-more\[data-dsc-extension-empty\]\s*\{\s*display:\s*none/
     );
   });
   ```

7. 在 `scripts/test-header-tabs.mjs` 新增：

   ```js
   test('Codex header hides only the official Session panel toggle', async () => {
     const { HEADER_CSS_TEXT } = await fixture();
     assert.match(
       HEADER_CSS_TEXT,
       /\[data-dsc-header-utilities\]\s+\[data-session-panel-toggle\]\s*\{[^}]*display:\s*none !important;/
     );
     assert.doesNotMatch(
       HEADER_CSS_TEXT,
       /\[data-dsc-session-summary-trigger\][^{}]*\{[^}]*display:\s*none !important;/
     );
   });
   ```

#### Reason

先固定以下契约，避免实现只调整视觉顺序却遗漏生命周期或高度边界：

- 扩展锚点必须直接位于「更多」之前；
- `n` 行扩展项必须占用 `n * 36 + (n - 1) * 4` 的高度；
- 0 行时必须回到 `0px` 并标记为空；
- 新增的锚点样式和属性必须随组件卸载恢复。

#### Risk

- 测试读取的是生成后的 `lib/client.js`，在源码实现和 `npm run build` 之前应预期失败。
- `railFixture` 暴露尚未实现的高度函数时，新增用例会因函数缺失失败，这是预期的红灯。
- 修改 `navMeasureBrowser` 快照会同时影响现有清理和性能用例，必须确认后两者仍通过。

#### Verification

- [ ] 运行红灯测试：

  ```powershell
  Set-Location 'D:\code\ai\dsh-codex-style\dsh-codex-style'
  $env:DSH_ASAR='D:\Program Files\DeepSeekHarness\resources\app.asar'
  node --test --test-name-pattern='rail uses the ChatGPT artwork|native extension anchor reserves row height|rail extension slot keeps native row rhythm' scripts/test-client.mjs
  ```

- [ ] 预期：新增断言失败，失败原因是尚未实现锚点顺序、高度变量或 CSS；不是测试夹具语法错误。

- [ ] 运行 header 红灯测试：

  ```powershell
  node --test scripts/test-header-tabs.mjs
  ```

- [ ] 预期：新增 header 用例失败，因为当前 `HEADER_CSS_TEXT` 尚无官方 Session Panel 入口隐藏规则。

### Step 2

#### Target

- 文件：`src/chrome.js`
- 函数：
  - 顶层常量与 `extensionNavigationHeight`
  - `useNativeExtensionNavigation`
  - `makeNavigationRail`
- 文件：`src/style.css`
- 选择器：
  - `.dsc-extension-navigation-anchor--above-more`
  - `.dsc-extension-navigation-anchor--above-more[data-dsc-extension-empty]`

#### Current Behavior

- `makeNavigationRail` 先渲染「更多」，再渲染 extension anchor。
- anchor 使用 `flex: 1`，原生扩展导航从「更多」之后开始。
- 原生 nav 的 `--dsc-extension-height` 始终等于 anchor 填满后的剩余高度。
- 没有根据扩展行数写入锚点保留高度，也没有空态标记。

#### Change

1. 在 `src/chrome.js` 顶部、`MORE_PANEL_ID` 附近增加：

   ```js
   // 固定扩展项与「更多」共用轨道的 36px 图标和 4px 间距。
   const EXTENSION_RAIL_ROW_HEIGHT = 36;
   const EXTENSION_RAIL_ROW_GAP = 4;
   function extensionNavigationHeight(count) {
     return count > 0
       ? count * EXTENSION_RAIL_ROW_HEIGHT + (count - 1) * EXTENSION_RAIL_ROW_GAP
       : 0;
   }
   ```

2. 将 `makeNavigationRail` 的锚点和「更多」改为：

   ```js
   h('div', {
     ref: extensions,
     className: 'dsc-extension-navigation-anchor' +
       (hasMore ? ' dsc-extension-navigation-anchor--above-more' : ''),
     'aria-hidden': true
   }),
   hasMore && item('more', '更多', 'siteMore', 'siteMore', openMore),
   h('span', { className: 'dsc-rail-hitblock', 'aria-hidden': true })
   ```

3. 在 `useNativeExtensionNavigation.sync` 中，处理没有原生按钮的情况：

   ```js
   if (!buttons.length) {
     property(target.current, '--dsc-extension-content-height', '0px');
     mark(target.current, 'data-dsc-extension-empty', '');
     return;
   }
   ```

4. 在 `buttons.some(button => !button)` 检查之后、定位原生 nav 之前，计算扩展行并写入锚点：

   ```js
   const extensionRows = rows.map(row =>
     !row || (row.available && row.id !== 'plugins' && row.id !== 'schedules')
   );
   const extensionCount = extensionRows.filter(Boolean).length;
   property(
     target.current,
     '--dsc-extension-content-height',
     extensionNavigationHeight(extensionCount) + 'px'
   );
   mark(
     target.current,
     'data-dsc-extension-empty',
     extensionCount === 0 ? '' : null
   );
   ```

5. 在现有 `buttons.forEach` 中复用同一份扩展判定，不再重复计算：

   ```js
   const extension = extensionRows[i];
   ```

6. 在 `src/style.css` 的 `.dsc-extension-navigation-anchor` 后增加：

   ```css
   .dsc-extension-navigation-anchor--above-more {
     flex: 0 1 var(--dsc-extension-content-height, 0px);
     align-self: stretch;
     min-height: 0;
   }
   .dsc-extension-navigation-anchor--above-more[data-dsc-extension-empty] {
     display: none;
   }
   ```

#### Reason

- 真实 DOM 顺序保证视觉顺序、键盘顺序和无障碍顺序一致。
- `flex: 0 1 <height>` 让锚点按扩展行数占位，同时允许在矮窗口中收缩。
- 原生 nav 继续使用锚点实际高度作为 `max-height`，因此扩展项过多时仍在自身区域滚动。
- 空态隐藏锚点，避免「自定义」与「更多」之间出现双倍 flex gap。

#### Risk

- 修改锚点尺寸会触发一次额外的 `ResizeObserver` 稳定同步，但第二次不应继续改变尺寸。
- 只统计 extension 行；`plugins`、`schedules` 和隐藏项不能误计入高度。
- 如果原生按钮映射暂时失败，现有实现会跳过本轮同步；不会凭空隐藏或重排宿主按钮。
- 锚点自定义变量和空态属性必须继续由现有 `property` / `mark` 在卸载时恢复。

#### Verification

- [ ] 检查源码语法：

  ```powershell
  Set-Location 'D:\code\ai\dsh-codex-style\dsh-codex-style'
  node --check src/chrome.js
  ```

- [ ] 运行 `npm run build`，确认没有语法或构建错误，并生成新的 `lib/client.js`。

- [ ] 运行 Step 1 的红灯命令，预期所有新增用例通过。

### Step 3

#### Target

- 文件：`src/header.css`
- 选择器：
  - `[data-dsc-header-utilities]`
  - `[data-session-panel-toggle]`

#### Current Behavior

- DSH 官方 Session Panel 按钮渲染在 Codex header 的 utilities slot 内。
- 子智能体运行且 Session Panel 收起时，按钮显示“子智能体 N”。
- 插件当前隐藏了该入口吗？没有；截图中的按钮仍然可见。
- 插件自有会话摘要入口同样位于 utilities slot，但不能被这次隐藏规则误伤。

#### Change

在 `src/header.css` 的 utilities 规则附近增加：

```css
/* 官方会话面板入口在子智能体运行时显示“子智能体 N”；
   Codex 顶部保留自有摘要入口，不再重复显示官方切换按钮。 */
body[data-dsh-codex-style][data-dsc-codex-header]
  [data-dsc-header-utilities] [data-session-panel-toggle] {
  display: none !important;
}
```

#### Reason

- 使用宿主稳定的 `data-session-panel-toggle` 标记，不依赖文本或哈希类名。
- 只在插件 Codex header 生效且 utilities 容器被标记时隐藏。
- 不修改 slot 注册和面板状态，插件卸载后宿主按钮自然恢复。

#### Risk

- 这会隐藏整个官方 Session Panel 顶部按钮，而不只是“子智能体 N”计数；
  这是当前最小且稳定的隐藏边界，需在验收时确认符合预期。
- 官方 Session Panel 仍会挂载并按宿主逻辑运行，只是用户不能从顶部打开它。
- 规则不得匹配 `[data-dsc-session-summary-trigger]`，否则会误删插件自有摘要入口。

#### Verification

- [ ] 运行 `npm run build`。
- [ ] 运行 `node --test scripts/test-header-tabs.mjs`，预期通过。
- [ ] 在真实 header 中确认官方按钮不可见，插件自有摘要按钮仍可见。

### Step 4

#### Target

- 生成文件：`lib/client.js`
- 定向测试：
  - 轨道结构
  - 原生扩展导航定位/清理
  - 扩展锚点高度和空态
  - 生成 CSS
  - 官方 Session Panel 顶部入口隐藏 CSS

#### Current Behavior

- 源码修改后，测试仍会读取旧的 `lib/client.js`，直到重新构建。
- 只运行新增用例不足以证明 pin、折叠和既有扩展导航没有回归。

#### Change

1. 执行 `npm run build`。
2. 运行轨道和原生导航定向测试。
3. 运行 header 定向测试。
4. 运行相关固定/主题/摘要回归测试。
5. 检查 bundle 内没有手工修改痕迹，确认 `lib/client.js` 仅由构建产生。

#### Reason

项目测试直接加载生成的 client bundle；构建是源码进入运行时的必要步骤。

#### Risk

- 构建产物较大，若 diff 出现构建以外的变化必须暂停调查。
- 原生导航性能用例对同步次数和样式写入次数有精确断言，新增逻辑不得额外扫描 host DOM。

#### Verification

- [ ] 构建：

  ```powershell
  Set-Location 'D:\code\ai\dsh-codex-style\dsh-codex-style'
  npm run build
  ```

- [ ] 定向测试：

  ```powershell
  $env:DSH_ASAR='D:\Program Files\DeepSeekHarness\resources\app.asar'
  node --test --test-name-pattern='rail uses the ChatGPT artwork|home and scheduled rail items|more entry selects|native nav workload|native nav keeps position-only|native nav restores attributes|native extension anchor reserves|rail extension slot keeps native row rhythm|summary does not substitute empty|summary subagents keeps navigation' scripts/test-client.mjs
  ```

- [ ] 关联套件：

  ```powershell
  node --test scripts/test-sidebar-pins.mjs scripts/test-theme.mjs scripts/test-header-tabs.mjs
  ```

- [ ] 预期：定向和关联套件全部通过，0 failed，0 skipped；浏览器用例未被环境跳过。

### Step 5

#### Target

- 完整客户端回归
- 实际 DSH 0.3 界面验收
- 子智能体命名回归确认
- 顶部官方 Session Panel 入口隐藏验收

#### Current Behavior

- 自动化测试无法完整证明真实 Forge 面板、实际图标、滚动条和折叠态在 DSH 桌面壳中的最终视觉顺序。
- 子智能体命名无需改代码，但需要确认运行中的 bundle 已是 `label` 优先版本。
- header 隐藏规则需要确认只命中官方 Session Panel 按钮，不影响插件自有摘要入口。

#### Change

1. 运行完整 `scripts/test-client.mjs`。
2. 在真实 DSH 中固定 Forge「代码评审」，检查展开与折叠轨道。
3. 增加多个固定扩展项，缩小窗口，检查滚动与「更多」可见性。
4. 取消固定「代码评审」，检查空位回收和「更多」上移。
5. 在会话摘要中构造或选择一个 `label`、`name` 不同的子智能体，确认概览与详情都显示描述。
6. 打开带有运行中子智能体的主会话，确认顶部不再出现“子智能体 N”官方按钮，同时插件自有摘要入口仍可见。

#### Reason

本需求是视觉顺序与真实宿主组合行为，必须同时依赖自动化结构和真实壳体验收。

#### Risk

- 若实际 DSH 未重载插件，界面仍会显示旧顺序或旧子智能体名称。
- 多扩展项滚动区和底部更新提示组合需要在真实窗口高度下确认。
- 若宿主以后更改 `data-session-panel-toggle` 或 header utilities 标记，隐藏规则需重新核对。

#### Verification

- [ ] 完整客户端回归：

  ```powershell
  $env:DSH_ASAR='D:\Program Files\DeepSeekHarness\resources\app.asar'
  node --test scripts/test-client.mjs
  ```

- [ ] 实际轨道顺序：`首页 → 定时任务 → 自定义 → 代码评审 → 其它固定扩展项 → 更多`。
- [ ] 「更多」与最后一个扩展图标间距为 `4px`，无重叠、无异常大空隙。
- [ ] 0 个扩展项时「更多」紧接固定轨道项。
- [ ] 多个扩展项或矮窗口下，原生扩展导航内部滚动，「更多」仍可见。
- [ ] 取消固定「代码评审」后，「更多」上移且无残留高度。
- [ ] 折叠轨道悬停预览、点击「更多」、扩展面板点击和右键固定均正常。
- [ ] 顶部官方 `[data-session-panel-toggle]` 不可见。
- [ ] 插件自有 `[data-dsc-session-summary-trigger]` 仍可见并可打开摘要。
- [ ] 会话摘要概览与详情均显示 `label`，不显示 `name` 或 `displayTitle`。
- [ ] `git diff --check` 通过。
- [ ] `git status --short` 只出现本计划表中的文件。

## 4. Changed Files Tracking

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-14-sidebar-header-followup-implementation-plan.md` | Add | 记录执行步骤、补充需求、验证方案与实际修改范围 |
| `scripts/test-client.mjs` | Modify | 增加 extension anchor 顺序、行高、空态及原生 nav 清理回归测试 |
| `scripts/test-header-tabs.mjs` | Modify | 增加官方 Session Panel 入口隐藏且不命中插件摘要入口的回归测试 |
| `src/chrome.js` | Modify | 将 extension anchor 移到「更多」之前，并计算、写入扩展槽保留高度与空态 |
| `src/style.css` | Modify | 增加可收缩的 extension anchor 高度规则及空态隐藏规则 |
| `src/header.css` | Modify | 在 Codex header 生效时隐藏官方 `data-session-panel-toggle` 入口 |
| `package.json` | Modify | 将发布版本提升到 `0.6.0` |
| `package-lock.json` | Modify | 同步根包和 lockfile 的 `0.6.0` 版本 |
| `README.md` | Modify | 更新 `0.6.0` 版本说明和 TGZ/ZIP 文件名 |
| `CHANGELOG.md` | Modify | 增加 `0.6.0` 发布记录 |
| `lib/client.js` | Modify | 由 `npm run build` 重新生成并写入 `PLUGIN_VERSION = "0.6.0"` |
| `anthony-dsh-codex-style-0.6.0.tgz` | Add | `npm pack` 生成的本地发布归档（被 `.gitignore` 忽略） |
| `anthony-dsh-codex-style-0.6.0-windows.zip` | Add | 从 TGZ 包内容生成的 Windows 安装归档（被 `.gitignore` 忽略） |

## 5. Verification Checklist

### 主流程验证

- [ ] 固定 Forge「代码评审」后，图标位于「更多」上方。
- [ ] 点击「代码评审」打开 Forge 页面，点击「更多」打开自有 More 页面。
- [ ] 展开侧栏和折叠轨道两种状态顺序一致。
- [ ] 运行中子智能体存在时，顶部不再显示官方“子智能体 N”按钮。

### 关联流程验证

- [ ] 固定/取消固定扩展项时，锚点保留高度随之更新。
- [ ] 多个固定扩展项按宿主 panellist 顺序显示在「更多」上方。
- [ ] 原生扩展按钮的选中态、图标、点击、右键固定和 Shift+F10 不回归。
- [ ] 折叠态悬停预览和点击「更多」展开侧栏不回归。
- [ ] 原生导航清理后锚点变量、空态属性和 nav 内联样式全部恢复。
- [ ] 插件自有会话摘要入口仍位于 utilities 中，能够打开当前摘要。
- [ ] 插件停用后，官方 Session Panel 顶部入口恢复，不留下永久宿主样式。

### 边界情况验证

- [ ] 0 个固定扩展项：锚点隐藏，「更多」无额外空位。
- [ ] 1 个扩展项：锚点高度为 `36px`。
- [ ] 2 个扩展项：锚点高度为 `76px`。
- [ ] 4 个扩展项：锚点高度为 `156px`。
- [ ] 扩展项超过可用高度：锚点收缩，原生 nav 内部滚动，「更多」保持可见。
- [ ] Windows 更新提示使 rail 底部留白从 `56px` 变为 `96px` 时布局正常。
- [ ] 侧栏开合、窗口缩放和原生导航动态增删后无无限 ResizeObserver 循环。
- [ ] 没有运行中子智能体时，官方 Session Panel 顶部入口也保持隐藏；
      这符合“隐藏整个官方入口”的本次解释。
- [ ] header 只隐藏官方 `[data-session-panel-toggle]`，不命中
      `[data-dsc-session-summary-trigger]`。

### Test

- [ ] Step 1 红灯用例按预期失败。
- [ ] Step 2 后同一定向用例全部通过。
- [ ] 完整 `scripts/test-client.mjs` 通过。
- [ ] `scripts/test-sidebar-pins.mjs` 通过。
- [ ] `scripts/test-theme.mjs` 通过。
- [ ] `scripts/test-header-tabs.mjs` 通过。
- [ ] 子智能体命名定向用例通过：

  ```powershell
  $env:DSH_ASAR='D:\Program Files\DeepSeekHarness\resources\app.asar'
  node --test --test-name-pattern='summary does not substitute empty|summary subagents keeps navigation' scripts/test-client.mjs
  ```

### Build

- [ ] `npm run build` 通过。
- [ ] `lib/client.js` 为构建生成结果，未手工编辑。

### Lint

- [ ] 项目未配置独立 lint 脚本。
- [ ] 使用 `git diff --check` 检查空白和补丁格式错误。
- [ ] 按现有文件风格人工检查新增代码。

### Typecheck

- [ ] 项目为 JavaScript，未配置独立 typecheck 脚本。
- [ ] `npm run build` 内的 `new Script(output)` 校验 bundle 可解析。
- [ ] `node --check src/chrome.js` 校验修改后的源码语法。
