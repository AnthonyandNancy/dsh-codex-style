# Implementation Plan

**主题：** 将 Todo 浮层的真实溢出滚条对齐 Windows Codex 桌面版

**状态：** 三步实现及与最新 main 的整合验证完成；浅色表现按批准的原版例外验收。

**调查基线：** `main` @ `291885d`（包含旋转图标裁切修复 `ae220eb`）。路径相对于内层 Git 仓库。

> 获得明确批准后，按 Superpowers `using-git-worktrees`、`executing-plans` 和 `test-driven-development` 执行：先确认红测，再最小修复，最后构建和回归。

**架构：** 宿主任务投影、React Portal、原生滚动与渐隐计算不变。仅给 Todo 浮层的列表补齐滚条颜色，由现有构建打包。

**技术栈：** React/Cordis、CSS、Node.js ≥20、`node:test`、Playwright/Windows Chromium、本机 DSH ASAR。

## 1. Goal

- **目标：** 真实溢出时保留细滚条。普通模式轨道透明，滑块采用原版低透明度配色，列表悬停或按下时提高不透明度；浅色普通模式中滑块与反相浮层底色相同，肉眼不可见（已确认保留原版表现）。高对比偏好使用系统色。
- **不包含：** 不改任务数据、dock 注册、浮层布局与定位、渐隐算法、SVG 或图标裁切；不改全局滚条、正文、侧栏、Goal、Queue、摘要或主题系统。无新依赖、版本变更、额外重构或架构变动；仅按 Coding 阶段授权本地提交并合并；不推送或发布。
- **成功标准：** 深浅主题的长列表均能滚到两端，普通模式不再有亮色轨道，悬停不重排任务；短列表末项旋转到斜角时仍无滚动范围、槽位或误渐隐；原有开合、焦点、定位与会话生命周期验证继续通过。

## 2. Current Understanding

- **数据流：** 宿主 `todo_write` 写入当前会话的 `todo/write` 全量快照，宿主维护 `todos` 投影；`src/client.js` 调用 `src/todo.js::mountCodexTodo` 注册 `conversation.input.dock` 同 ID 覆盖。`makeCodexTodoDock` 读取投影并派生进度；`CodexTodoProgress` 在悬停、聚焦或点击时打开 `TodoTaskPopover`，将清单 Portal 挂到 `document.body`。浮层开闭、定位、渐隐由组件维护；正文工具历史独立消费事件，不读浮层状态。
- **根因：** `.dsc-todo-list` 的 `overflow-y: auto` 允许真实滚动，`syncEdges()` 按滚动尺寸控制两端渐隐。所测 Chromium 中，`scrollbar-width: thin` 让宿主的 `::-webkit-scrollbar` 规则不再负责该列表的绘制；未声明的 `scrollbar-color` 为 `auto`，因此浅色方案在反相深底浮层上绘制默认亮轨。
- **实测：** Windows Chromium 中，当前客户端包短列表为 `70 / 70px`（可视高度 / 内容高度），无槽位或渐隐；20 项为 `320 / 512px`，出现 `10px` 槽，浅色轨道约 `#fcfcfc`，浮层底色 `#1a1c1f`。这是同类现象的复现；截图自身未记录构建号和滚动尺寸。现有 Todo 定向测试 5 通过、0 失败、0 跳过，未覆盖配色。
- **原版对照：** [设计站指南](https://codex-design.beacon.host/design.md)和[通用 CSS](https://codex-design.beacon.host/codex-design.css)描述了悬停才显示滑块和固定槽，没有 Todo 专用样例。Windows Codex `26.1120.6357.0` 的 `407859.bb57f12697.js::nB1X` 使用 `overflow-y-auto`、边缘渐隐，并未使用悬停隐藏类或固定槽。用打包样式 `4ff0598cbb79.css` 在 Windows Chromium 复核：轨道透明，深色滑块用白色 8% → 16%，浅色用 `#1a1c1f` 8% → 12%，在 `:hover` 或 `:active` 时加深，高对比用 `CanvasText Canvas`。此结果来自打包样式夹具，不代替真机验收。
- **确认范围：** 手改 `scripts/test-client.mjs` 和 `src/style.css`，构建生成 `lib/client.js`，同步维护本文。复用已有长列表夹具、主题标记和原生滚条局部配色写法；不改 `src/todo.js` 或其他滚动区。

## 3. Implementation Steps

**批准后前置检查：** 核对 `git status --short --branch`、`git rev-parse --short HEAD`、`git merge-base --is-ancestor ae220eb HEAD`，确认基线仍适用。从确认的提交建立独立工作树，不覆盖原树已有版本改动（包括生成包中的 `0.5.7`）或另一份未跟踪计划。以下是分支和目录均不存在时的命令；复制批准的计划后，仅在执行工作树维护记录。

```bash
git worktree add -b codex/todo-scrollbar-styling ../worktrees/codex-todo-scrollbar-styling HEAD &&
cp -n docs/plans/2026-12-10-codex-todo-scrollbar-styling-implementation-plan.md \
  ../worktrees/codex-todo-scrollbar-styling/docs/plans/2026-12-10-codex-todo-scrollbar-styling-implementation-plan.md &&
cd ../worktrees/codex-todo-scrollbar-styling
```

执行树缺锁定依赖时运行 `npm ci`，不修改清单或锁文件。若实际行为、影响范围或文件白名单与计划不符，记录 **Plan Adjustment** 并停等，不先改范围外文件。

### Step 1

#### Target

`scripts/test-client.mjs:8421` 的 `Todo portal preserves dock geometry, focus, updates and theme surfaces`；复用 `panel`、`tasks`、真实客户端包及宿主 React。

#### Current Behavior

用例覆盖短列表末项旋转、窄窗口长列表、边缘渐隐、焦点及会话生命周期；长列表未检查配色，默认 headless 参数可能隐藏滚条。

#### Change

- [x] 仅给本用例的 `chromium.launch` 添加 `ignoreDefaultArgs: ['--hide-scrollbars']`。在原短列表的 `frames.push` 样本中加入 `gutter: list.offsetWidth - list.clientWidth`；在原帧断言循环中解构 `gutter` 并补 `assert.equal(gutter, 0, 'short Todo has no scrollbar gutter');`。保留原旋转帧断言。
- [x] 在长列表的 `data-fade-bottom` 断言后、设置 `scrollTop` 前插入：

```js
  const list = panel.locator('ul');
  const readScrollbar = expected => list.evaluate((el, expected) => {
    const style = getComputedStyle(el);
    // 由同一浏览器解析参考值，不依赖 oklab 或系统色的序列化格式。
    const sample = document.createElement('span');
    sample.hidden = true;
    sample.style.colorScheme = style.colorScheme;
    sample.style.scrollbarColor = expected;
    document.body.append(sample);
    const expectedColor = getComputedStyle(sample).scrollbarColor;
    sample.remove();
    return {
      color: style.scrollbarColor,
      expectedColor,
      width: style.scrollbarWidth,
      hovered: el.matches(':hover'),
      geometry: {
        offsetWidth: el.offsetWidth,
        clientWidth: el.clientWidth,
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
      },
    };
  }, expected);
  await page.emulateMedia({ contrast: 'no-preference', forcedColors: 'none' });
  for (const [theme, thumb, hoverAlpha] of [['light', '#1a1c1f', 12], ['dark', '#fff', 16]]) {
    await page.evaluate(theme => { document.body.dataset.dscColorScheme = theme; }, theme);
    await page.mouse.move(1, 1);
    const rest = await readScrollbar(`color-mix(in oklab, ${thumb} 8%, transparent) transparent`);
    assert.equal(rest.hovered, false);
    assert.ok(rest.geometry.scrollHeight > rest.geometry.clientHeight, 'long Todo has a real scroll range');
    assert.equal(rest.width, 'thin');
    assert.notEqual(rest.expectedColor, 'auto', 'browser resolves reference scrollbar color');
    assert.equal(rest.color, rest.expectedColor, `${theme} idle Todo scrollbar color`);
    await list.hover();
    const hover = await readScrollbar(`color-mix(in oklab, ${thumb} ${hoverAlpha}%, transparent) transparent`);
    assert.equal(hover.hovered, true);
    assert.equal(hover.color, hover.expectedColor, `${theme} hovered Todo scrollbar color`);
    assert.equal(hover.width, 'thin');
    assert.deepEqual(hover.geometry, rest.geometry, `${theme} scrollbar hover preserves geometry`);
  }
  await page.emulateMedia({ contrast: 'more' });
  const contrast = await readScrollbar('CanvasText Canvas');
  assert.equal(contrast.hovered, true);
  assert.notEqual(contrast.expectedColor, 'auto', 'browser resolves system scrollbar colors');
  assert.equal(contrast.color, contrast.expectedColor, 'hovered Todo scrollbar follows system contrast colors');
  await page.emulateMedia({ contrast: null, forcedColors: null });
  await page.mouse.move(1, 1);
  await page.evaluate(() => { document.body.dataset.dscColorScheme = 'light'; });
```

#### Reason

让测试明确抓住真实溢出时的默认配色，同时保留假溢出回归，防止用隐藏滚条或取消滚动掩盖故障。

#### Risk

不要将长列表槽宽固定断言为 10px（系统可能使用 overlay 滚条）。复用原先已聚焦的触发器，让鼠标离开列表时浮层保持打开；恢复主题和媒体设置，避免影响后续断言。

#### Verification

- [x] 不改 CSS 或客户端包，不先构建；在 Windows Git Bash 运行：

```bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
export DSC_PLAYWRIGHT_PATH="$(cygpath -m "$HOME")/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"
export DSC_BROWSER_CHANNEL=chrome
node --test --test-name-pattern='Todo portal preserves' scripts/test-client.mjs
```

预期用例执行，失败点为 `light idle Todo scrollbar color`，实际值为 `auto`。跳过、依赖问题或前置几何断言失败不算预期红测。

### Step 2

#### Target

`src/style.css:86–90`，`[data-dsc-todo-popover]` 主题规则和 `TodoTaskPopover` 的 `.dsc-todo-list`。

#### Current Behavior

列表使用 `overflow-y: auto` 与 `scrollbar-width: thin`；`scrollbar-color` 为 `auto`。已有浅色面板覆盖，图标的裁切独立于列表。

#### Change

- [x] 在现有 `body[data-dsh-codex-style] [data-dsc-todo-popover]` 规则内增加：

```css
--dsc-todo-scrollbar-thumb: color-mix(in oklab, #fff 8%, transparent);
--dsc-todo-scrollbar-thumb-active: color-mix(in oklab, #fff 16%, transparent);
```

- [x] 在现有浅色 `body[data-dsh-codex-style][data-dsc-color-scheme="light"] [data-dsc-todo-popover]` 规则内增加：

```css
--dsc-todo-scrollbar-thumb: color-mix(in oklab, #1a1c1f 8%, transparent);
--dsc-todo-scrollbar-thumb-active: color-mix(in oklab, #1a1c1f 12%, transparent);
```

- [x] 在现有 `.dsc-todo-list` 规则之后、第一条 `[data-fade-*]` 规则之前加入：

```css
body[data-dsh-codex-style] [data-dsc-todo-popover] .dsc-todo-list { scrollbar-color: var(--dsc-todo-scrollbar-thumb) transparent; }
body[data-dsh-codex-style] [data-dsc-todo-popover] .dsc-todo-list:where(:hover, :active) { scrollbar-color: var(--dsc-todo-scrollbar-thumb-active) transparent; }
@media (prefers-contrast: more) {
  body[data-dsh-codex-style] [data-dsc-todo-popover] .dsc-todo-list { scrollbar-color: CanvasText Canvas; }
}
```

#### Reason

仅补齐原生滚条的绘制颜色，而不改变滚动层。使用 `:where()` 不提高状态规则优先级，使后置的高对比规则同时覆盖静止、悬停和按下。

#### Risk

浅色反相浮层的滑块可能接近底色，符合已测原版行为；不通过亮轨补偿。不加固定槽、不隐藏滚条，不改溢出、遮罩、尺寸或 `forced-color-adjust`。

#### Verification

- [x] 运行 `git diff --check -- src/style.css`，审阅 `git diff -- src/style.css`，确认只有 Todo 局部配色和状态规则变化。生成包绿测在 Step 3 执行。

### Step 3

#### Target

`lib/client.js` 的 `CSS_TEXT`，由现有 `scripts/build.mjs` 生成。

#### Current Behavior

构建将 `src/style.css` 拼入客户端包，从 `package.json` 生成版本号，并更新其他已有产物。浏览器用例读取生成包，而非 CSS 源文件。

#### Change

- [x] 在执行工作树运行 `npm run build`，不手改生成包或复制回原工作区。核对 `git diff --name-only -- lib` 只列出 `lib/client.js`。
- [x] 在未提交的执行树上比较基线和新包，确认只改 Todo 样式段：

```bash
node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const lf = text => text.replace(/\r\n/g, '\n');
const before = lf(execFileSync('git', ['show', 'HEAD:lib/client.js'], { encoding: 'utf8' }));
const after = lf(readFileSync('lib/client.js', 'utf8'));
const cssLine = /^    const CSS_TEXT = (".+");$/m;
const split = bundle => {
  const match = cssLine.exec(bundle);
  assert.ok(match, 'CSS_TEXT exists in generated bundle');
  const css = lf(JSON.parse(match[1]));
  const start = css.indexOf('body[data-dsh-codex-style] [data-dsc-todo-popover] {');
  const end = css.indexOf('.dsc-todo-list[data-fade-top] {', start);
  assert.ok(start >= 0 && end > start, 'Todo CSS boundaries exist');
  return [css.slice(0, start), css.slice(start, end), css.slice(end)];
};
assert.equal(after.replace(cssLine, ''), before.replace(cssLine, ''), 'non-CSS code and version remain unchanged');
const [beforePrefix, beforeTodo, beforeSuffix] = split(before);
const [afterPrefix, afterTodo, afterSuffix] = split(after);
assert.equal(afterPrefix, beforePrefix);
assert.equal(afterSuffix, beforeSuffix);
assert.notEqual(afterTodo, beforeTodo);
assert.match(afterTodo, /scrollbar-color: CanvasText Canvas/);
NODE
```

#### Reason

确保测试和发布入口实际加载新样式，且不混入原工作区已有版本变化或其他模块改动。

#### Risk

若构建导致其他产物内容变化或客户端版本变化，不把这些差异纳入本次改动；记录并更新 **Plan Adjustment** 后停等。

#### Verification

- [x] 用 Step 1 的环境重跑同一浏览器用例，预期通过且不跳过。
- [x] 运行 `node --test --test-name-pattern='Todo|todo' scripts/test-client.mjs scripts/test-theme.mjs scripts/test-icon-assets.mjs`、`npm test` 与 `git diff --check`。记录退出码和通过、失败、跳过数；完成下方真机核对，或明确注明未验证。

## 4. Changed Files Tracking

基于执行工作树实际差异生成，不包含原工作区已有的版本修改或其他未跟踪计划。

| File | Action | Change |
| ---- | ------ | ------ |
| lib/client.js | Modify | 通过现有构建生成，仅改变 CSS_TEXT 内的 Todo 样式段。 |
| scripts/test-client.mjs | Modify | Todo 浏览器回归覆盖长列表静止/悬停配色、悬停几何、高对比以及短列表无槽位。 |
| src/style.css | Modify | 仅给 Todo Portal 列表补透明轨道、深浅主题滑块和高对比系统色。 |
| docs/plans/2026-12-10-codex-todo-scrollbar-styling-implementation-plan.md | Add | 记录获批计划、实际文件差异、红绿测和验收结果。 |

## 5. Verification Checklist

- [x] **主流程（Windows Chromium）：** 短列表末项在 0 / 250 ms 均无槽位、假溢出和误渐隐。长列表在深浅主题闲置/悬停时配色正确、几何不变；补充浏览器探针实测透明轨道与浮层底色同色，按下为预期色。
- [ ] **关联流程（部分验证）：** Windows Chromium 实测滚轮、滚条拖拽、Home/End、两端渐隐、正文不跟滚、Escape 恢复焦点；焦点导航、开闭、会话转换、清空、减少动态效果以及关联模块通过现有测试。Windows DSH 实机与物理触控板未验证。
- [ ] **边界（部分验证）：** Windows Chromium 验证 0/1/2px 溢出、仅超过 1px 才出现渐隐、窄窗长标题换行和高对比系统色。未在 DSH 桌面壳测试系统缩放及原生高对比。
- [x] **Test：** 基线 523/0/0；预期红测 0/1/0；同用例绿测 1/0/0；Todo 定向 5/0/0；原工作树全量 523/0/0；整合最新 main 后全量 551/0/0（顺序为通过/失败/跳过）。
- [x] **Build：** npm run build 成功；生成包仅改变 Todo CSS，其他产物无内容变化。
- [x] **Lint：** 仓库无独立脚本，不适用。git diff --check 通过。
- [x] **Typecheck：** 仓库无独立脚本，不适用。

## Plan Adjustment

- **原计划：** 普通模式按原版配置低对比滑块，悬停或按下时加深，并在最初的 main 基线验证后本地合并。
- **新发现：** Windows Chromium 用 Windows Codex 原版样式复核，浅色滑块与轨道、浮层底色实测同为 RGB(26, 28, 31)，静止、悬停与列表按下均如此；深色已测滑块像素随交互变化。同时 main 前进到 29216f0，外壳改动与生成包发生重叠。
- **调整原因和确认：** 用户确认将普通浅色下滑块不可见验收为原版行为，不更改配色；与最新 main 整合后重建及复测。滚动范围、拖拽与高对比模式保留。
- **新增修改范围：** 无。合并时保留 main 已有的外壳改动及未提交版本更新，不推送或发布。

## Execution Log

### Step 1 Completed

- **Modified:** scripts/test-client.mjs
- **Changes:** 扩展原 Todo Portal 夹具，测两主题滚条、几何、高对比及短列表槽位。
- **Reason:** 捕获真实溢出的默认亮轨并防止假溢出复发。
- **Verification:** 样式和生成包未改时，单用例按预期失败，实际为 auto，失败点为 light idle Todo scrollbar color。

### Step 2 Completed

- **Modified:** src/style.css
- **Changes:** 增加作用域内滑块、轨道和交互态配色，不改布局、溢出或渐隐。
- **Reason:** 对齐已核对的原版 Todo 滚条。
- **Verification:** CSS 差异仅限 Todo，git diff --check 通过。

### Step 3 Completed

- **Modified:** lib/client.js
- **Changes:** 用原有构建脚本将样式打包。
- **Reason:** 回归用例与发布入口都读取生成包。
- **Verification:** 生成包边界检查通过；单用例、Todo 定向、全量均通过。实测滚动与边界结果见验收清单。

### Integration Verification

- 基于 main 29216f0 整合。测试与 CSS 补丁未变；仅生成的 lib/client.js 冲突，使用合并后的源码重建。
- 新包相比最新 main 的已提交包只改 Todo CSS；定向 5 通过，整合后全量 551 通过、0 失败、0 跳过。
