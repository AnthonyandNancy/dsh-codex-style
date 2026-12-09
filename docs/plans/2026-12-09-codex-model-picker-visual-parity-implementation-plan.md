# Implementation Plan

**主题：** 输入框模型选择器与 Codex 桌面端视觉对齐
**状态：** 已获批并完成 Step 1–3；自动化验证通过，DSH 与 Codex 真机对照和原生 `/model` 联动待验收。
**基线：** 内层仓库 `dsh-codex-style/`，`codex/codex-design-five-fixes` @ `2893f1d`。文中路径均相对于该仓库。
**执行方式：** 用户批准后，按 Superpowers `executing-plans` 依序执行，按 `test-driven-development` 验证红绿。沿用 DSH/Cordis、React `h()`、CSS、Node.js ≥20 与现有 `node:test` + Playwright 夹具。

## 1. Goal

- **目标：** 将 composer 的推理档位面板和模型列表做成同一套 Codex 桌面风格。按附件图二至图四校准浅色，按设计站的原版样本核对深色。
- **成功标准：** 两个面板标称宽度 254 CSS px，锚点间距约 5px；圆角、表面、0.5px 轮廓及软投影一致。档位和模型名共享居中的两行 hover；列表普通行约 28px、左右各约 4px 留白，勾选与 hover 分离。相同缩放和 DPR 下对照对应控件截图；不以自动化断言替代真机视觉验收。
- **不包含：** 不替换模型目录和档位，不删 DSH 的搜索、渠道分组、描述与错误提示；不改提交协议、原生 `/model` UI、权限菜单、侧栏及 composer 布局。不导入整份外部 CSS、官方 SVG、新依赖或在线运行时资源；保留触发器 14px/22px 排版基线、模型切换流程、滚动、键盘及焦点行为。

## 2. Current Understanding

- **数据流：** 宿主 `InputBar` 通过 `conversation.input.model` 渲染控件并传入 `locked`。插件在 `src/client.js:1523` 注册替代视图，订阅 `modelDirectories.directoryFor(sessionId).store`。宿主从 `remote.session.modelCatalog()` 读目录，从会话投影读当前选择；`directory.select()` 经 `sessions.selectModel()` 提交，同会话的原生 `/model` 消费同一目录。状态和服务仍归宿主。
- **本地状态：** `makeModelPicker`（`src/client.js:1343`）持有 `pane/shown/closing/query/error`；有推理档位先开推理面板，无当前模型或不支持 reasoning 时直达列表。点击标题只导航；换模型、提交或重置档位才写入目录。`ReasoningSlider`（`src/client.js:1277`）保存拖动预览、当前目标及 Max 动画状态，不是第二份会话状态。
- **复用与根因：** 两种视图复用 `Popover`（`src/client.js:180`）的 portal、视口夹紧、重测、外点关闭和 Escape 回焦，但宽度分别是 255/330px，默认间距 9px，投影与内缩不同。标题外层和模型名各有一个点击入口，只有模型名绘制 hover；模型列表继承 `Option` 的通用密度及 hover，又被浅色通用选择器覆盖。另一处视觉差异是浅色滑块的常驻蓝圈。
- **已核对的参照：** 图一插件模型名 hover 约 98×24px、`#eee`；图三原版两行内容块约 76×40px、`#f0eff0`，宽度随文字变。图五插件列表宽 330px、行高 34px、hover 约 `#f6f6f6`；图二/四原版约 254px、28px、`#f0eff0`。原版编译 CSS 的模型选择器宽为 `4px × 63.5`，标题和重置均为外层按钮命中、内层绘制状态。图三轨道和白色滑块均约 24px，浅色填充采样 `#007acc`，深色审计样本 `#3a83f7`。这些颜色是特定背景下的实拍参考，不硬写像素基准给不同主题。
- **参考顺序：** [design.md](https://codex-design.beacon.host/design.md)、[CSS](https://codex-design.beacon.host/codex-design.css)、[tokens](https://codex-design.beacon.host/tokens.json)、[组件库](https://codex-design.beacon.host/components/#effort-popover)、[原版样式渲染](https://codex-design.beacon.host/real/)、[原版编译 CSS](https://codex-design.beacon.host/app/app-primary.css)、[结构报告](https://codex-design.beacon.host/app-markup-report.md)和[深色审计裁图](https://codex-design.beacon.host/audit/#effort-popover)用于交叉核对。几何以图二至四和模型专属规则为先，通用规范用于主题和投影；不套用组件库示例的 250px、22px 滑块或固定五档。
- **影响范围：** 手改 `scripts/test-client.mjs`、`src/client.js`、`src/style.css`，由现有构建刷新已追踪的 `lib/client.js`。复用 `Option`、`Icon` 的箭头/勾选、现有重置 SVG、`assets/tokens.css` 的表面/阴影/字体/焦点令牌。通用 `Option`、`.dsc-menu`、`.dsc-option`、`.dsc-pill`、宿主服务、构建脚本及其他菜单的默认行为不改。重叠的历史计划不视为已合入实现。

## 3. Implementation Steps

**开工门槛（仅获批后）：** 复核 `git status --short --branch`、`git rev-parse --short HEAD` 和重叠文件 diff；保留已有未跟踪计划。确认 DSH ASAR、Playwright、Chromium 可用。夹具读取生成包，开始红绿验证前确保 bundle 与基线源码匹配。记录 DSH/Codex 版本、主题、窗体和 DPI/缩放。按 Coding Execution 指令在阶段结束后统一登记第 4 节和 Execution Log。

### Step 1 — 建立可执行的回归断言

#### Target

`scripts/test-client.mjs:1088–1293` 的两个模型浏览器用例。复用 mock 目录、`__selectCalls` 和现有浏览器启动方式；服务就绪/重绑用例不动。

#### Current Behavior

已有四例覆盖服务就绪/重绑与模型切换、载荷、无当前模型、窄窗和 pending。第一条浏览器用例把标题写死为 `DIV`，并比较一行完整 CSS 文本；没有度量 hover 区、常驻阴影或键盘激活。

#### Change

- [x] 删除上述两个脆弱断言。保留 14px/22px、无中间视图、现有鼠标路径、选择 payload 和无页面错误断言。增加两轮明暗主题检查：第一轮组验证面板外壳和列表，仍以点击 `.dsc-reasoning-heading strong` 进入列表；第二轮组验证标题两行、独立重置及 Enter/Space。两组顺序执行，确保 Step 2 后能独立判断外壳和列表是否已通过。
- [x] 复用以下几何断言；在 900×760 夹具上测试正常间距，不把边界夹紧场景要求为固定间距。每次先设置 `document.body.dataset.dscColorScheme` 再开面板；通过 `page.mouse.move(890, 750)` 移开指针后读静止状态。

  ```js
  const trigger = page.locator('.dsc-model-trigger');
  const readBg = locator => locator.evaluate(el => getComputedStyle(el).backgroundColor);
  const checkSurface = async panel => {
    await panel.waitFor({ state: 'visible' });
    await panel.evaluate(el => Promise.allSettled(el.getAnimations().map(a => a.finished)));
    const box = await panel.boundingBox(), anchor = await trigger.boundingBox();
    assert.ok(box && anchor);
    const gap = box.y >= anchor.y + anchor.height
      ? box.y - anchor.y - anchor.height : anchor.y - box.y - box.height;
    assert.ok(Math.abs(box.width - 254) < 1, 'picker outer width');
    assert.ok(Math.abs(gap - 5) < 1, 'picker anchor gap outside clamped cases');
    const style = await panel.evaluate(el => {
      const { borderTopWidth, boxShadow } = getComputedStyle(el);
      return { borderTopWidth, boxShadow };
    });
    assert.equal(style.borderTopWidth, '0px');
    assert.match(style.boxShadow, /0px 0px 0px 0\.5px/);
    assert.match(style.boxShadow, /0px 8px 16px -4px/);
    return box;
  };
  ```

- [x] 每个主题对 `.dsc-reasoning-pop` 和 `.dsc-model-panel` 调 `checkSurface`。列表用现有 Test Model/Other Model，断言普通行边框盒高 28px、左边距 4px（均容差 <1px）；所选行静止背景透明、hover 已选行/未选行均取主题色，`aria-checked` 分别仍为 `true/false`。下面代码放在每轮取得 list 面板与 `listBox` 之后：

  ```js
  const tint = scheme === 'light' ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.08)';
  const selected = list.getByRole('menuitemradio', { name: 'Test Model', exact: true });
  const other = list.getByRole('menuitemradio', { name: 'Other Model', exact: true });
  const row = await selected.boundingBox();
  assert.ok(row && Math.abs(row.height - 28) < 1 && Math.abs(row.x - listBox.x - 4) < 1);
  await page.mouse.move(890, 750);
  assert.equal(await readBg(selected), 'rgba(0, 0, 0, 0)');
  await selected.hover();
  assert.equal(await readBg(selected), tint);
  await other.hover();
  assert.equal(await readBg(other), tint);
  assert.equal(await readBg(selected), 'rgba(0, 0, 0, 0)');
  assert.equal(await selected.getAttribute('aria-checked'), 'true');
  assert.equal(await other.getAttribute('aria-checked'), 'false');
  ```

- [x] 标题主题轮组中，取 `heading = effort.locator('.dsc-reasoning-heading')`、`face = heading.locator('.dsc-reasoning-heading-content')`。依次 hover `heading.locator('strong')` 和 `heading.locator('.dsc-reasoning-model')`：`assert.equal(await readBg(face), tint)`，`assert.equal(await readBg(heading), 'rgba(0, 0, 0, 0)')`。再 hover 独立的 `.dsc-reasoning-reset`，标题内层应透明。分别用 `await heading.press('Enter')` 和 `await heading.press('Space')` 打开列表，断言 `__selectCalls` 仍为空。每轮用 Escape 关闭、断言触发器回焦并等待 panel 卸载。第二条用例保留现有 pending 鼠标断言，再模拟 Enter 并断言未导航、未提交。
- [x] 增补滑条回归时继续用模拟目录的真实调用作为断言，不硬编码线上模型或固定档数：使用夹具已有低/高/Max，补齐 fixture 中已声明但缺失的默认档；滑条 `Home` / `End` 分别提交首/末档，模拟拖动后派发 `pointercancel` 不增加调用，Reset 只提交一次当前模型的默认档。在单独断言段执行，避免改写原有模型切换的调用顺序。

#### Reason

计算样式、实际边框盒和事件结果能同时抓到 hover 画错位置、浅色覆盖及误提交；旧的 DOM 标签和 CSS 字符串无法做到。

#### Risk

必须等待进场动画结束，不能用未稳定的位置判定间距。测试 skipped 或夹具没启动是环境问题，不是有效的红灯。

#### Verification

`DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' node --test --test-name-pattern='model picker' scripts/test-client.mjs`。新增测试应因旧宽度、间距或行为不符失败，不能超时或跳过。只读调查基线是 4/4 通过、0 跳过，不是实施结果。

### Step 2 — 统一面板外壳与列表密度

#### Target

`src/client.js:180–238` `Popover` 定位与 `src/client.js:1380–1396` `makeModelPicker` 渲染；`src/style.css:465–475、548–556、727–735` 模型专属层；由现有构建刷新 `lib/client.js`。

#### Current Behavior

模型两视图分别传 255/330px，锚点距 9px；列表面板 padding 为 8px、行高实测 34px。两套投影都可能在浅色被通用规则覆盖，长目录由整个面板滚动。

#### Change

- [x] `Popover` 增加 `anchorGap = 9`；仅默认 `top/top-start` 共用分支的三处 `9` 换为 `anchorGap` 并加入 layout effect 依赖。保留 point 和显式 bottom/right 分支、12px 安全边距、重测和所有焦点/退出处理。模型实例传：

  ```js
  width: 254, anchorGap: 5, role: 'dialog',
  className: 'dsc-model-picker-popover ' + (shown === 'effort' ? 'dsc-reasoning-pop' : 'dsc-model-panel')
    + (closing ? ' dsc-menu-closing' : '')
  ```

- [x] 列表分支用 `h('div', { className: 'dsc-model-list' }, …)` 包现有分组列表、加载/空目录、渠道错误。标题、搜索及外层通用提交错误留在滚动区之外；现有过滤、选中、`Option` 行与成功/失败分支不动。列表上限从原版的 316px 起，随视口限高收缩，极短窗口仍可滚动外面板，不能截掉错误或搜索。
- [x] 外壳局部使用以下样式，优先级须高于浅色通用覆盖。去掉 `.dsc-reasoning-pop` 自己的旧圆角/投影，其 padding、裁切和进场暂留，Step 3 再校准。圆角 12px，支持桌面曲率时乘 1.25。表面优先复用主题现有填充；支持时采用 90% 填充和 8px blur，其他环境保留实色。边缘和阴影常驻，不随行 hover 变化。

  ```css
  body[data-dsh-codex-style] .dsc-ui.dsc-menu.dsc-model-picker-popover {
    --dsc-picker-edge: rgb(255 255 255 / 8%);
    --dsc-picker-hover: rgb(255 255 255 / 8%);
    background-color: var(--cx-popover-fill);
    border: 0;
    border-radius: var(--cx-radius-xl);
    box-shadow: 0 0 0 .5px var(--dsc-picker-edge), var(--cx-shadow-xl);
  }
  body[data-dsh-codex-style][data-dsc-color-scheme="light"] .dsc-model-picker-popover {
    --dsc-picker-edge: rgb(0 0 0 / 8%);
    --dsc-picker-hover: rgb(0 0 0 / 6%);
  }
  @supports (corner-shape: superellipse(1.5)) {
    body[data-dsh-codex-style] .dsc-ui.dsc-menu.dsc-model-picker-popover {
      border-radius: calc(var(--cx-radius-xl) * 1.25);
      corner-shape: superellipse(1.5);
    }
  }
  @supports (background-color: color-mix(in oklab, white 90%, transparent)) and (backdrop-filter: blur(8px)) {
    body[data-dsh-codex-style] .dsc-ui.dsc-menu.dsc-model-picker-popover {
      background-color: color-mix(in oklab, var(--cx-popover-fill) 90%, transparent);
      backdrop-filter: blur(8px);
    }
  }
  .dsc-menu.dsc-model-panel { display: flex; flex-direction: column; padding: 4px; }
  .dsc-model-panel > :not(.dsc-model-list) { flex: none; }
  .dsc-model-list { flex: 0 1 auto; min-height: 28px; max-height: 316px; overflow: auto; }
  .dsc-model-panel .dsc-option {
    min-height: 28px; padding: 4px 8px; gap: 6px;
    border-radius: 8px; font-size: 14px; line-height: 20px;
  }
  .dsc-model-panel .dsc-option-copy { overflow-wrap: anywhere; }
  body[data-dsh-codex-style] .dsc-ui.dsc-model-panel .dsc-option:is(:hover, :focus-visible) {
    background-color: var(--dsc-picker-hover);
  }
  body[data-dsh-codex-style] .dsc-ui.dsc-model-panel .dsc-option[aria-disabled="true"]:is(:hover, :focus-visible) {
    background-color: transparent;
  }
  .dsc-ui.dsc-model-panel .dsc-option:focus-visible { outline-offset: -2px; }
  .dsc-model-panel .dsc-model-search:focus-visible {
    outline: 2px solid var(--cx-focus); outline-offset: -2px;
  }
  ```

- [x] 保留标题、搜索及渠道标签的现有内容，左右 padding 统一 8px，使文字起点与模型行对齐；`.dsc-model-group` 用 12px tertiary。描述自然增高不锁高，既有勾选 SVG 不收缩。hover 不设尺寸或位移，不把勾选背景当成 hover。

#### Reason

定位使用 JS 宽度，不可只覆盖 CSS 宽度。把壳和行密度限制在模型选择器，既还原对应状态，也避免波及权限与侧栏菜单。独立结果区保留 DSH 的目录容量。

#### Risk

窄面板更容易遇到长名称和多行描述；滚动区必须能用键盘访问且焦点不被裁切。相邻计划若改变公共菜单级联或 `Popover` 参数，先核对差异，不要补全局 override。

#### Verification

`npm run build` 后跑 Step 1 命令：两主题外壳和列表断言应先通过，标题相关断言可继续失败至 Step 3。用无档位模型直达列表，检查长说明、多组滚动、搜索和错误未被裁掉；抽查权限、项目、侧栏视图菜单的定位未变。构建只预期更新 `lib/client.js`。

### Step 3 — 还原两行标题高亮、独立重置和滑条

#### Target

`src/client.js:1277–1328` `ReasoningSlider`；`src/style.css:556–592、630–650、734–741`；由构建刷新 `lib/client.js`。

#### Current Behavior

外层可点击、内层模型按钮单独画 hover；重置独立但命中/高亮偏小。轨道 24px、滑块 28px；14px/28px 常量分散在指针、填充、刻度、滑块和粒子位置，浅色停在任意档也绘制蓝圈。

#### Change

- [x] 外层改为单个原生按钮，两行都是其子内容，仍只调用一次 `onSelectModel`；`aria-disabled` 与现有 pending 守卫保留。重置为独立兄弟按钮，保留 `onReset` 与现有 SVG，在 SVG 外加 `.dsc-reasoning-reset-face`。主标题按钮仍覆盖留白，实际高亮只画中间两行：

  ```js
  h('button', {
    type: 'button', className: 'dsc-reasoning-heading',
    'aria-disabled': pending ? 'true' : undefined,
    title: '修改模型', onClick: () => { if (!pending) onSelectModel(); }
  }, h('span', { className: 'dsc-reasoning-heading-content' },
    h('strong', null, level.name),
    h(Icon, { name: 'chevron', size: 12, style: { transform: 'rotate(-90deg)' } }),
    h('span', { className: 'dsc-reasoning-model' }, modelName)))
  ```

- [x] 推理面板内缩 `8px 11px`；居中标题行高至少 48px，左右各保留 32px 安全区。内容块 20px + 16px 两行，padding `2px 4px`、圆角 6px；首行档位和右箭头、次行居中省略模型名。复用文字色及 Max 特殊色。重置位于右上且命中 32×32px，独立 26×26px 高亮（圆角 7px）。移除旧模型名胶囊及浅色硬覆盖，不覆盖共享焦点规则。关键样式如下：

  ```css
  .dsc-ui .dsc-reasoning-heading {
    display: flex; align-items: center; justify-content: center;
    width: 100%; min-height: 48px; padding: 4px 32px; margin: 0; text-align: center;
  }
  .dsc-reasoning-heading-content {
    display: grid; align-items: center; min-width: 0; max-width: 100%;
    grid-template-columns: 14px minmax(0, auto) 14px;
    grid-template-rows: 20px 16px; padding: 2px 4px; border-radius: 6px;
  }
  .dsc-reasoning-heading strong { grid-area: 1 / 2; }
  .dsc-reasoning-heading-content > svg { grid-area: 1 / 3; color: var(--cx-text-3); }
  .dsc-reasoning-model {
    grid-area: 2 / 1 / 3 / -1; min-width: 0; white-space: nowrap;
    overflow: hidden; text-overflow: ellipsis;
    color: var(--cx-text-2); font-size: 12px; line-height: 16px;
  }
  .dsc-ui .dsc-reasoning-reset {
    top: 0; right: 0; width: 32px; height: 32px; padding: 0;
  }
  .dsc-reasoning-reset-face {
    display: grid; place-items: center; width: 26px; height: 26px; border-radius: 7px;
  }
  .dsc-ui .dsc-reasoning-heading:focus-visible { outline: none; }
  .dsc-reasoning-heading:focus-visible .dsc-reasoning-heading-content {
    outline: 2px solid var(--cx-focus); outline-offset: 1px;
  }
  .dsc-reasoning-heading:not([aria-disabled="true"]):is(:hover, :focus-visible) .dsc-reasoning-heading-content,
  .dsc-reasoning-reset:not([aria-disabled="true"]):is(:hover, :focus-visible) .dsc-reasoning-reset-face {
    background-color: var(--dsc-picker-hover);
  }
  ```

- [x] 保留 24px 轨道和两侧 2px margin；白色滑块校准为 24px、刻度点取 4px，去掉浅色静止蓝圈、保留轻阴影和滑条本体的键盘焦点。局部填充色从图三 `#007acc`、暗色审计 `#3a83f7` 校准，不改全局 accent。保留动态档数、Max 表现、退场与减少动效路径。
- [x] 共用一套端点内缩和进度坐标：删除旧的内联 scale/translate 及未消费的 `--ratio/--fill-ratio`；用以下尺寸和百分比驱动样式与指针计算，保留预览/提交/取消/重置逻辑：

  ```js
  const thumbSize = 24;
  const inset = thumbSize / 2;
  const stopAt = fraction => 'calc(var(--dsc-effort-inset) + (100% - 2 * var(--dsc-effort-inset)) * ' + fraction + ')';
  const fromPointer = e => {
    const box = track.current.getBoundingClientRect();
    const fraction = (e.clientX - box.left - inset) / Math.max(1, box.width - 2 * inset);
    return Math.round(Math.max(0, Math.min(1, fraction)) * (count - 1));
  };
  // 用作现有滑条根节点的 style。
  const sliderStyle = {
    '--dsc-effort-thumb-size': thumbSize + 'px',
    '--dsc-effort-inset': inset + 'px',
    '--dsc-effort-progress': stopAt(ratio)
  };
  // 每个刻度使用 left: stopAt(count > 1 ? i / (count - 1) : 0)。
  ```

  `.dsc-slider-fill` 改为 `inset: 0 auto 0 0; width: var(--dsc-effort-progress)`，沿用原进度动效时长并改过渡属性为 width；`.dsc-thumb-position` 用 `translateX(calc(var(--dsc-effort-progress) - var(--dsc-effort-inset)))`。`.dsc-thumb` 的宽/高读滑块尺寸；滑块和 `.dsc-burst` 的 left 都读内缩。单档比例仍是 0，不产生多余提交。

#### Reason

原生按钮统一鼠标和键盘语义；两行内容块承担视觉反馈而不缩小标题命中区。共用滑条几何避免缩小滑块后出现点击档位与实际提交不一致。

#### Risk

重置与标题不得重叠触发，焦点不能被裁掉；长名称、省略、轨道两端、小数像素、指针取消和 pending 需覆盖。不能用静态截图判断 Max 动效逐帧一致，也不为还原截图改动宿主档位语义。

#### Verification

`npm run build` 后重跑 Step 1 命令，全部模型选择器用例通过且无跳过。鼠标和键盘验证标题两行/两侧留白、重置互不串动作；检查拖动/取消、Home/End、轨道首尾、重置及 pending 的实际 payload。用图三及站点深色裁图对照标题、滑块、边缘和 hover；完成第 5 节。

## 4. Changed Files Tracking

仅登记独立工作树 `worktrees/codex-model-picker-visual-parity` 中相对 `2893f1d` 的实际改动。

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-09-codex-model-picker-visual-parity-implementation-plan.md` | Add | 承载已审批计划、实际变更、分步执行及验证记录。 |
| `scripts/test-client.mjs` | Modify | 替换标签/CSS 字符串断言，测量明暗主题面板、hover、键盘焦点和滑条；检查实际提交载荷及 pending 守卫。 |
| `src/client.js` | Modify | 仅模型实例使用 254px 宽和 5px 锚点间距；包裹列表滚动区，统一原生标题按钮及滑条坐标。 |
| `src/style.css` | Modify | 模型专属的面板表面、阴影、列表密度、两行 hover、独立重置和 24px 滑块样式。 |
| `lib/client.js` | Modify | 由 `npm run build` 重新生成，未手改。 |
| `scripts/test-theme.mjs` | Modify（合并调整） | 将 main 新增的旧 12px 内边距断言更新为已批准的 8px 11px，其他主题断言保留。 |

## 5. Verification Checklist

- [x] **主流程（夹具）：** 两类面板、两行标题鼠标及 Enter/Space、当前模型不重复提交、240×320 视口下筛选后用 Tab/End 滚动并回车提交、拖动提交与取消、Home/End、重置、Escape 回焦和外点关闭。用目录替身记录并核对提交载荷。
- [x] **视觉（夹具）：** 以 DSH 0.2.2-rc.5 宿主资源、Chromium 151.0.7922.34、900×760 CSS px、DPR 1 抓取明暗主题的两行标题/重置、列表静止、已选 hover、未选 hover。两个面板宽 254px、非夹紧间距 5px，列表 28px 行高与 4px 边距，标题高亮高 40px，滑条/滑块 24px。对照图三、四与暗色参考；浅色截图 hover 主色为 `#f0f0f0`，原图为 `#f0eff0`。字体、背景合成与宿主附加内容不同，不按整图判定像素相同。
- [x] **关联（夹具）：** 模型目录就绪与重绑；抽测共享 Popover 的 top/top-start/bottom-start/right 默认间距、边框、方向键以及 Escape 回焦；权限和侧栏菜单相关自动化用例通过。
- [x] **边界（夹具）：** 缺失模型、无/单档、加载/空目录/渠道失败、选择失败后重试、锁定、pending、子代理守卫；搜索无结果、多组长描述、长模型名省略、短窄视口、列表滚动及明暗切换、滑条减少动效。
- [x] **Build / Test：** 构建和语法/空白检查通过。模型选择器 7/7、0 跳过；配置现有 Playwright 与 Chromium channel 后全量 320/320、0 失败、0 跳过。
- [x] **Lint / Typecheck：** 项目无独立脚本，不适用；未新增工具。
- [ ] **真机验收：** 未替换日常 DSH profile、未在真机操作原生 `/model` 与 composer 的双向联动。新建/已有会话、实际权限及项目/会话/侧栏菜单逐项抽查，以及与 Codex 桌面端同缩放、同背景的一比一视觉验收仍待执行。

```bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSC_PLAYWRIGHT_PATH="$(node -p 'require("node:path").dirname(require.resolve(require("node:os").homedir()+"/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))')"
export DSC_BROWSER_CHANNEL=chromium
npm run build
node --check src/client.js
node --check scripts/test-client.mjs
node --check lib/client.js
node --test --test-name-pattern='model picker' scripts/test-client.mjs
npm test
git diff --check
git status --short --branch
```

验证材料（本机临时目录，未加入仓库）：截图 `C:/Users/guojl/AppData/Local/Temp/dsc-model-picker-acceptance.F0qtWA/`；全量 Chromium 日志 `C:/Users/guojl/AppData/Local/Temp/dsc-model-picker-chromium.9coFYM`。

## Plan Adjustment

实现阶段无技术方案调整。合并阶段 main 已新增一条推理面板 12px 内边距测试，与本计划的 8px 11px 冲突；报告 Additional Change Required 后，用户再次要求合并，按该最小调整更新 `scripts/test-theme.mjs` 的这一条断言，不改生产样式。

## Execution Log

执行工作树：`codex/model-picker-visual-parity`，由 `codex/codex-design-five-fixes @ 2893f1d` 创建。实现阶段原工作树与已有未跟踪计划保持不动；本地提交及合并见下方记录，未推送或安装。

### Step 1 Completed

- **Modified：** `scripts/test-client.mjs`。
- **Changes：** 在原宿主资源夹具中新增宽度/间距、列表 hover 和勾选状态、标题与重置键盘路径、滑条载荷与取消断言。
- **Reason：** 用几何、计算样式及操作结果替代标签和样式字符串快照。
- **Verification：** 基线模型用例 4/4。加入断言后，旧产物分别以 255px 宽度、没有两行共享高亮、28px 滑块触发三条预期失败；没有因环境跳过或超时。

### Step 2 Completed

- **Modified：** `src/client.js`、`src/style.css`、`lib/client.js`（构建）。
- **Changes：** 统一模型选择器外壳和锚点，局部设置密度与主题 hover；保留搜索、分组、描述和错误，列表可单独滚动。
- **Reason：** 修正两个面板宽度和行状态的不一致，不改其他菜单默认样式和定位。
- **Verification：** 两个主题的外壳及列表用例先通过；主题测试 13/13。240×320 窄窗夹具验证搜索、长说明、分组、错误显示与键盘滚动。Step 3 的两个分组仍按预期未通过。

### Step 3 Completed

- **Modified：** `src/client.js`、`src/style.css`、`lib/client.js`（构建）、`scripts/test-client.mjs`（等待 Reset 状态更新）。
- **Changes：** 原生标题按钮覆盖原命中范围，仅两行内容绘制 hover 和焦点；重置独立。轨道、24px 滑块、刻度、填充及指针使用同一组端点。
- **Reason：** 还原标题局部高亮并保持键鼠与既有提交语义一致。
- **Verification：** 模型用例 7/7，0 跳过；截图与补充边界验证见第 5 节。

### Final Verification

- 未指定 Playwright 路径时全量 301 通过、19 跳过、0 失败（基线同样跳过 19 条正文平滑测试）。仅补路径的尝试使该组默认查找不存在的 Edge，另有一次未修改的 work-steps 动画断言失败。加 `DSC_BROWSER_CHANNEL=chromium` 后全量 320 通过、0 失败、0 跳过；未修改无关测试和浏览器安装。
- 视觉截图为 Windows Chromium 加载真实 DSH 渲染资源与生成包，不是已安装插件的真机截图；应用内的待验收项已单列。

### Local Main Integration

- 功能提交：`364cb5e`；目标 main 起点：`7dd8114`。保留 main 的浮层、HoverCard 与内在宽度 Popover 改动，模型面板使用已批准的内边距；生成包由合并源码重新构建，不手选任一分支产物。
- 初次合并测试 331/332 通过；唯一失败为 main 新增的旧内边距断言。按用户合并指令进行最小测试调整后，主题 15/15，全量 332/332，无失败、无跳过；构建、语法及空白检查通过。
- 全量日志：`C:/Users/guojl/AppData/Local/Temp/dsc-picker-main-verified.7oWJep`。
- 原检出目录和其未跟踪计划保持原样；没有推送、安装或追加滑块描边。真机视觉验收与原生 `/model` 联动仍待验证。
