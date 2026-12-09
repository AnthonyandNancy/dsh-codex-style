# Implementation Plan

**主题：** 修复 Todo 最后一项进行中时出现的多余滚条
**状态：** 已批准并在 `codex/todo-spinner-scrollbar` 工作树完成编码和自动验证；Windows DSH 真机验收待做。
**调查基线：** `codex/codex-design-five-fixes` @ `e7066c2`；以下路径相对于内层 Git 仓库。
**执行方式：** 批准后按 Superpowers `executing-plans` 与 `test-driven-development` 顺序执行；先红测，后最小修复，再构建和回归。
**技术栈：** 现有 React/Cordis 客户端、CSS、Node.js ≥20、`node:test`、Playwright/Chromium 和本机 DSH `app.asar`。

## 1. Goal

- **目标：** Todo 浮层里的任务全部放得下时，末项图标的旋转不得产生滚动范围、右侧滚条或错误的底部渐隐。
- **不包含：** 更换 SVG、改变图标尺寸或动画、调整浮层视觉与定位、重写渐隐、改动全局滚条或对话区、修改 Todo 数据与生命周期、变更 Goal、Queue 或摘要面板。此次不承诺整个浮层的像素级还原。
- **成功标准：** 短列表在末项图标旋转到 45° 时仍有 `scrollHeight === clientHeight`，不显示底部渐隐；图标继续旋转且实际图形没有可见裁切。真正超高的列表仍可滚到底，渐隐状态正确；浮层开合、焦点导航和输入框几何不变。

## 2. Current Understanding

- **数据和调用链：** DSH `todo_write` → 当前会话的 `todo/write` 全量快照 → `todos` 投影 → `src/client.js::apply` 安装 `src/todo.js::mountCodexTodo` 的同 ID dock 覆盖 → `makeCodexTodoDock` 派生步数、进度 → `CodexTodoProgress` 响应悬停或焦点 → `TodoTaskPopover` portal 渲染清单。任务归宿主维护；插件只维护浮层开闭、几何和渐隐。正文工具记录不是这个 UI 的消费者。
- **渲染和滚动：** `TodoTaskPopover` 通过 `PrototypeIcon` 在每行渲染既有 `.dsc-todo-glyph` 外层与 SVG；`src/style.css` 让进行中 SVG 每 2 秒旋转一圈。`.dsc-todo-list` 使用 `overflow-y: auto`，`syncEdges()` 根据 `scrollTop`、`clientHeight`、`scrollHeight` 计算两端渐隐；定位逻辑也读取列表高度。
- **实测根因：** 当前发行包在 Windows Chromium 中，六项任务（倒数第二项换行、末项进行中）在 0° 为 `166 / 166px`（可视高度 / 滚动高度），45° 为 `166 / 168px`，出现 10px 滚条槽及底部渐隐；页面滚动范围不变。只在浏览器内给图标外层临时设 `overflow: hidden` 后，两角度均为 `166 / 166px`。30 项任务仍有真实滚动范围，`End` 能到底。调查期间既有 Todo 定向用例 5 项通过、0 跳过，未覆盖此旋转帧。
- **参照：** [Codex 设计站](https://codex-design.beacon.host/?utm_source=chatgpt.com#cards)提供通用滚条与渐隐原则，没有这个 Todo 浮层样例；Windows Codex `26.1120.6357.0` 的实际 Todo 组件（`407859.bb57f12697.js` 的 `nB1X`）在固定 16×16px 状态图标外层限制溢出，列表本身保留 `overflow-y-auto` 和边缘渐隐。对齐的是装饰层与内容滚动层的边界，不是全局隐藏滚条。
- **确认的范围：** 手改 `scripts/test-client.mjs` 和 `src/style.css`，由现有构建重新生成 `lib/client.js`，并维护本文。不改 `src/todo.js`、`src/chrome.js`、宿主或构建配置，不改已有未跟踪计划。仅本地执行，不在此计划中提交、合并或发布。

## 3. Implementation Steps

执行前核对 `git status --short --branch` 和当前 `HEAD`，确认目标仍包含已调查的 Todo 实现，且计划涉及的文件没有其他未核准修改。若执行需要新增文件、扩大行为范围，或实测与原计划冲突，先写入 **Plan Adjustment** 并停等确认。

### Step 1

#### Target

`scripts/test-client.mjs` 中的浏览器用例 `Todo portal preserves dock geometry, focus, updates and theme surfaces`。复用已加载的发行包、真实 DSH React、`tasks` store 和 `panel` 定位器。

#### Current Behavior

夹具覆盖普通浮层及长列表，但未在可完整容纳的列表中测量末项动画的斜角帧；其它用例通过并不能排除假溢出。

#### Change

- [x] 在 `Updated task` 断言之后、原窄窗口步骤之前插入下列断言。保留原测试及其长列表、焦点和减少动态效果验证。

```js
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => tasks.set([
    { content: '确认本轮修改范围', status: 'completed' },
    { content: '检查原始状态和测试结果', status: 'completed' },
    { content: '复核当前浮层定位', status: 'completed' },
    { content: '确认三种任务状态正常渲染', status: 'completed' },
    { content: '用较长的任务标题验证这一行在任务列表的可用宽度内自然换行，同时保持原有的任务行布局', status: 'completed' },
    { content: '验证最后一项运行时没有滚动条', status: 'in_progress' },
  ]));
  await panel.locator('li:last-child[data-status="in_progress"]').waitFor({ state: 'visible' });
  const frames = await panel.locator('ul').evaluate(async list => {
    const icon = list.lastElementChild.querySelector('.dsc-todo-glyph svg');
    const spin = icon.getAnimations().find(animation => animation.animationName === 'dsc-todo-spin');
    if (!spin) throw new Error('Expected the real Todo spinner animation');
    spin.pause();
    await spin.ready;
    const frames = [];
    for (const time of [0, 250]) {
      spin.currentTime = time;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      frames.push({
        time,
        overflow: list.scrollHeight - list.clientHeight,
        fadeBottom: list.hasAttribute('data-fade-bottom'),
        wrapped: list.children[4].offsetHeight > list.lastElementChild.offsetHeight,
      });
    }
    return frames;
  });
  for (const { time, overflow, fadeBottom, wrapped } of frames) {
    assert.equal(wrapped, true, 'the penultimate task wraps');
    assert.equal(overflow, 0, `short Todo has no scroll range at ${time}ms`);
    assert.equal(fadeBottom, false, `short Todo has no bottom fade at ${time}ms`);
  }
```

- [x] 保持 `src/style.css` 和 `lib/client.js` 原样，配置 Windows Git Bash 的现有浏览器依赖后跑红测：

```bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
export DSC_PLAYWRIGHT_PATH="$(cygpath -m "$HOME")/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"
node --test --test-name-pattern='Todo portal preserves' scripts/test-client.mjs
```

#### Reason

暂停真实动画并定位至指定时间，比等待滚条闪现更稳定；直接检查滚动范围，不依赖操作系统是否绘制滚条。

#### Risk

若动画不存在、浏览器用例被跳过、任务没有换行，或失败位置不是 45° 的溢出断言，不能当作有效红测。先核对浏览器、夹具和实际失败原因，不提前修改生产 CSS。

#### Verification

0ms 断言通过；未修复构建在 250ms 因非零滚动范围失败（调查中为 2px）。将测试文件加入第 4 节，记录测试命令、实际失败和跳过数，再进入 Step 2。

### Step 2

#### Target

`src/style.css` 的 `.dsc-todo-glyph`，即 `src/todo.js::TodoTaskPopover` 传给 `PrototypeIcon` 的外层类；`lib/client.js` 由构建生成。

#### Current Behavior

外层固定为 16×16px，但未限制 SVG 变换后的边界。末项靠近清单底边，旋转后越界的部分会增加清单的可滚动高度。

#### Change

- [x] 将这一条规则改为：

```css
.dsc-todo-glyph { width: 16px; height: 16px; margin-top: 1px; flex: none; overflow: hidden; }
```

- [x] 运行 `npm run build`，更新 `lib/client.js`，不手改生成文件。将 CSS 与产物分别记入第 4 节。

#### Reason

复用现有固定尺寸容器，像 Codex 一样在装饰层内部约束旋转边界。任务文字与 SVG 是不同元素；不隐藏列表滚条，不改变真正溢出时的滚动规则。

#### Risk

需确认被限制的是旋转外框，而不是可见图形；同时检查三态图标的大小、居中与旋转不变。构建若带出其它文件差异，不把它们纳入本修复，保留现状并按调整流程处理。

#### Verification

构建退出码为 0；使用 Step 1 的环境和命令重跑，同一用例通过且未跳过；0ms 与 250ms 均无多余滚动范围或底部渐隐。确认构建只更新计划内产物，并记录实测结果。

### Step 3

#### Target

现有 Todo 定向/全量用例、工作树差异及本文的 Execution Log。

#### Current Behavior

定向用例验证 Todo 的投影、覆盖生命周期、图标、样式、焦点与窄窗口；本次新增短列表回归。全量用例用于检查其它组件不受影响。

#### Change

- [x] 保持 Step 1 的环境变量，执行：

```bash
node --test --test-name-pattern='Todo' scripts/test-client.mjs scripts/test-theme.mjs scripts/test-icon-assets.mjs
npm test
git diff --check
git status --short
```

- [x] 检查第 5 节各项，记录通过、失败及跳过数；真机未验证的项目保持未勾选。核对只涉及计划内文件和先前已存在的未跟踪计划。

#### Reason

区分“短列表不该产生滚动范围”和“长列表必须可滚动”，同时防止出包时夹带其它工作。

#### Risk

部分全量用例会因环境前置条件缺失而跳过，不能记为通过；本地 Chromium 夹具也不能代替真机视觉验收。

#### Verification

Todo 定向回归无失败且浏览器用例未跳过；全量 `npm test` 无失败且记录实际跳过原因；`git diff --check` 通过。输出实施结果、验证和未覆盖范围，不在此计划中合并。

## 4. Changed Files Tracking

根据 `git status --short --untracked-files=all` 和实际差异填写。

| File | Action | Change |
| ---- | ------ | ------ |
| `scripts/test-client.mjs` | Modify | 为现有浏览器用例加入六项短列表和真实动画 0ms/250ms 的滚动范围、渐隐断言。 |
| `src/style.css` | Modify | 在固定 16×16px 的 `.dsc-todo-glyph` 外层限制旋转图标溢出。 |
| `lib/client.js` | Modify | 用现有构建重新生成客户端包；唯一内容差异为该 CSS 声明。 |
| `docs/plans/2026-12-09-codex-todo-spinner-scrollbar-implementation-plan.md` | Add | 保存执行计划并记录实际文件、红绿测试、全量回归和剩余验收。 |

## 5. Verification Checklist

- [ ] **主流程真机：** 在 Windows DSH 观察末项待办 → 进行中 → 已完成的完整周期，确认无滚条、错误渐隐、文字跳动或图标裁切。
- [x] **主流程自动验证：** 持久用例覆盖 0°/45°；Windows Chromium 补测两种主题、末项单行/换行以及每圈 16 个相位。短列表没有滚动范围、滚条槽、渐隐或布局变化；另对 5 个图标相位的截图与未裁切对照逐像素比较，绘制不变。
- [x] **关联流程自动验证：** 现有浏览器用例检查深浅主题、减少动态效果、悬停、Tab、Esc、会话切换、清空与卸载、浮层打开前后 dock 几何。补测页面滚动位置不受浮层长列表滚动影响；Goal、Queue、摘要面板没有代码变更。
- [x] **边界情况自动验证：** 倒数第二项及末项换行；280×380 窄窗口下 30 项列表，浏览器滚轮与 Home/End 可到达两端，渐隐正确。
- [ ] **边界情况真机：** Windows DSH 物理触控板、系统缩放及应用内视觉验收。
- [x] **Test：** 红测在 250ms 得到 2px 溢出、符合预期；修复后同用例通过。Todo 定向 5 项、全量重跑 361 项通过，最终 0 失败、0 跳过。
- [x] **Build：** `npm run build` 通过，跟踪的 `lib/client.js` 与源码同步。
- [x] **Diff：** `git diff --check` 通过，文件清单与实际变更一致。
- **Lint：** 不适用，当前 `package.json` 无独立脚本。
- **Typecheck：** 不适用，当前 `package.json` 无独立脚本。

## Plan Adjustment

当前无调整。若出现偏差，记录**原计划、新发现、调整原因和新增修改范围**，等待确认后再继续。

## Execution Log

工作树：`../worktrees/codex-todo-spinner-scrollbar`；分支：`codex/todo-spinner-scrollbar`，基于 `codex/codex-design-five-fixes` @ `e7066c2`。依赖通过 `npm ci` 安装，未改锁文件。全量基线默认 Edge 不存在，19 项未启动；使用测试已有的 `DSC_BROWSER_CHANNEL=chrome` 后，未修改基线 361 项通过，0 失败、0 跳过。

### Step 1 Completed

- **Modified:** `scripts/test-client.mjs`。
- **Changes:** 在现有 Todo 浏览器用例中插入六项任务夹具，暂停真实旋转，检查 0ms 和 250ms 的滚动范围及底部渐隐。
- **Reason:** 确保回归稳定命中最后一项旋转导致的假溢出，不依赖滚条显示时机。
- **Verification:** 保持 `src/style.css` 和 `lib/client.js` 原样，`node --test --test-name-pattern='Todo portal preserves' scripts/test-client.mjs` 在 250ms 断言失败：实际 2px、预期 0px，0 跳过。

### Step 2 Completed

- **Modified:** `src/style.css`、`lib/client.js`。
- **Changes:** 给 `.dsc-todo-glyph` 添加 `overflow: hidden`，由构建重新生成客户端包。
- **Reason:** 只限制装饰图标的外溢边界，保留旋转动画和列表真实溢出时的滚动。
- **Verification:** `npm run build` 成功；同一 Todo 浏览器用例 1 通过、0 失败、0 跳过。逐字对比客户端包，确认只有该 CSS 声明变化。

### Step 3 Completed

- **Modified:** `docs/plans/2026-12-09-codex-todo-spinner-scrollbar-implementation-plan.md`；本步不改源码、测试或产物。
- **Changes:** 完成定向和全量回归、补充浏览器边界验证，汇总实际差异及剩余真机验收。
- **Reason:** 确认消除假溢出的同时保留真正需要的滚动，且未扩大修改范围。
- **Verification:** Todo 定向 5 项全部通过。第一次 `npm test` 360 通过、1 失败、0 跳过；失败为未改动的正文流式动画时序用例，该用例单独复测通过，随后整套重跑 361 通过、0 失败、0 跳过。Windows Chromium 补测通过，结果见第 5 节；`git diff --check` 通过。未提交、合并或推送。
