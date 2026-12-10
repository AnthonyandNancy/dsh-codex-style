# Implementation Plan

> **状态：** 已按 Superpowers `executing-plans` 在从 `main@71df631` 创建的 `codex/hero-project-strip` 工作树执行并验证。用户已授权合并回本地 `main`；不推送、不发布、不改动日常 DSH 配置。
>
> **架构：** 宿主继续持有工作区、会话和编辑器。插件在现有 hero 项目按钮上投影“已解析项目”，在现有灰条选择器内覆盖前景与上角。CSS 和 JS 仍由原构建脚本打入客户端。
>
> **技术栈：** JavaScript / React `h()`、Cordis slot、CSS 自定义属性、Node.js `>=20`、`node:test`、现有 Playwright / Chromium 与本机 DSH ASAR。

## 1. Goal

**目标：** 只对齐图二中的两个细节：新建聊天灰条的已选项目名前景，以及灰条露出的左右上角。

**成功标准：**

- 浅色下已选项目名字芯为 `#000`，现有文件夹图标随 `currentColor` 一起着色；静止、悬停、展开时文字前景一致。深色已选项目使用主题主前景 `--cx-text`。未选中、ID 尚未解析时的「选择项目」保留原样。
- 灰条上角采用 `--cx-radius-2xl`（`16px`）；支持 `corner-shape: superellipse(1.5)` 时，上角按现有 `1.25` 倍规则至 `20px`，下角始终为 `0`。DSH 实机在同缩放下与图二对拍，核对左右轮廓和卡片接缝，不把截图拟合值当成原版 CSS。
- 灰条高度 `40px`、相对输入卡左右各收 `12px`、负下边距 `-2px`、灰面、控件命中区与焦点不变。项目切换、预设及 More / Forge 按原流程工作；活动会话输入卡和 dock 不变。

**不包含：** 全局改圆角或主题、重做输入卡或标题、增加「此计算机」、移动 More、改模型/权限/编辑器、改工作区来源与默认项目选择、改共享菜单、引入 CSS/字体/SVG 资源或新依赖。本次只复用本地素材，不访问已登录的浏览器。仅允许下节列出的文件产生差异。

## 2. Current Understanding

编制基线：本地 `main@71df631`，插件 `0.5.8`，本机 DSH `0.2.2-rc.5`。调查阶段用现有 bundle 跑过相关定向基线，9 项通过、0 跳过；这不是实现后的验收结果。

| 位置 | 已核对的实现与影响 |
| --- | --- |
| `src/chrome.js:634,1011–1034`、`src/client.js:1979`、宿主 `uiWorkspace` | 侧栏、折叠态按钮和项目内新建调用宿主 `startSession()`；宿主快捷键也进入该流程。项目内入口会传工作区 ID。 |
| 宿主 `ConversationContent`、`src/client.js:2742–2745` | 宿主在 hero 阶段渲染 `conversation.hero.workspace`，传入 `open`、`anchorRef`、`selectedId = pendingWorkspaceId ?? sessionWorkspace?.workspaceId`、`onPick`、`onClose`。宿主决定切换、失败回退及草稿/附件迁移。插件向该 slot 注册 `makeHeroWorkspace`。 |
| `src/chrome.js:1479–1483,1637–1745` | `useSource(ctx.workspaces.list)` 订阅 `items`，现有 `composerContextEntries` 按 ID 匹配，标签按 `title → path → 未命名项目` 回退。无匹配时同一按钮显示「选择项目」。插件标记宿主行并管理项目菜单与 More 的开关；预设和 Forge 工作树仍由宿主提供。 |
| `src/style.css:349–374,541`、`assets/tokens.css:14–25,51–56,227–230` | 灰面由 `[data-dsc-hero-workspace-row]:has([data-dsc-composer-context])` 绘制。灰条用 `--cx-text-2`、项目按钮继承，浅色静止实测 `rgb(80, 80, 80)`、悬停实测 `rgb(13, 13, 13)`；文件夹继承 `currentColor`。灰条固定 `12px 12px 0 0`，是灰面容器而不是按钮的圆角。 |
| `src/style.css:249–260,846–850`、`src/client.js:2591–2613,2759–2796` | 输入卡和菜单已有 `@supports`、`×1.25`、超椭圆规则，可复用做法，但不修改它们。宿主主题状态提供 `data-dsc-color-scheme`；正文按实际输入卡宽度对齐。普通会话、侧栏标题、共享菜单及 Todo / Goal / Queue 仅作回归检查。 |
| `scripts/build.mjs:7–33,56–59`、`lib/client.js` | 构建拼接插件 CSS 和客户端源文件，生成受版本控制的客户端 bundle。现有样式测试读 bundle，浏览器测试复用宿主 ASAR 和真实 Chromium；不手改 bundle。 |

**参考差异：** 对照了 [design.md](https://codex-design.beacon.host/design.md)、[站点 CSS](https://codex-design.beacon.host/codex-design.css)、[令牌](https://codex-design.beacon.host/tokens.json)、[组件](https://codex-design.beacon.host/components/)、[原应用样式](https://codex-design.beacon.host/real/) 和 [实机审计](https://codex-design.beacon.host/audit/#chat-composer)。示例灰条是未选中状态，使用次级文本和 `12px` 基值；图二是已选工作区，色样中有纯黑，顶部轮廓更接近 `16px` 普通圆角；站点暗色裁图更接近 `20px` 超椭圆。按已确认的 Mini Plan，在插件已有的圆角体系中选对应档位，不复制示例或改其他组件。

**允许的文件范围：** 本计划、`scripts/test-client.mjs`、`scripts/test-theme.mjs`、`src/chrome.js`、`src/style.css`、构建生成的 `lib/client.js`。开工前核对 `git status --short`、`git rev-parse --short HEAD` 和本表的代码锚点。允许保留他人的无关改动，不清理不属于本任务的文件；如果接口变化或需要新文件，按文末 Plan Adjustment 暂停。

## 3. Implementation Steps

### Step 1

#### Target

`scripts/test-client.mjs::chromeMenuFixture(t, 'hero')` 与 `Hero` 测试组件、`scripts/test-theme.mjs::hero composer context strip and card styles ship in the generated bundle`。本步只修改测试，不构建，使用未修改的 `lib/client.js` 取得红测。

#### Current Behavior

现有浏览器夹具覆盖项目菜单图标与 More 的 Tab / Escape，但 hero 容器缺少 `data-conversation-content` 且选中项固定为 `p1`，没有执行并断言灰条级联。静态测试还把旧 `12px` 写进与高度、内外边距合并的正则。

#### Change

- [x] 在现有夹具增加第二个短名项目，并把 `Hero` 的选中项作为测试输入。保留现有预设和 Forge DOM、More 行尾挂载及菜单用例。

```js
const snapshot = {items: [
  {workspaceId: 'p1', title: '隔离项目'},
  {workspaceId: 'p2', title: '第二项目'}
]};
// Workspace 创建语句保留原样。
function Hero() {
  const nativeAnchor = useRef(null);
  const [selectedId, setSelectedId] = useState('p1');
  window.setHeroFixtureSelection = setSelectedId;
  return h('div', {
    'data-conversation-content': '',
    'data-content-phase': 'hero',
    'data-conversation-region': 'composer'
  }, h('div', null,
    h('button', {ref: nativeAnchor}, '宿主项目入口'),
    h(Workspace, {anchorRef: nativeAnchor, selectedId, onPick: setSelectedId}),
    h('button', null, '标准模式'), h(ForgeFixture)));
}
```

- [x] 在现有项目 picker 浏览器用例附近添加两个测试，沿用现有的环境跳过条件，但实际执行必须配置浏览器和 ASAR，不能用 skip 充当验收：

```js
test('hero project strip uses primary ink only for resolved projects', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  const trigger = page.locator('[data-dsc-composer-context] > button');
  const more = page.getByRole('button', { name: '更多设置' });
  const color = locator => locator.evaluate(el => getComputedStyle(el).color);
  const projectInk = () => trigger.evaluate(el => [
    getComputedStyle(el.lastElementChild).color,
    getComputedStyle(el.querySelector('svg path')).fill
  ]);
  const theme = value => page.evaluate(value => { document.body.dataset.dscColorScheme = value; }, value);
  const black = ['rgb(0, 0, 0)', 'rgb(0, 0, 0)'];

  await trigger.waitFor();
  await theme('light');
  assert.deepEqual(await projectInk(), black, 'the resolved project must not inherit the muted row color');
  assert.equal(await color(more), 'rgb(80, 80, 80)');
  await trigger.hover();
  assert.deepEqual(await projectInk(), black);
  await trigger.click();
  const menu = page.getByRole('menu', { name: '选择项目' });
  await menu.waitFor();
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
  assert.deepEqual(await projectInk(), black);
  await menu.getByRole('menuitemradio', { name: '第二项目', exact: true }).click();
  await menu.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: '第二项目', exact: true }).waitFor();
  await page.mouse.move(0, 0);
  assert.deepEqual(await projectInk(), black);

  await theme('dark');
  assert.deepEqual(await projectInk(), ['rgb(252, 252, 252)', 'rgb(252, 252, 252)']);
  for (const selectedId of ['missing', undefined]) {
    await page.evaluate(id => window.setHeroFixtureSelection(id), selectedId);
    await page.getByRole('button', { name: '选择项目', exact: true }).waitFor();
    for (const [scheme, muted] of [
      ['light', 'rgb(80, 80, 80)'],
      ['dark', 'rgba(255, 255, 255, 0.7)']
    ]) {
      await theme(scheme);
      assert.deepEqual(await projectInk(), [muted, muted]);
      assert.equal(await color(more), muted);
    }
  }
});

test('hero project strip rounds only the exposed top corners', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  const row = page.locator('[data-dsc-hero-workspace-row]');
  await row.waitFor();
  for (const width of [900, 375]) {
    await page.setViewportSize({ width, height: 600 });
    const result = await row.evaluate(el => {
      const css = getComputedStyle(el);
      return {
        supports: CSS.supports('corner-shape: superellipse(1.5)'),
        top: [css.borderTopLeftRadius, css.borderTopRightRadius],
        bottom: [css.borderBottomLeftRadius, css.borderBottomRightRadius],
        shape: css.cornerShape, height: el.getBoundingClientRect().height, overflow: css.overflow
      };
    });
    const radius = result.supports ? '20px' : '16px';
    assert.deepEqual(result.top, [radius, radius]);
    assert.deepEqual(result.bottom, ['0px', '0px']);
    if (result.supports) assert.equal(result.shape, 'superellipse(1.5)');
    assert.equal(result.height, 40);
    assert.equal(result.overflow, 'visible');
  }
});
```

- [x] 在样式测试中把锁死旧半径的断言替换为以下内容。保留本测试所有其他断言；静态检查覆盖浏览器不支持超椭圆时的基础声明，浏览器检查覆盖实际计算值。

```js
assert.match(strip, /height:\s*40px[^}]*margin:\s*0 auto -2px[^}]*padding:\s*0 12px/);
assert.match(strip, /border-radius:\s*var\(--cx-radius-2xl\)\s+var\(--cx-radius-2xl\)\s+0 0/);
const enhancedStrip = css.match(/@supports \(corner-shape: superellipse\(1\.5\)\)\s*\{[^{}]*\[data-dsc-hero-workspace-row\]:has\(\[data-dsc-composer-context\]\)\s*\{([^}]*)\}/)?.[1];
assert.ok(enhancedStrip, 'the hero strip gets its own enhanced radius rule');
assert.match(enhancedStrip, /border-radius:\s*calc\(var\(--cx-radius-2xl\)\s*\*\s*1\.25\)\s+calc\(var\(--cx-radius-2xl\)\s*\*\s*1\.25\)\s+0 0/);
assert.match(enhancedStrip, /corner-shape:\s*superellipse\(1\.5\)/);
```

#### Reason

让同一组测试分别证明静止项目名的级联错误和顶角的几何差异，而不把按钮半径、面板位置或输入卡重测混进修复。

#### Risk

测试渲染真实插件组件，但项目列表和切换回调是夹具，不能替代 DSH 实机切换。若测试在到达目标断言前就失败，先检查新增的测试标记、点击定位和浏览器依赖，不进入生产改动。

#### Verification

在仓库根目录的 Git Bash 中执行。第 2–4 步沿用同一环境变量；若路径因机器变化不可用，用已安装的等价路径，不安装新依赖。

```bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-cli/node_modules/playwright'
export DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
export DSC_BROWSER_CHANNEL=chrome
node --check scripts/test-client.mjs
node --check scripts/test-theme.mjs
node --test --test-name-pattern='hero project strip|hero composer context strip' scripts/test-theme.mjs scripts/test-client.mjs
```

预期：语法通过；定向测试退出非零、0 跳过。浏览器第一处旧前景是 `rgb(80, 80, 80)`，旧动态半径为 `12px`；静态基础声明也因旧 `12px` 失败。记录实际失败及原因。

### Step 2

#### Target

`src/chrome.js:1721–1732::makeHeroWorkspace`，`src/style.css:362,370–374`。`lib/client.js` 仅通过构建同步。

#### Current Behavior

已选项目与占位按钮都使用相同的继承色，`title` 已用于标签提示，不能把它当作新的业务状态。

#### Change

- [x] 在项目按钮 `title: project?.label,` 下一行增加一个纯展示标记。不得改 `composerContextEntries`、菜单回调或状态：

```js
          'data-dsc-hero-project-selected': project ? '' : undefined,
```

- [x] 给现有浅色灰条规则增加局部的项目名前景，并在现有悬停规则后添加只命中已选项目按钮的前景。共享 hover / expanded 样式不改。

```css
body[data-dsh-codex-style][data-dsc-color-scheme="light"] [data-content-phase="hero"] [data-dsc-hero-workspace-row] {
  --dsc-hero-strip-fill: #f3f3f3;
  --dsc-hero-project-ink: #000;
}
```

```css
body[data-dsh-codex-style] [data-conversation-content][data-content-phase="hero"] [data-dsc-hero-workspace-row] [data-dsc-composer-context] > button[data-dsc-hero-project-selected] {
  color: var(--dsc-hero-project-ink, var(--cx-text));
}
```

#### Reason

把已有数据里的“选中值”与“占位”分开，就像选择器的 value 和 placeholder。不把灰条父级改成主前景，避免改变 More 和宿主控件；SVG 继续用本身的 `currentColor`。

#### Risk

若把选择器放宽到整行，会误改占位、More 或预设；若仅覆盖默认状态，hover / expanded 会复现色差。新规则依赖现有 hero 边界，且优先级高于通用 hover 颜色，不影响背景及焦点规则。

#### Verification

```bash
npm run build
node --test --test-name-pattern='hero project strip uses primary ink|composer project picker uses|exits More|More can dismiss|hero workspace separates|composer context entries' scripts/test-client.mjs
```

预期：构建及定向测试退出 0、0 跳过；两项圆角红测仍留到 Step 3。检查构建差异实际仅落在预期的 `lib/client.js`；文件表在 Coding 完成后统一更新。

### Step 3

#### Target

`src/style.css:355–362` 的 hero 灰条面，构建生成 `lib/client.js`。参考但不编辑 `src/style.css:256–258,847–850` 的现有增强样式。

#### Current Behavior

灰条上下角固定 `12px 12px 0 0`，未参与现有超椭圆增强。行宽、行高和卡片叠合已提供所需布局。

#### Change

- [x] 替换灰条规则中现有的半径声明，保留同一行的 `overflow`，保留其余声明：

```css
  border-radius: var(--cx-radius-2xl) var(--cx-radius-2xl) 0 0; overflow: visible;
```

- [x] 紧接基础灰条规则，加同选择器的 `@supports` 块。只改变上角，不改下方输入卡和共享半径：

```css
@supports (corner-shape: superellipse(1.5)) {
  body[data-dsh-codex-style] [data-conversation-content][data-content-phase="hero"] [data-dsc-hero-workspace-row]:has([data-dsc-composer-context]) {
    border-radius: calc(var(--cx-radius-2xl) * 1.25) calc(var(--cx-radius-2xl) * 1.25) 0 0;
    corner-shape: superellipse(1.5);
  }
}
```

#### Reason

复用输入卡相同的形状策略和本地容器圆角令牌，同时保持灰条作为附接面的上下角分工；不需要动布局或用 `overflow: hidden` 绘制圆角。

#### Risk

不同浏览器能力和 Windows 缩放下抗锯齿不同。按相同缩放比较外轮廓，不比较字体抗锯齿逐像素；若要改变条宽、接缝或输入卡才能对齐，属于扩大范围，暂停申请调整。

#### Verification

```bash
npm run build
node --test --test-name-pattern='hero project strip|hero composer context strip|composer input card uses|composer width axis|composer project picker uses|exits More|More can dismiss|hero workspace separates|composer context entries' scripts/test-theme.mjs scripts/test-client.mjs
```

预期：构建退出 0，新增与相关旧用例通过、0 跳过；宽窄窗口灰条下角为 `0px`，输入卡维持原规则。记录实跑浏览器支持的是哪一支；基础 CSS 回退断言始终必须通过。

### Step 4

#### Target

`package.json` 现有测试入口、已构建的 `lib/client.js`、隔离的 DSH 测试配置和本文 `Verification Checklist`。本步不追加产品或测试改动，只补验证记录。

#### Current Behavior

定向测试能锁定颜色与形状，但不能覆盖真实宿主切换、灰条与输入卡的实际拼接或其他模块的回归。仓库只有 `build` 和 `test`，没有独立 lint / typecheck 脚本。

#### Change

- [x] 用本计划第 5 节的检查项在隔离配置中对拍、烟测；记录 DSH 版本、主题、视口、缩放、对拍范围和未覆盖项。无可用环境不能宣称已实机通过；将基础声明和 CSSOM 模拟与真实旧浏览器验收分开记录。
- [x] 运行全量测试和差异检查，完成实际文件表与 Execution Log。遇到疑似基线失败，先对照未改基线；如须改额外文件或扩大范围，不顺手修。

#### Reason

确认局部样式没有引发菜单、焦点和相邻输入组件的回归，并为最终报告区分自动化证据和真机证据。

#### Risk

定向用例通过不能证明全量通过；跳过的浏览器用例不能替代实机对拍。任何真实未验证场景在最终报告中列出，不以字符串检查替代。

#### Verification

```bash
node --check src/chrome.js
node --check scripts/test-client.mjs
node --check scripts/test-theme.mjs
npm test
git diff --check
git status --short
```

记录退出状态、测试通过/失败/跳过数。`git status --short` 只应增加本计划允许的任务差异；不暂存或覆盖别的任务文件。

## 4. Changed Files Tracking

根据隔离工作树对 `71df631` 的实际差异一次性填写。

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-10-codex-hero-project-strip-implementation-plan.md` | Add | 正式执行计划、实际文件清单和红绿测试及实机记录。 |
| `lib/client.js` | Modify | 由原构建脚本同步已选项标记、前景及上角样式。 |
| `scripts/test-client.mjs` | Modify | 用真实客户端组件验证已选和占位前景、项目切换、宽窄视口上角。 |
| `scripts/test-theme.mjs` | Modify | 更新灰条基础及超椭圆圆角断言，保留布局和输入卡检查。 |
| `src/chrome.js` | Modify | 在现有已选项目按钮上添加纯展示标记，不改变项目状态。 |
| `src/style.css` | Modify | 限定 hero 项目已选前景，并按浏览器能力增强两个上角。 |

## 5. Verification Checklist

- [x] **主流程 / 浅色：** 隔离 DSH 的 `factoryHR` 项目名与文件夹均为 `#000`，静止、悬停和展开不变。以 1× 对齐图二局部的灰条左右边界，顶部轮廓 17 行样本最大差约 2 设备像素；灰条 `712×40` CSS px，卡 `736×96`，各收 `12px`、叠合 `2px`。
- [x] **主流程 / 深色：** 从宿主设置实际切到深色，已选前景 `#fcfcfc`；灰面和接缝不变，复核站点暗色审计的上缘观感。
- [x] **关联：** 实机通过项目菜单切换、侧栏新建和项目内新建；预设打开不串菜单。隔离 Git 项目实测工作树开关、原生基准分支菜单、分层 Escape 和回焦；窄窗 Tab 到预设，More 的反向 Tab 由浏览器用例覆盖。用本地回环假模型发送并进入活动会话，灰条消失，输入卡原宽 `736px`、上角 `25px` 和附件、模型、权限入口仍在；dock 和正文由既有全量回归覆盖。
- [x] **边界：** 浏览器夹具覆盖未选和 ID 缺失；实机选中项切换及 `230` 字符名称在 `760×600` 下省略，无碰撞，More 命中仍为 `28px`。实机应用内容缩放 `150%`（`DPR=1.5`）叠合仍为 `2px`。包内基础声明断言和隔离窗口临时跳过增强规则均读到 `16px` 上角。
- [ ] **未覆盖实机边界：** 未单独复测项目列表尚未就绪时从禁用输入区唤起选择器，未注入宿主切换失败；未用不支持 `corner-shape` 的真实浏览器或切换 Windows 系统级 DPI。未测试不同基准分支实际切换。
- [x] **Test：** 3 项预期红测，颜色步骤 6 项、圆角步骤 12 项均通过，`npm test` 全量 564 项通过、0 失败、0 跳过。
- [x] **Build：** `npm run build` 通过，`lib/client.js` 仅由构建生成。
- [x] **Lint：** 无独立 lint 脚本。`git diff --check` 和修改 JS 的 `node --check` 通过。
- [x] **Typecheck：** 无独立 typecheck 脚本，无 TS 类型改动；不适用。构建的 `vm.Script` 只检查 bundle 语法。

## Plan Adjustment

当前没有调整。若范围扩大、原计划不准确或需要修改额外文件，先暂停，记录**原计划、新发现、为何需要调整、新增修改范围**，等待确认后再继续。不要把未经批准的文件写入代码。

## Execution Log

### Step 1 Completed

**Modified:** `scripts/test-client.mjs`、`scripts/test-theme.mjs`。

**Changes:** 扩充原 hero 夹具；新增主前景和上角计算值测试，拆分原灰条半径的静态断言。

**Reason:** 区分已选与占位状态，锁定回归在现有渲染与级联而非宿主行为。

**Verification:** 两个测试文件语法检查通过。旧产物定向测试按预期退出 1：`3` 项失败、`0` 跳过；文字/图标实际 `#505050`，浏览器和样式产物均仍为旧 `12px`。

### Step 2 Completed

**Modified:** `src/chrome.js`、`src/style.css`、`lib/client.js`（生成）。

**Changes:** 已选项目按钮增加展示标记；浅色局部设 `#000`，深色复用主前景，文件夹继续继承。没有增加状态或修改菜单逻辑。

**Reason:** 修复已选值继承占位次级色的问题，同时保留未选、More 与预设的区别。

**Verification:** 构建与 `6` 项定向测试通过，`0` 跳过。

### Step 3 Completed

**Modified:** `src/style.css`、`lib/client.js`（生成）。

**Changes:** 灰条仅上角换成 `16px` 基础 / `20px` 超椭圆，下角 `0`；条高、宽轴、叠合和溢出行为未改。

**Reason:** 使用现有圆角阶梯和平台能力检测，不修改输入卡或全局令牌。

**Verification:** 构建与 `12` 项定向测试通过，`0` 跳过；Chromium 覆盖增强分支，bundle 断言覆盖基础声明。

### Step 4 Completed

**Modified:** 本计划文档。只在所有检查结束后更新实际文件表。

**Changes:** 完成全量回归、普通窗口与窄窗、深浅主题、内容缩放和本地合成项目烟测。未改动日常 DSH 配置。

**Reason:** 核对真实宿主的接缝、焦点、工作区导航和普通会话不因局部样式改变。

**Verification:** `npm test` 564 通过、0 失败、0 跳过；JS 语法和补丁空白检查通过。初次未改基线有 19 项因正文平滑测试默认找 Edge 而未启动；改用 README 已说明的 `DSC_BROWSER_CHANNEL=chrome` 单跑全部 19 项通过，最终套件也使用同一设置。真实 DSH `0.2.2-rc.5` / Chromium `152` 实测见第 5 节；合成项目、截图和日志存于临时目录，未纳入 Git。
