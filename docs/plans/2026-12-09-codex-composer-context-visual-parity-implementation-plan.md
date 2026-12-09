# Implementation Plan

- **主题：** Codex 会话输入卡底距与上下文圆环视觉校准
- **状态：** 已获批准，编码与工作树验证已完成，实绩见执行记录。
- **调查基线：** 内层仓库 `main@94da331`；DSH Desktop `0.2.2-rc.5`。路径均相对于内层仓库根目录。
- **执行方式：** 审批后用 Superpowers `executing-plans` 依次执行，按 `test-driven-development` 做红测、最小实现、绿测；用 `using-git-worktrees` 隔离现有未提交工作。
- **技术栈：** DSH/Cordis 槽位、React `h()`、CSS/SVG、Node.js ≥20、`node:test`、Playwright/Chromium。

## 1. Goal

- **目标：** 旧统计 dock 折叠后，普通桌面主会话的输入卡与会话视口底边保持 Codex 的外部留白；将原有圆环的色阶与模型入口间距校准到原版。
- **成功标准：** 在正常桌面高度、活动主会话、圆环成功替代原生读数且 dock 确实为空时，卡片实体底边离会话视口底边 **16 CSS px**，不计投影；dock 无布局盒，宿主测高包含留白。唯一的圆环保持 **12×12px、2px 描边、28×28px 命中区**，进度弧为圆头，轨道透明度为 **.16**。标准双控件行的按钮盒净距 **4px**，环到模型文字盒 **14px** 左右；Windows 参考中到首字可见轮廓约 **15px**，用同缩放截图复核，不拿截图字形间隔代替 CSS gap。
- **不包含：** 不恢复旧统计条，不改宿主源码、安装或日常配置，不改投影、设置、下钻、预览/摘要交互、模型选择协议、共享浮层、全局主题或通用 `.dsc-pill`。不改空白首页及嵌入会话的外层底距，不调整 Todo/Goal/Queue、审批、发送控件的自身布局；不引入图标、依赖或 Firefox/ChatGPT 会话。只改 `3` 和 `4` 列明的文件，不做额外重构、发布或部署；按 Coding Execution 指令仅提交本次改动并本地合入 `main`。

## 2. Current Understanding

| 模块 | 已核实的实现与影响范围 |
| --- | --- |
| 输入卡与 dock | 宿主 `ConversationRoot → ConversationContent → conversation.composer.bar → InputBar`。`[data-composer-card]` 与 `[data-composer-dock]` 同父且相邻；`conversation.input.dock` 是卡片上方的独立槽，承载 Todo/Goal/Queue，不等于卡片下的 `conversation.composer.dock`。`src/style.css:244` 给输入卡包装设 `padding: 0`；`:259–265` 隐藏已退役读数、折叠确认为空的 dock。真实 ASAR `InputBar` 夹具中，接管后 dock 高度由 **24px 降到 0px**，卡片下移 24px、自身高度不变。夹具有固定容器底偏移，不能据此报真实线程的绝对底距。 |
| 读数与所有权 | `src/client.js::apply → src/composer-context.js::mountComposerContext → ComposerContextSeat`。宿主 `contextPressure`（`projectedTokens ?? pressureTokens`、`contextWindow`）、`contextBreakdown`、`sessionStats`、`tokenUsage` 加上已接受的 `ui-chat.performanceUsage` 驱动圆环和分层窗口。`composerContextLayout/Targets/RingFits` 检查本实例槽结构、可见性、注册冲突及几何；`useComposerContextTakeover` 只标记自己的 `data-dsc-context-retired/empty`，原生读数有焦点、已打开或合同不符时保留原生。数据与接管逻辑均不改。 |
| 右侧几何与触发 | `conversation.input.right` 紧邻 `conversation.input.model`，两槽在真实宿主中为 `display: contents`。标准控制父行 `12px` gap；圆环 SVG 在 `28px` 按钮内居中各留 `8px`；`src/client.js::makeModelPicker` 的 `.dsc-model-trigger` 从 `.dsc-pill` 得 `10px` 起始内边距。DSH 截图可见间隔约 `31px`。`src/style.css:272–283` 的默认环色为次级，轨道 `.35`，hover/expanded 时加亮；`ComposerContextRing` 的进度弧未设圆头。`Popover` 继续以两个真实按钮为各自锚点。 |
| 底部消费者 | 宿主 `seatResizeRef` 观察 `[data-composer-seat]` 及其直接父滚动区，将 `seat.offsetHeight` 写入 `--dsh-composer-height`。正文回到底部按钮、消息导航轨和轨迹页用该值避让。`src/session-summary.js` 查找实际 seat，交给 `src/client.js::Popover` 避让；模型/圆环浮层用按钮边界。`src/client.js` 的卡宽观察与 `src/body.js` 的正文布局、`src/todo.js` 和 `src/queue.js` 的卡片对齐只回归，不修改。 |
| 参考与差异 | 已交叉看 Beacon [design.md](https://codex-design.beacon.host/design.md)、[CSS](https://codex-design.beacon.host/codex-design.css)、[tokens](https://codex-design.beacon.host/tokens.json)、[components](https://codex-design.beacon.host/components/)、[real](https://codex-design.beacon.host/real/)、[audit](https://codex-design.beacon.host/audit/)、[markup](https://codex-design.beacon.host/app-markup-report.md) 与原版 SVG 索引。站点测的是 macOS `ChatGPT.app 26.901`，其工具行 `8px` 是卡片**内部** padding，且样例未展示用量环；`openai-codex-electron 26.707.31123` 的 `thread-scroll-layout-MDSc1YQW.js` / `progression-donut-BW3e91bL.js` 是另一版本。Windows 安装 `26.1120.6357.0`（内包 `26.1120.50957`）的 `4ff0598cbb79.css` 给桌面线程 `--thread-composer-bottom-inset: calc(var(--spacing) * 4)`；其普通链路是 **16 CSS px**，浏览器和极矮窗口变体不套用。`993845.87872ed7a7.js` 调用默认紧凑控制组；`366996.9782070574.js` 使用描述色、`.16` 轨道、圆头。Windows 浅色截图上环为约 `#777777` / `#ebebeb`，首字净距约 `15px`；深色尚无同状态像素对拍。原版是 `role="img"`，DSH 必须保留按钮及现有焦点反馈。 |

## 3. Implementation Steps

**开工门槛：仅在用户批准后。** 先运行 `git status --short --branch`、`git rev-parse --short HEAD`、`git diff --name-only`，记录执行 worktree 和 ASAR/浏览器路径。在现有主工作树保留 `CHANGELOG.md`、`README.md`、`package.json`、`package-lock.json` 和 `lib/client.js` 的预先改动；其中生成包的已有差异是 `PLUGIN_VERSION` 从 `0.5.6` 到 `0.5.7`。在隔离基线测试与构建，不把未提交的版本变更混进本修复。各步验证后汇报，编码完成后按实际差异一次性更新 `4` 和 `Execution Log`。若实际宿主结构、量测或测试推翻方案，范围扩大或必须修改额外文件，按 `Plan Adjustment` 记录并停下，等待确认。

### Step 1 — 在宿主测高范围内补独立底距

#### Target

- `scripts/test-client.mjs::nativeCardsBrowser / bootNativeComposer`，新用例 `composer context reserves the active main composer clearance`。
- `src/style.css`：`conversation.composer.bar` 下与空 dock 同父的输入卡包装；复用原有空 dock 谓词和 `--cx-space-4`。
- `lib/client.js`：由现有构建生成。

#### Current Behavior

卡片包装无 padding；处理空 dock 后失去原先的高度贡献。现有完整 `ConversationContent` 夹具主要覆盖嵌入式/审批，圆环夹具只渲染固定位置的 `InputBar`，均未断言真实活动主会话的外部 16px 和 seat 测量。

#### Change

- [ ] **红测：** 给 `nativeCardsBrowser` 加仅测试用的 `composerContextGeometry = false` 选项，以该布尔值调用 `bootNativeComposer(host, composerContextGeometry)`。开启时用现有 ASAR factory 导出 `ConversationRoot`，另从生成 bundle 的 `return module.exports;` 前暴露 `window.fixtureComposerContext = mountComposerContext`，通过本地路由 `/composer-context-test.js` 引入。现有嵌入式用例默认路径保持不变。
- [ ] **真实主会话夹具：** 在该分支沿用 `ConversationContent`、`InputBar`、session adapter、`ui-chat` stats 注册及现有 `configForms`。补 `conversation` session hook（`source({ activeTargets: new Set() })`）、已有模式对应的有效投影（例如 `contextPressure: source({ projectedTokens: 145000, contextWindow: 258000 })`），注册一个可见的 `conversation.input.model` 测试按钮。在 FixtureRoot 的 `children` 声明 `main.conversation: { kind: 'single', scope: 'session-maybe' }`，用真实 `ConversationRoot` 注册该槽并声明原 `conversation.header` 子槽；FixtureRoot 通过 `renderSlot('main.conversation', {})` 放入现有有界容器；用 `renderFactorySlot('conversation.content', { phase: 'active', variant: 'embedded', hero: false })` 作独立对照。只在夹具中暴露挂载/卸载圆环和增删无冲突的 dock 贡献，不在产品里补状态。
- [ ] **量测合同：** 以当前 seat 下的卡片为锚，用以下核心断言。挂载前先记录包装 padding、原生 dock、卡片尺寸；挂载后等圆环可见、dock 折叠、宿主高度变量同步，再断言差异。新增其他 dock 内容时断言包装恢复 `0px`、贡献仍可见；撤掉恢复 `16px`。卸载后覆核原生可见、包装恢复 `0px`，另核对嵌入对照不获该 padding。

```js
const geometry = await card.evaluate(card => {
  const seat = card.closest('[data-composer-seat][data-conversation-region="composer"]');
  const scroll = seat.parentElement;
  const viewportBottom = scroll.getBoundingClientRect().top + scroll.clientTop + scroll.clientHeight;
  return {
    clearance: viewportBottom - card.getBoundingClientRect().bottom,
    wrapperPadding: getComputedStyle(card.parentElement).paddingBlockEnd,
    dock: getComputedStyle(card.nextElementSibling).display,
    seat: seat.offsetHeight,
    measured: scroll.style.getPropertyValue('--dsh-composer-height').trim()
  };
});
assert.equal(geometry.dock, 'none');
assert.equal(geometry.wrapperPadding, '16px');
assert.ok(Math.abs(geometry.clearance - 16) <= 0.5, JSON.stringify(geometry));
assert.equal(geometry.measured, geometry.seat + 'px');
```

- [ ] **最小实现：** 在现有空 dock CSS 后添加下列规则。首段要求真实主会话及 active 相位，避免给内层嵌入会话叠距；后段只匹配输入卡紧邻的已标记 dock，复用折叠规则的直接子元素保护。保留 dock 原来的 `display: none`，不改卡片尺寸、座位定位或 `--dsh-composer-dock-inset`。

```css
body[data-dsh-codex-style] [data-slot="main.conversation"] > [data-phase="active"]
  > [data-conversation-content][data-content-phase="active"] [data-conversation-scroll]
  > [data-composer-seat][data-conversation-region="composer"]
  [data-slot="conversation.composer.bar"]:not([data-conversation-content] [data-conversation-content] *)
  > :has(> [data-composer-card] + [data-composer-dock][data-dsc-context-empty]):not(:has(
    > [data-composer-dock] > :not([data-dsc-context-retired], [data-slot="conversation.composer.dock"]),
    > [data-composer-dock] > [data-slot="conversation.composer.dock"] > :not([data-dsc-context-retired])
  )) { padding-block-end: var(--cx-space-4); }
```

#### Reason

外部留白不该来自报表内容。把它置于被宿主测量的真实布局内，现有 ResizeObserver、正文和浮层可消费同一几何，不需要复制高度算法。

#### Risk

不要把卡片内部 padding、上方 dock 的水平 inset、阴影或系统窗口边界算作目标。React 换节点早于观察器清理时，CSS 子节点保护须同时阻止旧标记误折叠/误加距；原生、第三方、审批和轨迹布局不能叠加一份意外留白。若真实 ASAR 的主会话包装不匹配，先记录差异，不改用哈希类名或扩大作用域。

#### Verification

按 `5` 设置环境，运行 `node --test --test-name-pattern='composer context reserves the active main composer clearance' scripts/test-client.mjs`。红测应只败在旧实现的底距/包装 padding，而不是路由、夹具或跳过；CSS 修改后 `npm run build`，同命令绿测。记录接管前后、保留其他内容、卸载、嵌入对照的几何；确认扩大输入高度或滚到末轮时宿主变量仍同 seat 高度。

### Step 2 — 校准圆环描边和模型紧凑配对

#### Target

- `scripts/test-client.mjs::bootComposerContextFixture / composerContextBrowser`，新用例 `composer context matches the Codex ring paint and model gap`。
- `src/style.css` 的圆环触发器和标准控制组；`src/composer-context.js::ComposerContextRing` 的进度弧。
- `lib/client.js`：由现有构建生成。

#### Current Behavior

按钮盒与模型之间为宿主 `12px`；SVG 居中，模型起始 padding `10px`。同排间距偏大。圆环两笔取触发器的次级色，轨道 `.35`，打开和 hover 时弧同时变亮；进度弧端帽是默认平头。

#### Change

- [ ] **红测：** 为 `composerContextBrowser` 加仅当前用例使用的 `styledModel = false` 选项，传给 `bootComposerContextFixture`。开启时保持 `[data-fixture-model]` 标在按钮上，使用与 `makeModelPicker` 相同的 `div.dsc-ui.dsc-model > button.dsc-pill.dsc-model-trigger > span.dsc-model-name` 结构；原生模型行为仍由现有 model picker 测试覆盖。通过现有 ctx 注册一个 order 小于圆环的右槽测试项来验证两项条件失效，不把额外的贡献重排或隐藏。以下按英文/LTR 的典型桌面状态执行；主题切换后另查深色及交互状态。

```js
const model = page.locator('[data-fixture-model]');
const ring = page.locator(contextRingSelector);
const [hit, icon, button, name] = await Promise.all([
  ring.boundingBox(), ring.locator('svg').boundingBox(), model.boundingBox(),
  model.locator('.dsc-model-name').boundingBox()
]);
assert.equal(hit.width, 28);
assert.equal(hit.height, 28);
assert.equal(icon.width, 12);
assert.equal(icon.height, 12);
assert.ok(Math.abs(button.x - hit.x - hit.width - 4) <= 0.5);
assert.ok(Math.abs(name.x - icon.x - icon.width - 14) <= 0.5);
assert.ok(Math.abs(hit.y + hit.height / 2 - button.y - button.height / 2) <= 1);
assert.equal(await ring.locator('svg .dsc-composer-context-ring-track')
  .evaluate(el => getComputedStyle(el).opacity), '0.16');
assert.equal(await ring.locator('svg circle').last()
  .evaluate(el => getComputedStyle(el).strokeLinecap), 'round');
```

- [ ] **描边：** 保留 `r=5`、`pathLength=100`、十二点起画、原有 `percent > 0` 分支。进度弧的 circle 增加 `strokeLinecap: 'round'`，轨道改 `.16`，颜色落在 SVG 而不是全局令牌或按钮状态。按以下方案取共享底色：浅色透明黑的两笔叠印在白色输入卡上，目标接近实测轨道 `#ebebeb` 与弧线 `#777777`；单独设不透明 `#777` 会使轨道取样偏深。深色沿用 `--cx-text-3`，以同状态截图比对，不把包内近似写成实机结论。

```css
body[data-dsh-codex-style] .dsc-composer-context-ring { color: var(--cx-text-3); }
body[data-dsh-codex-style][data-dsc-color-scheme="light"] .dsc-composer-context-ring { color: rgb(0 0 0 / 49.4%); }
.dsc-composer-context-ring-track { opacity: .16; }
```

- [ ] **配对布局：** 在标准控制行上验证两个直接相邻槽、各只有预期的入口结构。用下面局部规则给控制组所需的 gap 与 inset；在现有圆环尺寸块的 `padding: 0` **之后**加 `padding-inline-start: var(--dsc-context-ring-inset, 0px)`，在 `.dsc-model-trigger` 加 `padding-inline-start: var(--dsc-context-model-inset, 10px)`。圆环仍由 grid 居中，起侧 `4px` 内边距只让 SVG 往模型侧自然偏 `2px`；不动按钮尺寸，不用 transform/负边距。让 `data-dsc-context-measuring` 和可见状态走相同样式，沿用 `composerContextRingFits` 的原生回退。

```css
body[data-dsh-codex-style] [data-slot="conversation.composer.bar"] [data-composer-card]
  :not([hidden], [inert], [aria-hidden="true"]):has(
    > [data-slot="conversation.input.right"]:first-child:not([hidden], [inert], [aria-hidden="true"])
      > [data-dsc-composer-context-trigger]:only-child:is(:not([hidden]), [data-dsc-context-measuring])
  ):has(
    > [data-slot="conversation.input.right"] + [data-slot="conversation.input.model"]:last-child:not([hidden], [inert], [aria-hidden="true"])
      > .dsc-model:only-child > .dsc-model-trigger:only-child:not([hidden], [inert], [aria-hidden="true"])
  ) {
  column-gap: var(--cx-space-1);
  --dsc-context-ring-inset: var(--cx-space-1);
  --dsc-context-model-inset: var(--cx-space-1);
}
```

#### Reason

原版圆环是低权重状态指示；局部配色和真实布局缩距能在保持焦点、可点击面积、模型盒的右侧锚点和组内垂直对齐的同时贴近参考。规则确认只有两个控件才改父行，避免压缩其他插件贡献。

#### Risk

`display: contents` 包装的矩形为 0，不能量包装；采用 SVG、按钮和文字盒三个独立边界。若 CSS 只对已显示态生效，候选测量会误拒绝窄窗；若测量触发 ResizeObserver 反复切换，则停下检查和记证据。第三方进右槽、模型隐藏或缺失时模型原有 padding/行 gap 必须恢复。圆头在极小正占用时更显眼，保持已存在的 0%/未知语义和现有动效，不增设动画。

#### Verification

运行 `node --test --test-name-pattern='composer context matches the Codex ring paint and model gap' scripts/test-client.mjs`，记录旧几何/描边导致的红测；修改后构建再运行。再跑圆环整组：明暗 stroke 取值、hover/expanded 不改变 SVG 颜色、焦点环保留；右槽额外贡献时复核 `12px/10px` 回退和模型命中区。用 0%/100%/无容量间切换验证段数与已存在的不可用文案。窄窗和长模型名仅在可用时维持近距；不能安全接管时正常回退。

### Step 3 — 重建并运行合并回归

#### Target

`lib/client.js`（`scripts/build.mjs` 的既有生成逻辑，脚本不改），`scripts/test-client.mjs` / `scripts/test-theme.mjs`（运行既有回归，后者不改），及本文记录。

#### Current Behavior

浏览器圆环夹具读生成版 `CSS_TEXT`，完整会话夹具也能通过 `FOLD_BUNDLE=1` 使用生成版。只有定向测试不足以证明主会话、嵌入、原生统计及其他控制在一起工作。调查前的历史通过数不是本次执行结果。

#### Change

- [ ] `npm run build`；使用 `git diff --name-only` 与 `git diff --check` 检查最终差异。`scripts/build.mjs` 会重写多个 `lib/` 文件，除了 `lib/client.js` 不应出现任何新增内容差异；同输入连续构建，两次 `git hash-object lib/client.js` 应相同。保留隔离基线版本，不手调生成对象。
- [ ] 按 `5` 运行定向浏览器和主题回归、生成包的主会话用例与全量测试。记录命令、退出结果、通过/失败/跳过数量、测量和截图条件；与当前桌面不能核实的项目记入 Remaining Risks，不声称通过。
- [ ] 按 `Execution Log` 记录改动和原因；核对差异、保留主工作区已有改动后，本地合入 `main`，不推送或发布。

#### Reason

生成包才是实际交付路径。单独验证源码和生成包，才能发现未打入 CSS/SVG 或影响已有消费者的回归。

#### Risk

缺 ASAR/Chrome 时用例会跳过；不是通过。生成器范围外差异、失败的作用域合同、需编辑其他测试文件或需要安装真实宿主补验均不可擅自扩大操作。

#### Verification

`npm run build`、定向命令、`node --test scripts/test-theme.mjs`、`npm test`、`git diff --check` 和语法检查均成功；关键用例没有环境性跳过。最后对照 `1` 的成功标准和下面的可视/交互清单。

## 4. Changed Files Tracking

| File | Action | Change |
| --- | --- | --- |
| `docs/plans/2026-12-09-codex-composer-context-visual-parity-implementation-plan.md` | Add | 记录批准范围、实际文件和验证结果。 |
| `src/style.css` | Modify | 空 dock 折叠时为活动主会话保留外部 16px 底距；局部调整标准圆环和模型的间距、SVG 明暗配色和轨道。 |
| `src/composer-context.js` | Modify | 仅为已有占用进度弧加圆头。 |
| `scripts/test-client.mjs` | Modify | 新增真宿主活动会话底距和圆环外观/间距回归，补充满占用断言。 |
| `lib/client.js` | Modify | 按既有构建流程生成包含此次 CSS 和 SVG 改动的客户端产物。 |

未将主工作树已有的版本、README、CHANGELOG 或其他计划草稿计入本次改动。

## 5. Verification Checklist

执行环境（Git Bash；从隔离工作树根目录运行）：

```bash
export TZ=Asia/Singapore
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSC_PLAYWRIGHT_PATH='C:/Users/guojl/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'
export DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
export DSC_BROWSER_CHANNEL=chrome
```

- [x] **主流程（深色参考缺口见执行记录）：** 同主题、同缩放/DPR、相近窗口大小和占用状态下对比 Codex 与 DSH 的普通会话。以视口内边界量外部 `16 CSS px`，以按钮、SVG、文字盒分别量 `4px / 14px`，截图复核首字轮廓约 `15px`（字体和抗锯齿允许约 1px 浮动）。对白底实机色比较弧/轨道完整覆盖像素，避开抗锯齿边缘；深色先核对令牌，再用同状态桌面对拍，缺图就显式标明限度。检查无旧栏/重复圆环。
- [ ] **关联流程（自动化、几何探针已验，独立桌面交互有未验项）：** hover、焦点预览、点击/触屏/Enter/Space、摘要下钻与返回、Escape 回焦及 reduced motion；模型/推理档位、发送/停止、附件、Todo/Goal/Queue、审批和顶部摘要继续可用；长对话、回到底部、消息导航轨以及轨迹避让无错位。
- [ ] **边界（见浏览器回归和未验项）：** 窄／矮窗口、右栏打开、长模型名、多行输入、明暗切换、占用未知/0%/100%、活动控制接管、原生读数有焦点/已开窗、第三方右槽/统计冲突、额外 dock 内容、切会话、首页、嵌入和停用。核对无重叠/双空白，原生回退及未知读数语义不变。
- [x] **Build：** `npm run build`；构建成功且只产生计划中的内容差异。
- [x] **Test（源码样式/生成包及全量）：** 执行下列命令；定向过滤之外的未选中用例不计入跳过结论，任何被选中的 ASAR/浏览器用例必须实际运行。

```bash
node --test --test-name-pattern='composer context|model picker keeps original|Todo portal preserves|Codex queue stays aligned|native conversation cards: composer|summary avoids the current composer' scripts/test-client.mjs
FOLD_BUNDLE=1 node --test --test-name-pattern='composer context reserves the active main composer clearance' scripts/test-client.mjs
node --test scripts/test-theme.mjs
npm test
```

- [x] **Lint：** `package.json` 无独立 lint 脚本，记为不适用；运行 `git diff --check`、`node --check src/composer-context.js`、`node --check scripts/test-client.mjs` 与 `node --check lib/client.js`（不是 lint 的等效替代）。
- [x] **Typecheck：** 无独立 typecheck 脚本，记为不适用；不新增配置，复用构建的 `new Script` 校验和真实运行态测试，不冒称完成类型检查。

## Plan Adjustment

当前无调整。若计划与实测不符、影响面扩大、发现必须修改新的文件，先记录 **原计划 / 新发现（带复现或证据） / 为什么需要调整 / 新增修改范围**，暂停并请求新的批准；不先改后补。

## Execution Log

- 隔离工作树：`worktrees/composer-context-visual-parity`，分支 `codex/composer-context-visual-parity`，基线 `main@94da331`。
- 环境：Windows、Node `24.19.0`、安装态 DSH `0.2.2-rc.5` 的 ASAR 工厂、Playwright/Chrome。改动前全量 **492 通过，0 失败、0 跳过**。

### Step 1 Completed

- **Modified:** `src/style.css`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes:** 当主会话活动输入卡同父的原 dock 满足折叠谓词，在真实输入卡包装内加 `--cx-space-4` 外部底距；新增真实 `ConversationRoot → ConversationContent → InputBar` 夹具回归。
- **Reason:** 原 dock 高度消失后，真正的座位测高须包含留白；不能恢复空统计栏或挤压其他 dock。
- **Verification:** 真实主会话红测：`clearance=0`、`wrapperPadding=0px`、dock 为 `none`。绿测：实体底距 `16px`、卡面高度不变，座位变量与 `offsetHeight` 相等。检查遗留空标记、直接子项与槽内子项、额外 dock 注册撤回、多行草稿及滚动、嵌入对照、卸载复原；既有审批夹具通过。测试夹具先声明父槽再注册子槽，多行输入使用原生草稿 API；不修改宿主。

### Step 2 Completed

- **Modified:** `src/style.css`、`src/composer-context.js`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes:** 轨道透明度 `.16`、进度弧圆头、SVG 局部色阶；仅标准双入口启用 `4px` 按钮盒间距，SVG 向模型侧内移 `2px`，模型起侧 padding `4px`。
- **Reason:** 校准 Codex 外观而不改命中区、定位锚、焦点、数据或接管策略。
- **Verification:** 红测失败于旧 `12px` 按钮间距；绿测确认 `28×28px` 命中区、`12×12px` SVG、`2px` 描边、`4px / 14px` 间距和测量态同几何，原生/第三方回退、明暗和开窗/焦点、长名窄窗与 0/100/未知均通过。圆环相关 **15 通过，0 失败、0 跳过**。

### Step 3 Completed

- **Modified:** `docs/plans/2026-12-09-codex-composer-context-visual-parity-implementation-plan.md`；`lib/client.js` 由构建复验，无额外产物差异。
- **Changes:** 重建并回归源码样式和生成包；按实际差异补齐执行记录。
- **Reason:** 确认发布路径包含相同实现且未修改清单之外的代码。
- **Verification:** 两次 `npm run build` 的客户端 blob 都为 `17935bb52b1866113890dc876d7a73f2489914de`；定向回归 **28**、`FOLD_BUNDLE=1` 主会话 **1**、主题套件 **19**、`npm test` **494** 项通过，均为 **0 失败、0 跳过**。定向覆盖模型与推理档、圆环预览和键盘/触屏、Todo/Goal/Queue、审批、顶部摘要避让。语法检查与 `git diff --check` 通过。Lint 和 Typecheck 未配置。
- **视觉证据：** 安装态 ASAR 浏览器夹具以 1920×1032、DPR 1、约 60% 占用截图。明暗底距均为 `16 CSS px`，首字与最后一个圆环像素之间留 `14px`（原版浅色参考 `15px`），浅色弧线 `#777777`、轨道 `#ebebeb` 与原版同色。深色仅核了 DSH 的颜色和几何。轨迹补测以宿主 overlay 标记触发真实样式，座位变为 absolute，底距仍 `16px`，发布高度与座位均为 `231px`。
- **未独立复验：** 同状态 Codex 深色像素对照，以及完整桌面壳中实际发送/停止、附件、回到底部按钮、消息导航轨、真实轨迹页切换及右栏打开时的圆环联动。相关几何、原生入口与通用回归不替代这些端到端场景。未修改或安装日常 DSH 环境。
