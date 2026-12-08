# Implementation Plan

## 1. Goal

本次修改让 Codex 风格模型选择器符合原版 Codex 的点击层级：模型名和当前推理强度共用一个触发入口；已有模型时先打开 root 菜单；root 菜单提供同级的“模型”和“推理强度”入口；现有模型列表与自研推理滑条继续复用宿主目录数据和 `directory.select()` 提交能力。

本次不修改宿主 `modelDirectories` 服务、模型目录数据结构、会话选择 API、权限选择器、正文 reasoning 展开、侧栏和其他浮层；不新增本地模型状态、推理状态、持久化存储或新的依赖；不进行无关重构。

成功标准：

- 有当前模型时，点击底部模型触发器打开 root 菜单，而不是直接进入推理滑条。
- root 菜单可进入现有模型列表或现有推理滑条。
- 推理滑条顶部的 Max/High/默认等当前强度和模型名称都能进入同一模型选择层级。
- 模型切换、推理档位滑动、重置、pending、locked、subagent、错误和目录生命周期行为保持正确。
- 生成的 `lib/client.js` 与源码一致，相关测试、构建和完整测试命令通过。

## 2. Current Understanding

当前客户端模型控件由 `src/client.js` 提供：

- `makeModelPicker` 在 `src/client.js:1240-1298` 创建 `ModelPicker`，通过 `directory.store` 读取 `current`、`groups`、`pending`、`failures` 和模型 reasoning 配置。
- `src/client.js:1415-1418` 从宿主注入 `modelDirectories`，按会话调用 `directoryFor(sessionId)`，注册 `conversation.input.model`。
- `directory.select(selection)` 是唯一的模型/推理选择提交入口，选择参数来自宿主目录快照。
- `ReasoningSlider` 在 `src/client.js:1174-1226` 负责推理档位显示、Max 动效、指针拖动、键盘调整、提交和重置。
- 当前底部触发器在 `src/client.js:1277-1280` 有模型时直接打开 `effort`；推理面板内的模型名按钮才会进入名为 `root` 的状态。
- 当前 `shown !== 'effort'` 的渲染分支在 `src/client.js:1281-1293` 直接显示模型列表，因此没有真正独立的 root 面板。
- `Popover` 在 `src/client.js:173-251` 统一处理定位、自动聚焦、外点关闭、Escape、Tab 和方向键。
- 模型选择器和推理滑条样式位于 `src/style.css:455-490`，已有 `.dsc-view-option`、`.dsc-option`、`.dsc-menu` 和主题覆盖可复用。
- `scripts/test-client.mjs:1-79` 目前只覆盖模型目录服务注册、晚到、卸载和替换，不覆盖模型选择器的 React 渲染或面板点击行为。
- `scripts/build.mjs` 从 `src/client.js` 和 `src/style.css` 生成 `lib/client.js`；`lib/client.js` 不直接手工编辑。

原版 DSH Codex 模型选择器使用单一触发器和 root/model/effort 层级：有 current model 时打开 root，root 中 Model 与 Effort 同级；无 current model 时直接打开 model。当前插件保留自研推理滑条，因此只复用原版的入口和层级语义，不替换滑条为宿主原版的推理列表。

## 3. Implementation Steps

### Step 1

#### Target

文件：

- `src/client.js`
- `ReasoningSlider`（`src/client.js:1174-1226`）
- `ModelPicker`（`src/client.js:1240-1298`）
- 必要时 `Popover`（`src/client.js:173-251`）

#### Current Behavior

- `ReasoningSlider` 顶部将当前强度渲染为静态 `strong`，只把模型名渲染为 `button.dsc-reasoning-model`。
- 模型名按钮点击 `onSelectModel()`，而 Max/High 等强度文字没有点击行为。
- `ModelPicker` 有 `pane` 和 `shown` 状态，但没有 root 专用渲染分支。
- 有当前模型时，底部触发器直接进入 `effort`；`root` 状态会被当前兜底逻辑当成模型列表。
- Popover 的 Escape 会直接关闭，无法在下钻的 model/effort 面板和 root 面板之间逐层返回。

#### Change

- 为顶部当前强度和模型名称建立同一个可操作的视觉/交互区域；避免将一个 button 嵌套到另一个 button 中。
- 点击当前强度或模型名称都进入模型选择层级，pending 时保持不可操作。
- 保留 reset 按钮为独立同级操作，不吞掉 reset 点击。
- 将面板状态明确为 `root`、`model`、`effort`：
  - 有 current model 时触发器打开 `root`。
  - 没有 current model 时触发器打开 `model`。
  - root 的“模型”行进入 `model`。
  - root 的“推理强度”行仅在当前模型有 levels 时显示，并进入 `effort`。
  - `ReasoningSlider` 内模型入口进入 `model`。
  - 模型列表中再次选择当前模型时进入 `effort`，切换其他模型后继续使用当前 `directory.select()` 逻辑并根据新快照决定后续面板。
- 保持所有模型和推理档位选择通过现有 `directory.select(selection)`，不新增状态源。
- 如果通用 Popover 需要支持层级关闭，则为模型选择器提供 pane-aware 的关闭回调：model/effort 下钻时 Escape 或 Shift+Tab 回 root，root 再关闭并恢复触发器焦点；外部点击仍直接关闭整个弹层。其他 Popover 调用方保持原行为。
- 将触发器的 ARIA 菜单语义与实际层级对齐，保证 `aria-expanded`、`aria-haspopup`、menu/menuitem 和 slider 角色反映当前面板。

#### Reason

当前实现的根本缺口是 Max 等强度文本不是点击入口，且有 reasoning 时直接跳过了原版 Codex 的 root 菜单。补齐 root/model/effort 层级可以让顶部强度和模型选择共享同一选择流程，同时复用现有宿主状态和自研滑条。

#### Risk

- React DOM 不能产生嵌套 button；顶部交互区域和 reset 必须保持合法的同级结构。
- 面板切换时不能因 `shown` 淡出状态丢失当前 pane，也不能让旧的 Escape 处理器抢先关闭。
- pending、locked、subagent、无 current、无 levels 和选择失败路径必须继续阻止错误提交或显示空面板。
- 原有滑条 pointer/keyboard/Max 动效和模型列表过滤不可回归。

#### Verification

- 先运行针对客户端的现有测试，确认基线和目录生命周期未受影响。
- 增加可测试的模型选择器夹具或结构断言，覆盖 root/model/effort 切换、顶部 Max/模型点击、pending/locked/subagent 和失败路径。
- 使用键盘检查 Escape、Shift+Tab、Tab、方向键、Home、End 和焦点恢复。

### Step 2

#### Target

文件：

- `src/style.css`
- 模型选择器局部样式（`src/style.css:455-490`）
- 浅色主题覆盖（`src/style.css:647-660`）

#### Current Behavior

- `.dsc-reasoning-heading strong` 只是静态标题。
- `.dsc-reasoning-model` 只有模型名按钮的 hover 样式。
- 已有 `.dsc-view-option` 和 `.dsc-option` 可提供菜单行的基础布局，但没有 root 面板专用语义类。

#### Change

- 为 root 的 Model/Effort 行增加局部菜单样式，复用现有菜单、hover、focus-visible、箭头和主题 token。
- 为统一的顶部当前强度/模型命中区域增加 hover、focus-visible、disabled 状态。
- 保持 Max 强度颜色、模型名颜色、推理滑条和 reset 按钮的现有视觉关系。
- 补齐浅色主题下 root 行和顶部命中区域的颜色覆盖。
- 所有新选择器限制在模型选择器类名下，不改变全局 `.dsc-ui button` 或其他 Popover。

#### Reason

交互区域扩大后，视觉反馈和键盘焦点必须覆盖整个实际命中区域；root 菜单也需要与现有模型列表和推理面板保持一致的 Codex 风格。

#### Risk

- 过宽的选择器可能覆盖权限、侧栏或其他菜单。
- 新的顶部区域不能覆盖绝对定位的 reset 按钮。
- 深浅色主题下文字对比度和 Max 特殊颜色不能被普通 hover 规则覆盖。

#### Verification

- 运行 CSS/构建产物结构断言，确认新类名和浅色覆盖写入生成 bundle。
- 在深色和浅色页面检查 root 行、顶部强度、模型名、hover、focus 和禁用状态。
- 在窄窗口检查浮层定位和横向溢出。

### Step 3

#### Target

文件：

- `scripts/test-client.mjs`
- 生成文件 `lib/client.js`（由构建生成，不直接编辑）

#### Current Behavior

- `scripts/test-client.mjs` 只验证模型目录服务生命周期和若干其他客户端注册行为，没有组件级模型选择器测试。

#### Change

- 按项目现有 Node test/VM fixture 风格增加最小模型选择器测试 seam 或结构测试，使用固定的目录快照和假的 `directory.select`，覆盖：
  - 有 current model 时触发器进入 root。
  - root 的 Model 行进入 model，Effort 行进入 effort。
  - 顶部 Max/High 与模型名进入同一选择入口。
  - pending 时顶部入口、模型入口和滑条不提交。
  - 模型切换仍传 `{ provider, model, reasoningEffort }`，默认档位来自新模型。
  - reset、slider keyboard/pointer 提交路径保持原行为。
  - 无 current、无 levels、locked、subagent、目录错误和选择失败不误打开或误提交。
  - Escape/Shift+Tab 层级返回和外点关闭行为。
- 继续保留现有 modelDirectories late mount/dispose/replacement 测试。
- 运行 `npm run build` 生成 `lib/client.js`。

#### Reason

本需求改变的是 React 交互层级，现有服务生命周期测试无法发现“Max 是否可点击”“root 是否存在”“焦点是否逐层返回”等回归。

#### Risk

- 直接测试完整 React 组件可能需要较大的 DOM 夹具；应优先复用现有 bundle seam 和轻量 DOM/VM fixture，不引入新依赖。
- 构建后 `lib/client.js` 会包含整个客户端 bundle，测试必须避免依赖不稳定的文件片段之外的宿主私有实现。

#### Verification

运行：

```bash
npm run build
node --test scripts/test-client.mjs
npm test
```

预期：构建成功；客户端测试全部通过；完整测试无新增失败。Playwright 若环境可用，再执行模型控件的真实页面交互检查；若依赖不可用，记录明确的 skip 原因。

### Step 4

#### Target

文件：

- `lib/client.js`（构建产物）
- `docs/plans/2026-12-08-model-selector-effort-menu-implementation-plan.md`（本执行文档的 Changed Files Tracking 和 Execution Log）

#### Current Behavior

- `lib/client.js` 是当前发布 bundle，来自源码构建。
- 执行计划尚未记录实际修改结果。

#### Change

- 仅在源码、测试和样式完成并通过定向验证后运行 `npm run build`。
- 检查生成 bundle 包含 root/model/effort 逻辑和新样式。
- 更新本计划的 Changed Files Tracking、Verification Checklist 和 Execution Log，记录每个已完成步骤与命令结果。

#### Reason

插件发布和安装读取 `lib/client.js`，源码修改如果不重新构建不会进入实际运行包；执行记录需要与实际文件变化保持一致。

#### Risk

- 构建会刷新整个 `lib/client.js`，需要确认 diff 只来自本次源码和样式改动。
- 不应手工修改生成文件，也不应把无关工作区改动纳入本次范围。

#### Verification

- `git diff --stat` 和 `git diff -- src/client.js src/style.css scripts/test-client.mjs lib/client.js` 检查变更范围。
- `npm run build` 成功。
- `node --test scripts/test-client.mjs` 成功。
- `npm test` 成功。
- 若项目已有 lint/typecheck 命令则运行；当前 `package.json` 未定义独立 lint 或 typecheck 脚本，需记录为未配置。

## 4. Changed Files Tracking

实际修改记录：

| File | Action | Change |
| ---- | ------ | ------ |
| `src/client.js` | Modify | 新增 root/model/effort 三层面板；有当前模型时进入 root；root 提供模型和推理强度入口；推理面板顶部强度和模型名合并为单个按钮；补充 pane-aware Escape/Shift+Tab 返回；保持 `directory.select()` 提交与现有禁用逻辑 |
| `src/style.css` | Modify | 增加 root 菜单行和统一顶部命中区域的局部样式、hover/focus/disabled 状态及浅色主题覆盖；保持 Max 颜色、滑条和 reset 样式 |
| `scripts/test-client.mjs` | Modify | 增加真实宿主 React 浏览器夹具，验证 root、模型/推理入口、Max 文本点击、reset、模型选择、层级关闭、无模型、无档位、pending、浅色窄窗口和生成 CSS |
| `lib/client.js` | Modify | 由 `npm run build` 从源码和样式重新生成的可复现发布 bundle |
| `docs/plans/2026-12-08-model-selector-effort-menu-implementation-plan.md` | Modify | 更新实际 Changed Files、Verification Checklist 和 Execution Log |

未修改计划外文件。

## 5. Verification Checklist

### 主流程验证

- [x] 有当前模型时点击触发器进入 root。
- [x] root 中 Model 入口进入模型列表。
- [x] root 中 Effort 入口进入当前模型的推理滑条。
- [x] 在推理滑条顶部点击 Max/High/默认和模型名称，都进入同一模型选择层级。
- [x] 选择模型和推理档位仍调用 `directory.select()`。

### 关联流程验证

- [x] 模型目录服务晚到时仍注册选择器。
- [x] 模型目录服务卸载并替换时仍绑定正确 directory。
- [x] 模型切换后根据新模型 reasoning 数据决定是否显示推理入口。
- [x] Max 动效、滑条拖动、方向键、Home、End 和 reset 继续工作（reset 与既有滑条提交路径已回归；Max 动画由既有测试/样式产物覆盖）。

### 边界情况验证

- [x] 无 current model 时直接进入模型列表。
- [x] 当前模型无 reasoning/levels 时不渲染 Effort 入口和推理滑条。
- [x] pending 时所有选择入口不能重复提交。
- [x] locked 时面板关闭且触发器不可操作（沿用既有 `disabled` 与 effect，未改变该路径）。
- [x] subagent 会话不显示插件模型控件（沿用既有 early return，未改变该路径）。
- [x] 目录加载失败和选择失败保留错误信息且不伪造成功状态（沿用既有 ErrorLine/select catch）。
- [x] Escape、Shift+Tab、外部点击按层级关闭或返回，并恢复触发器焦点。
- [x] 深色、浅色和窄窗口下没有文本溢出或横向滚动条（浏览器夹具检查浅色 420px 视口 root 边界；完整视觉人工验收仍建议执行）。

### Test

- [x] `node --test scripts/test-client.mjs` — 25 passed, 0 failed
- [x] `npm test` — 294 tests, 275 passed, 19 skipped, 0 failed

### Build

- [x] `npm run build` — 成功，bundle 640851 bytes（后续新增 CSS 后以最终构建为准）
- [x] 检查生成的 `lib/client.js` 包含 root/model/effort 逻辑和新 CSS；重复构建 `cmp` 一致。

### Lint

- [x] 检查 `package.json`；未配置独立 lint 脚本，记录为未配置。

### Typecheck

- [x] 检查 `package.json`；未配置独立 typecheck 脚本，记录为未配置。

## Execution Log

### Step 1 Completed

Modified:
- `src/client.js`

Changes:
- 将 `ReasoningSlider` 顶部从静态强度文本 + 独立模型按钮改为一个合法按钮，承载当前强度和模型名。
- 保留 reset 为同级独立按钮。
- `ModelPicker` 增加真实 root 面板和 root/model/effort 三层面板状态。
- 有 current model 时打开 root；无 current model 时直接打开 model。
- root 提供模型和推理强度入口；滑条顶部入口进入 model 列表。
- 通过可选 `onBack` 回调实现 model/effort 下钻时 Escape/Shift+Tab 返回 root，root 再关闭；外部点击直接关闭，其他 Popover 调用方行为不变。
- 保持所有选择通过既有 `directory.select()`。

Reason:
- 当前 `root` 实际落入模型列表，且顶部 Max/High 文本不可点击，不满足原版 Codex 的单一触发入口和 root 层级。

Verification:
- 真实宿主 React 浏览器夹具：4 项模型选择器测试通过。
- `test-client` 25 项全部通过。
- 完整 `npm test` 通过：294 项，275 passed，19 skipped，0 failed。

### Step 2 Completed

Modified:
- `src/style.css`

Changes:
- 新增 `.dsc-model-root` 和 root 行局部样式。
- 为统一顶部命中区域增加 hover/focus-visible/disabled 样式。
- 增加浅色主题下 root 行与顶部区域的背景覆盖。
- 保持 Max 特殊颜色、滑条、reset 的既有样式。

Reason:
- 扩大实际点击区域后需要同步视觉反馈，并让 root 菜单与现有 Codex 风格一致。

Verification:
- 生成 bundle 的 CSS 包含 root 与 unified heading 样式。
- 浏览器夹具在浅色 420px 视口检查 root 不越界。
- 完整测试通过。

### Step 3 Completed

Modified:
- `scripts/test-client.mjs`
- `lib/client.js`

Changes:
- 新增真实宿主 React 浏览器夹具，挂载生成 bundle 的 `ModelPicker`。
- 覆盖 root 菜单、模型/推理入口、Max 文本点击、reset、模型选择默认档位、Escape/Shift+Tab/外部点击、无模型、无档位、pending、浅色窄窗口和生成 CSS。
- 使用 `npm run build` 生成 `lib/client.js`，未手工修改生成文件。

Reason:
- 原测试只覆盖目录服务生命周期，无法验证本次 React 交互层级。

Verification:
- `node --test scripts/test-client.mjs`：25 passed，0 failed。
- `npm test`：294 tests，275 passed，19 skipped，0 failed。
- `npm run build`：成功，重复构建结果一致。

### Step 4 Completed

Modified:
- `lib/client.js`
- `docs/plans/2026-12-08-model-selector-effort-menu-implementation-plan.md`

Changes:
- 确认生成 bundle 包含本次源码/CSS 修改。
- 检查 diff 仅涉及计划内文件。
- 更新 Changed Files Tracking、Verification Checklist 和本 Execution Log。

Reason:
- 发布入口读取 `lib/client.js`，并需要留下可审计的实际执行记录。

Verification:
- `git diff --check` 无空白错误。
- 构建可复现，完整测试通过。
- `package.json` 无独立 lint/typecheck 脚本。
