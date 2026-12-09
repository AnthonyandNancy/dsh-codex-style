# Implementation Plan

- **主题：** Codex 桌面弹层几何与材质对齐
- **状态：** 待审批。当前只新增本文档；不开始 Coding。
- **基线：** 内层仓库 `dsh-codex-style/`，`codex/codex-design-five-fixes` @ `319ebf3`，插件 `0.5.6`。以下均使用仓库相对路径。
- **执行方式：** 明确获批后，加载 Superpowers `executing-plans` 和 `test-driven-development`，按步骤执行并记录。技术栈保持 DSH/Cordis、React `h()`、CSS、Node.js ≥ 20、现有 `node:test` 与宿主 Playwright 夹具。

## 1. Goal

在**不改动作、数据或定位**的前提下，让会话右键、导航项右键、权限下拉、会话重命名四个插件弹层按各自同类参考对齐。用户认可的「视图选项 → 聊天排序方式」保持原样；只将它的行密度用作导航项右键的本地样板。

| 对象 | 成功标准（CSS px） |
| --- | --- |
| 会话右键 | 保留常规窗口下 228px 宽、6px 外内距、24px 行高、`0 8px` 行内距及四个真实命令。面板 16px、行 12px 基础圆角；支持 squircle 时分别为 20px、15px。按 WebView 同类参考使用 90% 面色、8px 背景模糊和单层 0.5px 描边。 |
| 导航项右键 | 外壳保持现状；内距 `4px 6px`，行 28px、`0 8px` 内距、8px 行圆角。取消固定、关闭和回焦按现有路径处理。 |
| 权限下拉 | 面板 12px 基础圆角／支持时 15px；保持现有 4px 内距、322px 配置宽度、可换行说明和风险确认逻辑。 |
| 会话重命名 | 紧凑表单常规宽度 420px、20px 内距、16px 基础圆角／支持时 20px、90% 面色与 24px 背景模糊；短窗在表单中纵向滚动。输入、保存、失败重试和取消合同不变。 |
| 排序样板及关联入口 | 排序父、子面板在基线视口各 182×64px；内距 `4px 6px`、28px 行高、8px 行圆角，支持 squircle 时外圆角 20px。两主题的样板、项目「更多」及其他关联浮层无非预期变化。 |

**不包含：** 未读、共享等原版独有命令、伪快捷键、原生菜单桥接、新依赖、新主题、外部 SVG 或整份远端 CSS。项目编辑／移除、活动归档确认、权限风险确认、齿轮及第三方 footer、模型／推理、通知、会话摘要、上下文圆环、技能、批注、Todo／Queue 等只检查，不修改。保持架构和代码风格，不做额外重构或预先抽象。不开改宿主或日常用户配置，不发布、不合并。

**视觉验收边界：** 比较同类窗口的盒体、内距、圆角、行基线、轮廓和材质；DSH 没有的命令不计入总高度，不要求复刻操作系统绘制的菜单。未实际采集的原版入口必须列为未验证，不能用图库或静态测试宣称像素级通过。

## 2. Current Understanding

- **会话与项目菜单：** `src/client.js:431–437、487–729、1168–1623`。会话／项目目录来自 `ctx.sessions.list`、`ctx.workspaces.list`，状态补充来自 `ctx.uiSession.sessionStatus`。整行右键、菜单键或 Shift+F10 → `openThreadMenu` → `menu/menuAnchor`（指针点或行锚）→ `Popover` 传送到 body → `Option` 调现有动作。项目「更多」走 `projectMenu/projectAnchor` 与内容测宽，当前共用 `.dsc-command-menu`。会话外壳已是 16/20px；与参考不符的是继承的 7px 行圆角和不透明面色。重命名前后通过 `ctx.sessions.using(sessionId, { source: 'workspaceOperation' }, …)` 调用会话绑定的 `session.rename`；表单自己的草稿、忙碌和错误不转移。
- **导航与本地样板：** `src/chrome.js:98–104、144–177、337–568`。导航项触发 `sidebar.pinMenu.open`；`src/sidebar-pins.js:58–121` 里的 `SidebarPinContextMenu` 消费该 store，再调用宿主导航适配器取消固定。它不经过 `Popover`，现在用独立的 6px 内距、32px 行高和 6px 行圆角。视图选项从宿主 `sidebar.workspaces` 读取状态；本地 `viewMenu` 控制父、子菜单，写入仍由 `view.actions` 完成。
- **权限：** `src/client.js:1779–1827` 的 `makePermissionPicker` 读取 `useProjection('permissions')` 和目录 store，点按只改变本地开关。风险项先置 `confirmation`，确认后才提交；下拉和原生 `dialog` 是两套 DOM。改变下拉的专用外壳不会变更目录、选中项或提交流程。
- **样式和构建：** `src/style.css:533–536、716–725、799–827、858–875、1010–1019`。排序、普通菜单及多个专用消费者共享材质，每类组件可覆盖几何。重命名实测 520px 宽、24px 内距、16px 圆角，继承 `.dsc-modal__panel`。 `scripts/build.mjs` 拼接 `assets/tokens.css` 和既有样式为 `lib/client.js` 的 `CSS_TEXT`；`mountCodexTheme` 跟随宿主明暗。使用现有 `--cx-popover-fill`（深 #2d2d2d／浅 #fff）、`--cx-overlay-edge` 和圆角、投影阶梯，不改令牌。
- **外部证据：** [设计说明](https://codex-design.beacon.host/design.md)、[CSS](https://codex-design.beacon.host/codex-design.css)、[tokens](https://codex-design.beacon.host/tokens.json)、[图库](https://codex-design.beacon.host/components/)、[原样式渲染](https://codex-design.beacon.host/real/)、[原版标记](https://codex-design.beacon.host/app-markup.json)、[恢复报告](https://codex-design.beacon.host/app-markup-report.md)、[截图审计](https://codex-design.beacon.host/audit/#context-menu)及站点 SVG/Lottie。macOS 26.901 的图库演示右键用不透明底和 12.5px 行圆角；恢复的 WebView 标记是 90% 材质、`rounded-xl` 行圆角，采用后者的 12/15px。260×340 是原图裁切尺寸，不是菜单盒。本机 Windows Codex 包（应用 26.1120.50957）包含 Electron 原生菜单和 WebView 两条路径；同名重命名进 `compact` 对话框，包内宽度 `105 × 4px`、主体内距 `5 × 4px`。本轮未在运行中的原版确认每个入口走哪条菜单路径。
- **允许写入：** 手改 `src/client.js`、`src/style.css`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`；仅构建生成 `lib/client.js` 的内容差异；本文档用来记录。现有 `src/chrome.js`、`src/sidebar-pins.js`、主题令牌、构建脚本、依赖和其余产物均不在修改范围。先前独立工作树 `codex-composer-context-window` 及当前未跟踪文档不可移动、暂存或覆盖。

## 3. Implementation Steps

### Step 1 — 锁定执行基线和真机对照

#### Target

只读核对 `src/{client.js,style.css,chrome.js,sidebar-pins.js}`、`scripts/{test-client.mjs,test-theme.mjs,build.mjs}`、`package.json` 及同入口参考。在隔离工作树执行时，先按 Superpowers `using-git-worktrees` 流程准备，将获批文档作为该次执行的唯一日志。

#### Current Behavior

调查时已用已安装的 DSH ASAR 跑过 11 项定向用例，11 通过、无跳过；这是既有基线，不是改后结果。构建会写入 `lib/`；浏览器和静态测试均读取生成包。

#### Change

- [ ] **确认用户明确批准本文件后**，复查分支、提交、重叠文件差异和工作树；若基线变化改变上述结论或需要其他文件，走 Plan Adjustment。此步不写业务代码。
- [ ] 使用临时配置或可丢弃测试项目比较 DSH 与原版 Windows。在同一系统 DPI、应用缩放、窗口尺寸、语言和主题下记录排序父子层、两种右键、权限下拉、重命名的改前图。记录盒体（不含阴影）、面板内距、首行文字起点、行高、圆角及材质。截图放在仓库外，不接触实际项目数据。遇原生右键单列平台差异；无法取得某入口的运行证据则注明，并区分参考 WebView 与真机结论。
- [ ] 复跑已安装包基线。只缺自动探测路径时补 `DSC_PLAYWRIGHT_PATH`／`DSH_BROWSER_EXECUTABLE`；目标浏览器用例跳过不等于通过。

#### Reason

确认后续红灯源于样式差异，而不是基线漂移、产物过期、不同缩放或夹具未装好。

#### Risk

将 macOS 裁图尺寸或 Windows 系统右键样式当成 DSH 的 CSS 尺寸会引入误改。若运行证据与目标参数直接矛盾，不在编码中临时换配方。

#### Verification

```bash
git status --short --branch
git rev-parse --short HEAD
git diff --check
git diff --cached --check
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export TZ=Asia/Singapore
node --test --test-name-pattern='ordinary and view menus share|owned overlays keep|view menu opens below-start|project commands use menuitem|intrinsic project Popover|summary stays behind a native View menu|archive dialog: compact geometry|settings launcher: keeps compact geometry|sidebar notifications stays interactive|composer context preview and drilldown keep their owners|context operation targets the requested id' scripts/test-theme.mjs scripts/test-client.mjs scripts/test-sidebar-recents.mjs scripts/test-sidebar-pins.mjs
```

预期：基线一致、11 项定向用例通过且无环境跳过；在 Step 1 日志记工作树、版本、视口、证据路径与缺项。

### Step 2 — 区分会话与导航项的右键样式

#### Target

`src/client.js:1598`，`makeWorkspaceTree` 会话 `Popover` 的 `className`；`src/style.css:533–536、804–810`，导航固定菜单和会话右键专用规则。测试：`scripts/test-client.mjs` 的 `workspaceOverlayFixture`，`scripts/test-theme.mjs` 的 CSS 合同。只读检查 `SidebarPinContextMenu`；不改其定位或 store。

#### Current Behavior

会话与项目菜单的通用行高同为 24px，项目菜单按内容定宽并有分隔。会话右键行圆角 7px、面色不透明。导航固定菜单为独立单行，宽度和位置由其组件测量，内距和行圆角与排序样板不同。

#### Change

- [ ] 在 `scripts/test-client.mjs` 的 `workspaceOverlayFixture` 用例附近加入以下测试。前两个辅助函数在本文件内复用，不写进产品。

```js
async function readOverlayGeometry(locator) {
  return locator.evaluate(panel => {
    const css = getComputedStyle(panel);
    const row = panel.querySelector('[role^="menuitem"]');
    const item = row && getComputedStyle(row);
    return {
      width: panel.getBoundingClientRect().width,
      padding: css.padding, radius: css.borderRadius,
      fill: css.backgroundColor, blur: css.backdropFilter, shadow: css.boxShadow,
      squircle: CSS.supports('corner-shape: superellipse(1.5)'),
      glass: CSS.supports('backdrop-filter: blur(8px)') &&
        CSS.supports('color', 'color-mix(in srgb, white 90%, transparent)'),
      row: item && [row.offsetHeight, item.padding, item.borderRadius]
    };
  });
}
function assertOverlayMaterial(metrics, theme, blur) {
  const fallback = theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(45, 45, 45)';
  if (metrics.glass) {
    assert.equal(metrics.blur, blur);
    assert.match(metrics.fill, /(?:\/\s*|,\s*)0\.9\s*\)$/);
  } else {
    assert.equal(metrics.fill, fallback);
    assert.ok(!metrics.blur || metrics.blur === 'none');
  }
  assert.equal((metrics.shadow.match(/\b0\.5px\b/g) || []).length, 1);
}
test('thread context menu keeps its own compact geometry', { skip: modelPickerBrowserSkip }, async t => {
  const { page, open, menu: projects } = await workspaceOverlayFixture(t, { withHostCorners: true });
  const row = archiveRow(page);
  const anchor = row.locator('.dsc-thread-main');
  const menu = page.getByRole('menu', { name: '对话菜单', exact: true });
  await row.click({ button: 'right', position: { x: 60, y: 9 } });
  await menu.waitFor();
  assert.deepEqual(await menu.getByRole('menuitem').allTextContents(), ['重命名', '置顶', '分叉对话', '归档']);
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => { document.body.dataset.dscColorScheme = value; }, theme);
    const metrics = await readOverlayGeometry(menu);
    assert.equal(metrics.width, 228);
    assert.equal(metrics.padding, '6px');
    assert.equal(metrics.radius, metrics.squircle ? '20px' : '16px');
    assert.deepEqual(metrics.row, [24, '0px 8px', metrics.squircle ? '15px' : '12px']);
    assertOverlayMaterial(metrics, theme, 'blur(8px)');
  }
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  assert.equal(await anchor.evaluate(node => node === document.activeElement), true);
  await anchor.press('Shift+F10');
  await menu.waitFor();
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  await open('项目 A');
  const project = await readOverlayGeometry(projects);
  assert.equal(project.padding, '6px');
  assert.deepEqual(project.row, [24, '0px 8px', '7px']);
  assert.equal(project.fill, 'rgb(45, 45, 45)');
  assert.equal(project.blur, 'none');
});
```

- [ ] 在 `scripts/test-theme.mjs` 的 `owned overlays keep independent menu, editor, dialog, tooltip and notice elevations` 中，紧接现有 pin/footer 描边循环，加入：

```js
  const pin = css.match(/\.dsc-pin-context-menu\s*\{([^}]*)\}/)[1];
  const pinItem = css.match(/\.dsc-pin-context-menu \[role=menuitem\]\s*\{([^}]*)\}/)[1];
  assert.match(pin, /padding:\s*4px 6px;/);
  assert.match(pinItem, /min-height:\s*28px;\s*padding:\s*0 8px;\s*border-radius:\s*var\(--cx-radius-md\);/);
```

- [ ] 执行下方定向命令建立红灯：旧包的会话行圆角为 7px、导航菜单内距为 6px。确认不是测试挂载或 selector 失败。
- [ ] 仅将会话 `Popover` 的 `className` 从 `'dsc-command-menu'` 改为 `'dsc-command-menu dsc-thread-context-menu'`。项目语义、参数和通用 CSS 保持不变。在命令菜单规则后加入以下专用样式：

```css
.dsc-menu.dsc-thread-context-menu {
  box-shadow: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-lg);
}
.dsc-thread-context-menu .dsc-option { border-radius: var(--cx-radius-xl); }
@supports (corner-shape: superellipse(1.5)) {
  .dsc-thread-context-menu .dsc-option {
    border-radius: calc(var(--cx-radius-xl) * 1.25);
    corner-shape: superellipse(1.5);
  }
}
@supports (backdrop-filter: blur(8px)) and (color: color-mix(in srgb, white 90%, transparent)) {
  .dsc-menu.dsc-thread-context-menu {
    background-color: color-mix(in srgb, var(--cx-popover-fill) 90%, transparent);
    backdrop-filter: blur(8px);
  }
}
```

- [ ] 在导航菜单原规则里分别替换下列声明，其他声明不动：

```diff
 .dsc-pin-context-menu
-  padding: 6px;
+  padding: 4px 6px;
 .dsc-pin-context-menu [role=menuitem]
-  min-height: 32px; padding: 6px 8px; border-radius: var(--cx-radius-sm);
+  min-height: 28px; padding: 0 8px; border-radius: var(--cx-radius-md);
```

#### Reason

共用的 `Option` 不知道所属入口。用会话专用类保留项目原有尺寸和分隔；导航本来有专用外壳，原位改三个行几何值即可，不为两处样式引入新抽象。

#### Risk

透明层可能降低可读性；不支持模糊或混色时保留原不透明底。缩短导航菜单后需确认它仍在锚附近、键盘焦点可见，取消固定只作用于指定导航项。

#### Verification

红灯直接运行下方第二行（旧包），绿灯先构建再跑同一命令：

```bash
npm run build
node --test --test-name-pattern='thread context menu keeps its own compact geometry|owned overlays keep|ordinary and view menus share|project commands use menuitem|intrinsic project Popover|context operation targets' scripts/test-client.mjs scripts/test-theme.mjs scripts/test-sidebar-pins.mjs
```

预期：构建退出码 0，定向用例通过；项目仍按内容测宽，支持窗口四边。DSH 用临时导航项右键打开并按 Escape 回焦，再确认取消固定只提交一次；同主题、同缩放对比行盒，不比不同命令总高。

### Step 3 — 校准权限下拉与紧凑重命名框

#### Target

`src/style.css:860–861、1010–1017` 的专用覆盖；`src/client.js:920–963` 的 `RenameThreadDialog` 仅增加类名。测试用同一 `workspaceOverlayFixture` 和 `scripts/test-theme.mjs`。

#### Current Behavior

权限下拉继承普通菜单的 16/20px 圆角，独有 4px 内距和双行说明。会话重命名沿用 520px/24px 的项目表单；没有自己的短窗滚动边界。权限风险确认、项目模态和活动会话归档用各自的表面合同。

#### Change

- [ ] 将 `test-theme.mjs` 同一测试中权限菜单的两条旧断言替换为：

```js
  const permissionRules = [...css.matchAll(/\.dsc-menu\.dsc-permission-menu\s*\{([^}]*)\}/g)]
    .map(match => match[1]);
  assert.equal(permissionRules.length, 2);
  assert.match(permissionRules[0], /padding:\s*4px;\s*border-radius:\s*var\(--cx-radius-xl\);/);
  assert.match(permissionRules[1], /border-radius:\s*calc\(var\(--cx-radius-xl\) \* 1\.25\);/);
  for (const rule of permissionRules) assert.doesNotMatch(rule, /box-shadow|backdrop-filter/);
```

- [ ] 在 `scripts/test-client.mjs` 加以下用例，用测试页自己的会话绑定模拟一次失败，并复用 Step 2 定义的测量函数：

```js
test('thread rename uses compact geometry without changing submit behavior', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { withHostCorners: true });
  await page.evaluate(() => {
    overlayFixture.ctx.sessions.using = (id, { source }, use) => use({
      binding: { session: { async rename(title) {
        calls.rename.push([id, source, title]);
        if (calls.rename.length === 1) throw new Error('测试保存失败');
      } } }
    });
  });
  const row = archiveRow(page);
  await row.locator('.dsc-thread-main').press('Shift+F10');
  await page.getByRole('menu', { name: '对话菜单', exact: true })
    .getByRole('menuitem', { name: '重命名', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '重命名对话', exact: true });
  const input = dialog.getByRole('textbox', { name: '对话名称', exact: true });
  const save = dialog.getByRole('button', { name: '保存', exact: true });
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => { document.body.dataset.dscColorScheme = value; }, theme);
    const metrics = await readOverlayGeometry(dialog);
    assert.equal(metrics.width, 420);
    assert.equal(metrics.padding, '20px');
    assert.equal(metrics.radius, metrics.squircle ? '20px' : '16px');
    assertOverlayMaterial(metrics, theme, 'blur(24px)');
  }
  await input.fill('  修改后的对话  ');
  await save.click();
  await dialog.getByRole('alert').filter({ hasText: '测试保存失败' }).waitFor();
  assert.equal(await input.inputValue(), '  修改后的对话  ');
  await page.setViewportSize({ width: 278, height: 135 });
  const box = await dialog.boundingBox();
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 278 && box.y + box.height <= 135);
  assert.equal(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth && node.scrollHeight > node.clientHeight), true);
  await save.click();
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => calls.rename), [
    ['s1', 'workspaceOperation', '修改后的对话'],
    ['s1', 'workspaceOperation', '修改后的对话']
  ]);
});
```

- [ ] 建立红灯：直接用下方的第二条命令；旧包无权限专用规则、重命名仍宽 520px。
- [ ] 把原 `.dsc-permission-menu { padding: 4px; }` 替换成以下规则。保持 322px 配置宽度和说明行原样，不改 `PermissionRiskDialog`：

```css
.dsc-menu.dsc-permission-menu { padding: 4px; border-radius: var(--cx-radius-xl); }
@supports (corner-shape: superellipse(1.5)) {
  .dsc-menu.dsc-permission-menu { border-radius: calc(var(--cx-radius-xl) * 1.25); }
}
```

- [ ] 只在 `RenameThreadDialog` 的 `form` 将 `className` 改为 `'dsc-modal__panel dsc-modal__panel--rename-thread'`。在共享模态规则之后加专用类。沿用模态层遮罩与描边，紧凑表单按同名原版的轻投影使用现有 `--cx-shadow-lg`。外层已有 24px 安全区，百分比限制以内层可用空间为准。

```css
.dsc-modal__panel--rename-thread {
  width: min(420px, 100%);
  min-width: 0;
  max-height: 100%;
  padding: 20px;
  border-radius: var(--cx-radius-2xl);
  box-shadow: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-lg);
  overflow: auto;
  overflow-wrap: anywhere;
  overscroll-behavior: contain;
}
.dsc-modal__panel--rename-thread > * { flex-shrink: 0; }
@supports (corner-shape: superellipse(1.5)) {
  .dsc-modal__panel--rename-thread {
    border-radius: calc(var(--cx-radius-2xl) * 1.25);
    corner-shape: superellipse(1.5);
  }
}
@supports (backdrop-filter: blur(24px)) and (color: color-mix(in srgb, white 90%, transparent)) {
  .dsc-modal__panel--rename-thread {
    background-color: color-mix(in srgb, var(--cx-popover-fill) 90%, transparent);
    backdrop-filter: blur(24px);
  }
}
```

#### Reason

权限是带多行说明的锚定选择，不应继承命令菜单外圆角；会话改名是紧凑表单，不应按项目编辑或大型图库对话框的尺寸渲染。

#### Risk

增加内滚动后须能滚至保存按钮并保留输入焦点；不改 IME 判断、忙碌态拦截和恢复焦点的逻辑。浅色覆盖不能把半透明面色改回实色。无 corner-shape 时只用 16/12px 基础圆角。

#### Verification

```bash
npm run build
node --test --test-name-pattern='thread rename uses compact geometry|thread context menu keeps its own compact geometry|owned overlays keep|ordinary and view menus share|archive dialog: compact geometry|permission trigger uses the reference label' scripts/test-client.mjs scripts/test-theme.mjs
```

预期：新用例通过，风险确认和活动归档仍用原表面。Windows DSH 打开权限、展开说明、选中风险项再取消；检查当前权限没有变化。重命名实测 IME 候选确认不误提交，取消无写入，失败可重试，短窄窗所有按钮可达。

### Step 4 — 锁定排序样板并完成验收

#### Target

`scripts/test-client.mjs` 的 `archiveSettingsBrowser` 和第 5 节清单；复跑 `scripts/test-theme.mjs`、`scripts/test-sidebar-recents.mjs`、`scripts/test-sidebar-pins.mjs` 与整个 `npm test`。此步不再改产品代码。

#### Current Behavior

侧栏排序已有选择语义及源注册回归，但部分既有 `chromeMenuFixture('view')` 用的是简化视图，不足以锁定真实父子面板的计算样式。权威本地样板来自真实 `makeSidebarChrome` 夹具。

#### Change

- [ ] 在 `scripts/test-client.mjs` 加以下已正常工作的样板回归（预期在原基线也通过；不是缺陷红灯）：

```js
test('native sidebar sort menus retain their baseline geometry', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  await page.evaluate(() => window.mountArchiveView('first'));
  const trigger = page.getByRole('button', { name: '视图选项', exact: true });
  const root = page.getByRole('menu', { name: '视图选项', exact: true });
  const child = page.getByRole('menu', { name: '聊天排序方式', exact: true });
  await trigger.click();
  await root.getByRole('menuitem', { name: '聊天排序方式', exact: true }).click();
  await child.getByRole('menuitemradio', { name: '最近更新', exact: true }).focus();
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => { document.body.dataset.dscColorScheme = value; }, theme);
    for (const menu of [root, child]) {
      const metrics = await readOverlayGeometry(menu);
      assert.equal(metrics.width, 182);
      assert.equal(metrics.padding, '4px 6px');
      assert.equal(metrics.radius, metrics.squircle ? '20px' : '16px');
      assert.deepEqual(metrics.row, [28, '0px 8px', '8px']);
      assert.equal(metrics.blur, 'none');
      assert.equal(metrics.fill, theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(45, 45, 45)');
      assert.equal(Math.round((await menu.boundingBox()).height), 64);
    }
  }
  await page.keyboard.press('Escape');
  await child.waitFor({ state: 'detached' });
  assert.equal(await root.isVisible(), true);
  await page.keyboard.press('Escape');
  await root.waitFor({ state: 'detached' });
  assert.equal(await trigger.evaluate(node => node === document.activeElement), true);
  assert.deepEqual(errors, []);
});
```

- [ ] 完成第 5 节检测；对照 Step 1 的条件采改后图，逐项记录差异和未测项。用 `git status` 与 `git diff` 核对只改获批文件，不将其他生成物、截图或未跟踪文件夹纳入变更。

#### Reason

使用真实排序消费端验证样板，防止新的作用域或样式顺序意外影响原本正常的父、子菜单。

#### Risk

测试读取生成包，漏构建会导致错误结论；没有 ASAR/Chromium 可能只跑到静态合同。真机缺某入口时必须写未验证，不用截图图库替代。

#### Verification

```bash
npm run build &&
node --test scripts/test-client.mjs scripts/test-theme.mjs scripts/test-sidebar-recents.mjs scripts/test-sidebar-pins.mjs &&
npm test &&
git diff --check &&
git diff --cached --check
git status --short --branch
```

预期：构建成功、定向与全量无新增失败，相关浏览器用例没有环境跳过。检查项目「更多」、齿轮父／帮助子层、通知／摘要和已批准的模态隔离；缺证据如实记录。最终按用户指定的 **Implementation Result** 格式交付 Changed Files、Completed Steps、Verification Result、Remaining Risks、Final Summary。

## 4. Changed Files Tracking

只记录实际已改的文件；每修改一个文件，立即在本表添加或更新其 Step、原因。允许写入的边界见第 2 节。生成物只由 `npm run build` 更新；若出现其他文件的内容差异，暂停并记录调整，不顺手覆盖。

| File | Action | Reason |
| ---- | ------ | ------ |
| `docs/plans/2026-12-09-codex-overlay-geometry-implementation-plan.md` | Add | Phase 1：把已确认的 Mini Plan 写成待审批执行文档。 |

## 5. Verification Checklist

- [ ] **主流程｜会话右键：** 鼠标、Shift+F10、菜单键均打开；命令仍为重命名、置顶／取消置顶、分叉、归档／取消归档。核对指针定位、方向键、外点、Escape 回焦及活动归档确认。
- [ ] **主流程｜导航右键：** 默认和键盘焦点态对照排序行几何；取消／外点不写宿主，取消固定只作用于目标，关闭后回原锚点或现有回退位置。
- [ ] **主流程｜权限：** 选中态、说明展开和换行、风险取消不提交；不能就绪或锁定时行为不变。权限确认框不继承下拉 CSS。
- [ ] **主流程｜改名：** 输入自动选中、空白校验、Tab 循环、IME 回车不误提交、取消无写入、失败保留草稿、精确目标重试成功。
- [ ] **关联流程：** 排序父子面板几何保持基线，Escape 先子后父；手动排序／最近更新仍交宿主。项目「更多」仍按内容定宽，项目编辑／移除不变；齿轮不抢第三方自身浮层的 Escape。抽检模型／推理、Hero 项目选择、通知、摘要、上下文圆环、技能、批注、Todo／Queue 与过去的隔离回归。
- [ ] **边界与视觉：** 深浅色及打开中切换、四边碰撞、278×135 CSS px 的短窄夹具（真机按其最小可用尺寸）、长中文名称／说明、减少动效、无 squircle 和无滤镜回退。用同 DPI／缩放前后图对齐盒体不含阴影、圆角、内距、首行基线、描边及材质；记录原版是否系统菜单。极限行为仅经夹具观测时明确标注。
- [ ] **Test：** 记录两轮红／绿、定向、全量的命令、退出码、通过／失败／跳过数；明确哪些是浏览器或桌面实测。
- [ ] **Build：** `npm run build` 退出码 0，检查生成包只出现 `lib/client.js` 的预期内容差异。
- [ ] **Lint：** 无独立脚本（N/A）；另以 `git diff --check`、`git diff --cached --check` 检查补丁格式，不声称等价于 lint。
- [ ] **Typecheck：** 无独立脚本（N/A）；不增加脚本、TypeScript 或依赖。

## Plan Adjustment

无调整，待审批。若影响范围扩大、原计划不准确，或必须修改未列出的文件，**先停止 Coding**。在本节追加：**原计划**（步骤与原范围）、**新发现**（代码／复现证据）、**为什么需要调整**、**新增修改范围**（文件、行为、验证）；明确标为待审批。用户确认修订前不继续。

## Execution Log

尚未开始执行。获批后记录实际工作树、基线与验收环境。每完成一步立即追加 `### Step N Completed`（用实际步骤编号），依序记录：

- **Modified:** 实际文件；纯验证步骤注明无产品文件变更。
- **Changes:** 具体变更或测量结论。
- **Reason:** 变更理由。
- **Verification:** 实际命令、退出码、测试计数、截图证据及未覆盖情况。
