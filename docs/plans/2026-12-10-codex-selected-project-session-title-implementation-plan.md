# Implementation Plan

- **主题：** Codex 风格侧栏：项目内当前会话标题轻微加重
- **日期与状态：** 2026-12-10，v1，已获批；Step 1–3 已在隔离工作树执行并验证。
- **执行方式：** 获得明确批准后，按 Superpowers 的 `executing-plans` 和 `test-driven-development` 顺序执行：先证实红测，再改 CSS，最后构建并复验。执行前用 `using-git-worktrees` 核对是否需要隔离，不切换或重置有未提交改动的工作树。
- **技术栈：** DSH Web 客户端插件、React `h()`、Cordis 快照、CSS、Node.js ≥ 20、`node:test` 和现有 Playwright/宿主 ASAR 夹具。下文路径相对于内层 Git 仓库 `dsh-codex-style/`。

## 1. Goal

只恢复 Windows DSH 侧栏**项目下当前会话的标题**强调：对照用户图一，笔画略重于未选中标题；图二中已有的选中底色和其他几何维持原样。用 CSS 在现有选中状态上补偿 Windows 的字体回退，不另建选中状态。

**成功标准**

- 鼠标或键盘打开另一条项目会话，宿主确认切换后，新标题轻微加重、旧标题恢复；仅聚焦、悬停或打开非当前行的菜单不改变强调。离开会话主面板或宿主无当前会话时，没有标题获得补偿。
- Windows DSH 深浅主题均与图一的视觉层级一致。普通标题继续使用 `400`，当前标题计算字重仍为 `500`；标题大小/行高 `14px / 22px`、行高 `30px`、文本排版宽度、底色、圆角、阴影及行尾动作不随补偿变化。
- 同一会话的最近、置顶、搜索、平铺副本和未带 Windows 桌面标记的界面不新增描边。目标浏览器用例在旧包上因描边缺失而失败，重建后通过且未跳过。

**不包含：** 侧栏重设计，不改字体栈、全局字重/主题 token、SVG、项目父行、面板导航、会话状态/事件、标题滚动逻辑、排序、归档、通知、权限或菜单。不开新依赖、不重构、不改版本、不推送、不发布；按 Coding Execution 指令，仅将任务改动提交并合并回本地 main。

## 2. Current Understanding

| 链路 | 已确认现状 |
| --- | --- |
| 数据与状态所有权 | `src/client.js:1338` 的 `makeWorkspaceTree` / `WorkspaceTree` 订阅 `ctx.sessions.list`、`ctx.workspaces.list`、`ctx.layout.panelInfo`，另有运行与完成状态源。标题从会话目录取 `title \|\| displayTitle`，项目引用来自 `workspace.sessionIds`。当前会话由目录中首个 `retainedBy.mainView > 0` 的 ID 推导，没有本地第二份选中状态。 |
| 触发与渲染 | `src/client.js:1759–1767`：普通行按钮点击或键盘激活 → `ctx.uiWorkspace.openSession(id)` → 宿主快照更新 → `row()` 在 ID 匹配且 `activePanelId === null` 时输出 `.is-active` → `ThreadTitle` 渲染文字。归档行仍走取消归档，右键和焦点不决定选中。 |
| 项目与共享分支 | `src/client.js:1820–1879,1983–2008`：`projectRow()` 把项目会话渲染为 `.dsc-project-children` 的直接子行；置顶、最近、搜索和平铺复用 `row()`，但不在该容器中。项目父行的展开与当前项目配色也从宿主状态派生，不改。`src/chrome.js` 的停靠和浮动侧栏，以及页眉、导航历史、技能与通知仍消费现有状态；不依赖笔画表现。 |
| 样式与溢出 | `src/style.css:765–776` 的 `.is-active` 样式已有底色、圆角、阴影和标题 `500`。标题继承字体栈 `--cx-font-sans`；`ThreadTitle`（`src/client.js:995–1012`）用 `ResizeObserver` 测量文字及容器宽度，据此控制渐隐和悬停/键盘聚焦滚动。 |
| 实测根因 | 当前发行包 + 宿主资源 + Windows Chromium 夹具中，常态 `400`、选中 `500` 都选到 `Microsoft YaHei UI` 常规字形；统一背景/阴影后，中文、英文、混排样本在两主题下各自截图相同。`550` / `600` 均切到同一 Bold 字形，混排样本宽约 `2px`；`0.15px` 同色描边已产生可测差异且样本文字排版宽度不变。尚未在截图对应的实际 DSH 窗口校准。 |
| 设计对照 | [design.md](https://codex-design.beacon.host/design.md)、[CSS](https://codex-design.beacon.host/codex-design.css)、[tokens](https://codex-design.beacon.host/tokens.json)、[组件](https://codex-design.beacon.host/components/#sidebar-nav-row)、[原版样式参考](https://codex-design.beacon.host/real/)、[截图审计](https://codex-design.beacon.host/audit/#sidebar-nav-row)和 [恢复的 JSX](https://codex-design.beacon.host/app-markup.json) 支持桌面中等字重 `500` 的一般做法，但不提供图一项目会话选中态在 Windows 上的精确数值。以图一同类标题的轻微加重为视觉标准；不导入外部 CSS，不调整插件常态字重。 |
| 测试与构建 | `scripts/test-client.mjs:6890` 的 `workspaceOverlayFixture` 读实际 `lib/client.js` 和宿主 ASAR 中的资源；`s1`（Alpha）默认当前，`s2`（Beta）同项目，且最近分组默认展开，均有副本。`openSession` stub 只记调用，需显式发布快照。现有 `scripts/test-theme.mjs:154` 保留 `500` 断言。构建由 `scripts/build.mjs` 将 `assets/tokens.css`、`assets/chrome.css`、`src/style.css` 拼入 `CSS_TEXT` 并重写生成包。 |

**范围与基线：** 计划创建时为 `main` @ `291885d`。已有改动包括 `CHANGELOG.md`、`README.md`、`lib/client.js`、`package-lock.json`、`package.json`，以及其他未跟踪的计划；此时 `lib/client.js` 的既有差异只把 `PLUGIN_VERSION` 从 `0.5.6` 更新为 `0.5.7`，与当前清单一致。获批后以重新核实的基线为准，不回退他人改动。只允许手改本文档、`scripts/test-client.mjs` 和 `src/style.css`；只允许 `lib/client.js` 产生与本改动有关的生成内容差异。构建重写的其他文件必须内容不变。

## 3. Implementation Steps

### Step 1

#### Target

`scripts/test-client.mjs`：在 `workspaceOverlayFixture` 定义后、`archiveRow` 前新增一个定向浏览器回归；沿用 `modelPickerBrowserSkip`。不改夹具默认行为。

#### Current Behavior

没有验证 Windows 项目行字形补偿的用例。夹具可直接通过 `overlayFixture.ctx.sessions.list` 切换宿主快照，却不会因调用 `openSession` 自动切换。夹具默认也不带 Windows 标记。

#### Change

- [x] 获批后记录 `git status --short --branch`、`git rev-parse --short HEAD`、`git diff --name-status` 和 `git diff -U0 -- lib/client.js package.json`；记录既有未暂存/未跟踪文件与待重建产物基线。确认当前包已经包含原 `500` 规则，不先构建。仅在实际 Windows DSH 渲染器中只读检查 `document.documentElement.hasAttribute('data-windows-titlebar')`；测试里手动加标记不能替代此检查。若目标宿主没有该标记、无法确认作用域，或不能安全保留现有变更，按 **Plan Adjustment** 暂停。
- [x] 插入下列测试。保留原有夹具，标记和会话状态都只改测试页面内存：

```js
test('Windows selected project session title gets subtle emphasis', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  const project = '.dsc-project-children > .dsc-thread';
  const recent = '[data-dsc-sidebar-section="recent"] .dsc-thread';
  const row = (selector, title) => page.locator(selector).filter({ has: page.getByText(title, { exact: true }) });
  const readTitle = locator => locator.locator('.dsc-thread-title-text').evaluate(node => {
    const css = getComputedStyle(node);
    return {
      stroke: Number.parseFloat(css.webkitTextStrokeWidth),
      weight: css.fontWeight,
      width: node.getBoundingClientRect().width,
      height: node.closest('.dsc-thread').offsetHeight
    };
  });
  const alpha = '会话摘要 Alpha', beta = '会话摘要 Beta';
  const alphaProject = row(project, alpha), betaProject = row(project, beta);
  const activeAlpha = row(project + '.is-active', alpha);
  const activeBeta = row(project + '.is-active', beta);
  const activeRecentBeta = row(recent + '.is-active', beta);

  await page.evaluate(() => document.documentElement.setAttribute('data-windows-titlebar', ''));
  await activeAlpha.waitFor();
  assert.equal((await readTitle(betaProject)).stroke, 0);
  await betaProject.locator('.dsc-thread-main').click();
  assert.deepEqual(await page.evaluate(() => window.calls.openSession), ['s2']);
  assert.equal(await activeAlpha.count(), 1, 'selection follows the host snapshot, not the click');

  await page.evaluate(() => {
    const source = window.overlayFixture.ctx.sessions.list;
    const snapshot = source.getSnapshot();
    const { s1, s2 } = snapshot.byId;
    source.set({ ...snapshot, byId: { ...snapshot.byId,
      s1: { ...s1, retainedBy: { ...s1.retainedBy, mainView: 0 } },
      s2: { ...s2, retainedBy: { ...s2.retainedBy, mainView: 1 } }
    } });
  });
  await page.mouse.move(850, 600);
  await activeBeta.waitFor();
  await activeRecentBeta.waitFor();
  const active = await readTitle(betaProject);
  assert.equal(active.weight, '500');
  assert.ok(active.stroke > 0, 'the Windows selected project title has a small text stroke');
  assert.equal(await activeAlpha.count(), 0);
  assert.equal((await readTitle(alphaProject)).stroke, 0);
  assert.equal((await readTitle(activeRecentBeta)).stroke, 0);

  await page.evaluate(() => document.documentElement.removeAttribute('data-windows-titlebar'));
  assert.equal(await activeBeta.count(), 1);
  assert.deepEqual(await readTitle(betaProject), { ...active, stroke: 0 },
    'without the Windows marker the stroke disappears without changing text width or row height');

  await page.evaluate(() => {
    document.documentElement.setAttribute('data-windows-titlebar', '');
    window.overlayFixture.ctx.layout.panelInfo.set({ activePanelId: 'plugins' });
  });
  await activeBeta.waitFor({ state: 'detached' });
  assert.equal((await readTitle(betaProject)).stroke, 0);
});
```

#### Reason

验证实际 bundle 的 DOM 和计算样式，而不是重复断言 `500`。以模拟宿主快照证明新旧行互换，并用同会话的最近副本和移除平台标记来锁住影响边界。

#### Risk

若 ASAR 或浏览器缺失，用例会跳过；若因为定位器、宿主资源、运行环境或时序失败，不算有效红测。只断言窄范围的计算样式与几何，不用跨机器不稳定的截图哈希当测试门槛。

#### Verification

- [x] 在 Git Bash 测试 shell 设置既有路径（安装位置变化时换成实际位置），只执行定向测试：

```sh
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSC_PLAYWRIGHT_PATH="$(node -p "require('node:path').join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')")"
export DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
node --test --test-name-pattern='Windows selected project session title gets subtle emphasis' scripts/test-client.mjs
```

- [x] 期望目标用例实际运行，在 `the Windows selected project title has a small text stroke` 处失败（旧包计算描边为 `0px`，此前点击、选中、`500` 断言通过）。记录命令、退出码和失败原因，再进入 Step 2。

### Step 2

#### Target

`src/style.css:765–768`：在 `.dsc-thread.is-active` 的现有标题字重规则后添加一条 CSS，作用对象为 `ThreadTitle` 的内层 `.dsc-thread-title-text`。

#### Current Behavior

项目和其他会话行共用 `500`，Windows 夹具中的回退字体不区分 `400` 和 `500` 字形；直接改全局字重将影响其他行且可能换成更重、更宽的字形。

#### Change

- [x] 复用现有 `html[data-windows-titlebar]`、项目子行直系结构、宿主驱动的 `.is-active` 和 `currentColor`。保持原 `500` 规则，新增：

```css
/* Windows 回退字体可能让 400 和 500 使用同一字形；仅补偿项目内选中标题。 */
html[data-windows-titlebar] .dsc-project-children > .dsc-thread.is-active .dsc-thread-title-text {
  -webkit-text-stroke: 0.15px currentColor;
}
```

- [x] 先用 `0.15px` 对照图一；如需校准，仅在这条规则上调整描边宽度并记录实际值和原因。不加 `!important`，不改字体栈、文字颜色、所选底色、布局或 JS。若真实宿主需要更换作用域或其他属性，先走 Plan Adjustment。

#### Reason

只增加选中标题的笔画厚度，不切换到 Bold、不改变文字 advance，也不影响同一会话在其他分组的复制行。

#### Risk

笔画抗锯齿受缩放、主题和实际过渡背景影响；极窄时渐隐区及右侧末字仍需验证。切换到不同 fallback 或平台时也不能把夹具的字形结果当作原版像素证明。

#### Verification

- [x] 检查 `git diff -- src/style.css`：相对基线只增加这一条定位到选中项目文字的规则及注释；样式由 Step 3 构建后再做浏览器绿测。对这一步的记录区分源码检查和尚未验证的运行结果。

### Step 3

#### Target

`scripts/build.mjs` 的现有 `npm run build` 输出 `lib/client.js`；仅跑生成，无构建脚本改动。验证入口为 `scripts/test-client.mjs`、`scripts/test-theme.mjs` 和 `npm test`。

#### Current Behavior

宿主和测试读生成后的客户端，单改 CSS 不会更新实际运行包。构建也会重写多项 `lib/` 文件，且现有客户端已有版本字面量差异。

#### Change

- [x] 复用仓库已有 `npm run build` 生成客户端，不手编 bundle。与 Step 1 记录的基线比较，确认 `lib/client.js` 只是 `CSS_TEXT` 新增预期规则，原清单版本和既有改动保留；其余生成文件内容不变。如出现计划外内容差异，不自动恢复他人文件，暂停记录。
- [x] 保持 Step 1 的测试环境变量，执行绿测、全量测试和静态检查；完成第 5 节的可视和交互验证。若关联系统有原有失败或用例跳过，明确区分原因；不顺手修其他问题。

#### Reason

将唯一运行时变化交付到实际加载的产物，证明本项由红转绿，并检查既有功能与工作树未被改坏。

#### Risk

只跑源码或静态样式断言可能漏测旧 bundle；全量环境相关跳过不能算已经覆盖。实机字体与缩放仍需人工确认。

#### Verification

- [x] 执行以下命令并分别检查退出码。目标用例须实际运行并通过；记录全量测试的通过、失败、跳过数量。检查命令不得改动源码：

```sh
npm run build
node --test --test-name-pattern='Windows selected project session title gets subtle emphasis' scripts/test-client.mjs
npm test
node --check scripts/test-client.mjs
node --check lib/client.js
git diff --check
git status --short --branch
git diff --name-status -- lib
```

- [x] 与运行前状态比较，确认新增内容变更只在本文档、测试、CSS 和 `lib/client.js`，后者的版本值仍与当前 `package.json` 一致。核对第 5 节各项，未能验证的场景记录为未覆盖。

## 4. Changed Files Tracking

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-10-codex-selected-project-session-title-implementation-plan.md` | Add | 执行计划、实测结果与执行日志。 |
| `scripts/test-client.mjs` | Modify | 覆盖宿主快照切换与描边命中边界的浏览器回归。 |
| `src/style.css` | Modify | 只为 Windows 项目内选中标题添加 `0.15px currentColor` 描边。 |
| `lib/client.js` | Modify | 用现有构建将该规则写入 `CSS_TEXT`。 |

## 5. Verification Checklist

- [x] **主流程：** Windows DSH 停靠侧栏展开项目，分别用点击和 Tab + Enter 切换两个会话。移开指针；同一标题在选中/未选中两态比对，只有当前标题略重，旧标题立即随宿主状态恢复。深浅主题下使用相同标题、同一设备缩放和应用缩放，对照图一；记录环境、加重幅度和不变的选中底色/行高。
- [x] **关联流程：** 浮动侧栏打开同项目；检查收起/展开后效果一致。当前会话在最近、置顶、搜索、平铺的副本无新增描边。右键非当前行或只移动键盘焦点，不把该行加重；菜单、归档/取消归档、完成圆点和行尾操作保持原状。
- [x] **边界：** 切到非会话主面板、关闭当前会话直到无当前、项目折叠再展开，以及无 Windows 标记：不产生越界强调。分别用中文、英文、混排和临界长度标题缩窄侧栏，检查渐隐、鼠标/键盘触发的滚动、焦点环、图标和按钮没有重叠或意外位移。
- [x] **Test：** 记录定向浏览器用例的红/绿证据，不能跳过目标用例；`npm test` 覆盖现有主题打包、侧栏和归档等回归，列出全量跳过项对覆盖的限制。
- [x] **Build：** `npm run build` 退出码为 0；检查生成 CSS、新规则作用域、既有版本值及其他产物无内容差异。
- [x] **Lint：** 项目无独立 lint 脚本；用 `git diff --check` 和新增 Markdown 的空白检查作为改动卫生检查，不称作 lint 通过。
- [x] **Typecheck：** 项目无独立 typecheck 脚本；用 `node --check scripts/test-client.mjs`、`node --check lib/client.js` 做语法检查，不称作类型检查通过。

## Plan Adjustment

无方案或范围调整。执行期间主线合入窗口样式与 Todo 滚动条，已在最新基线重验，无额外产品文件变更。若发现宿主标记缺失、方案不准确、需要改其他文件或影响范围扩大，先停，不写计划外代码。此处记录 **原计划**、**新发现（含证据）**、**调整原因**和**新增修改范围**，等用户批准后再继续。

## Execution Log

### Step 1 Completed

**Modified:** `scripts/test-client.mjs`。

**Changes:** 复用 `workspaceOverlayFixture`；检查点击传给宿主的会话 ID、快照驱动的选中切换及描边的作用域。

**Reason:** 单测现有 `500` 无法发现回退字形没有视觉差别。

**Verification:** 原始工作树以 Chrome + DSH ASAR 跑完 523 项基线，0 失败、0 跳过。原始及最终主线基线上的红测均退出 1，未跳过，且只在「选中的项目标题应有描边」处失败。实际 Windows DSH 渲染器确认存在 `data-windows-titlebar`。

### Step 2 Completed

**Modified:** `src/style.css`。

**Changes:** 在通用选中标题 `500` 规则旁加入局部 `0.15px currentColor` 描边，保留现有字重、字号、配色和布局。

**Reason:** 加重笔画不切换到 Bold 字形，保持文字宽度和截断行为。

**Verification:** 源码仅新增一条规则和注释。Windows DSH 0.2.2-rc.5 临时 profile（1280×820、DPR 1）深浅主题实测标题 `14px / 22px`、选中 `500`、行高 `30px`；开关描边时同一混排标题宽度保持 `189.9375px`，底色、圆角和阴影不变。对照图一和同窗口截图后保留 `0.15px`，未声称跨系统字体像素等同。

### Step 3 Completed

**Modified:** `lib/client.js`（生成）和本文档。

**Changes:** 使用现有构建重建客户端；以实际差异回填变更表和验收结果。

**Reason:** 宿主与测试加载生成包；同步本地最新主线且不纳入既有发版改动。

**Verification:**

- 最终候选以本地主线 `6a19d0e` 为基线，`npm run build` 成功。相对该基线，生成包仅 `CSS_TEXT` 多一条规则，其他产物不变。
- 浏览器目标用例从预期红测转绿；与相关的 Todo 浮层用例复跑为 2 通过。最终候选全量 `npm test`：552 通过、0 失败、0 跳过。默认 Edge 缺失，改用现有 `DSC_BROWSER_CHANNEL=chrome` 配置，无需改代码或安装浏览器。
- 深浅主题实机均验证鼠标／Enter 切换、非当前行右键与仅聚焦、项目收合、停靠／浮动和最近副本。浅色另验置顶、搜索、平铺、其他面板、无当前会话，侧栏拖窄 352→302px，长标题仍渐隐、悬停／键盘滚动，2px 焦点环保留且无动作区重叠。无 Windows 标记的分支由宿主浏览器回归执行。
- `node --check` 验证测试和 bundle；`git diff --check` 及 Markdown 空白检查通过。仓库无独立 lint/typecheck。边界场景以浅色实机和自动化为主；未完整复验深色窄栏、其他系统或不同 DPR。
