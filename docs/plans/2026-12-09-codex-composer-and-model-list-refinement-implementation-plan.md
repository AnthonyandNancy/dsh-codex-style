# Implementation Plan

**主题：** Codex 输入卡外观与二级模型选择器精修

**状态：** 已按批准的计划在独立工作树完成编码、构建和自动化验证。真实 DSH 桌面端验收待做；未打包或安装。

**执行基线：** 从 `codex/codex-design-five-fixes @ e7066c2` 创建 `codex/composer-and-model-list-refinement`，工作树：`D:/code/ai/dsh-codex-style/worktrees/composer-and-model-list-refinement`。当时复核了 `9dc4945` 之后的改动，未发现待改区域冲突。

**调查基线：** `codex/codex-design-five-fixes @ 9dc4945`，插件 `0.5.5`，检查过的宿主为 DSH `0.2.2-rc.5`。原模型选择器提交 `364cb5e` 已在该分支历史中，不重复合并。

## 1. Goal

- **目标：** 以图一、图二的 Codex 桌面端为准，校准图三、图四所示的 DSH 输入卡底色、圆角、边缘和阴影；把二级模型列表做成紧凑的名称和勾选行，将「修改模型」改为「选择模型」，不再渲染每个模型的说明。
- **不包含：** 不改宿主输入、草稿、附件、发送、模型目录、选择协议和原生 `/model`；不改滑条档位、提交、重置、Max 动效或触发器的 `14px/22px` 基线；不改 Todo/Goal/Queue、项目条、权限及其他菜单的布局或默认表面。不引入新依赖、图标库、Codex 全局 CSS 或跨组件重构，不发布或安装。
- **成功标准：** 同主题、同推理档位、同缩放和 DPR 下，按原始组件参考验收输入卡、推理面板和二级列表的颜色、边缘、阴影、尺寸与交互状态。二级面板常规宽 `254px`、非夹紧锚点间距 `5px`、行横向内缩 `4px`、选项单行 `28px`；选中勾不依赖 hover。单渠道短目录呈现紧凑布局；多渠道和长目录可继续分组、搜索、滚动。开列表不抢焦点给搜索框；键盘、错误和 pending 仍可按原方式处理。对 DSH 特有内容单独验收，不以不同模型、字体栅格或背景的整图差异代替组件比对。

## 2. Current Understanding

- **调用与数据：** DSH 的 `InputBar` 渲染 `conversation.composer.bar` 下的 `[data-composer-card]`，通过 `conversation.input.model` 传入 `locked`。`src/client.js` 的 `apply` 注入 `modelDirectories` 并按 `sessionId` 把 `directoryFor(sessionId)` 交给 `makeModelPicker`。`useSource(directory.store)` 读模型组、当前选择、加载状态、失败和 `pending`；目录由 `remote.session.modelCatalog()` 提供，当前选择来自会话投影。`directory.select()` 转交 `sessions.selectModel()`；宿主 `/model` 共用此目录。
- **视图与状态：** `makeModelPicker` 管理 `pane` / `shown` / `closing` / `query` / `error`，根据当前模型先展示推理面板或直达 `root` 列表。`ReasoningSlider` 持有临时预览；标题只切换视图，滑条/重置才提交档位。模型行的 `detail: m.description` 通过 `Option` 渲染为 `<small>`；渠道标题和搜索目前无条件展示。`Popover` 挂到 `document.body`，测量并定位后按 DOM 顺序找初始目标，列表里搜索在前，因此会拿到焦点；该通用默认顺序也供其他菜单使用。
- **输入卡表面：** `src/style.css` 在 `conversation.composer.bar` 上映射宿主输入表面变量，普通卡继承 `--cx-composer-*` 的底色、圆角和外投影；hero 另写 `22px` 圆角及明暗阴影。普通编辑器和占位已从左侧留 `12px`，宿主卡的默认文本行高是 `24px`；hero 可编辑占位的伪元素已是 `14px/20px`。宿主管理编辑内容、IME、草稿和附件，不需要替换 `contenteditable`。
- **关联影响：** `apply` 的 `ResizeObserver` 将卡片实际宽度写入 `--dsc-composer-visual-width`，正文及「回到底部」据此对齐；Todo/Goal/Queue 与 hero 项目条共享 `--dsh-composer-card-max-width`。摘要、Skills、附件与权限动作继续消费宿主输入能力。仅检查这些关联，不修改其实现。共享 `Option` 的描述及 `Popover` 的默认定位、键盘和焦点行为保留。
- **参考与优先级：** 图一/图二的同状态截图优先，再用 [原始结构](https://codex-design.beacon.host/app-markup.json)、[组件编译 CSS](https://codex-design.beacon.host/app/app-primary.css) 与 [基础编译 CSS](https://codex-design.beacon.host/app/app-initial.css) 对照 `_ModelPickerDropdownContent_90m7w_63`、`_ModelList_rfbx1_10`、`_ComposerLayoutRoot_kbwao_2`。用 [design.md](https://codex-design.beacon.host/design.md)、[tokens](https://codex-design.beacon.host/tokens.json)、[预览样式](https://codex-design.beacon.host/codex-design.css)、[原版样式渲染](https://codex-design.beacon.host/real/) 和[审计裁图](https://codex-design.beacon.host/audit/#chat-composer)交叉核验。编译 CSS 显示 `4px × 63.5 = 254px`、`316px` 列表上限、输入卡浅色 `80px` 光晕在 `<40rem` 缩为 `40px`；`44px` 指特定输入区最小高，不是整个双行输入卡。原版个别模式有副说明，但本需求明确去掉模型行说明。现有 `Icon` 的 `chevron`、`check` 和现有重置图标足够，[原始 SVG 索引](https://codex-design.beacon.host/icons-real.json)用于核对，不需要访问 Firefox/ChatGPT。

## 3. Implementation Steps

**开工门槛：仅在批准后执行。** 检查 `git status --short --branch`、`git rev-parse --short HEAD` 和计划文件涉及的 diff；不覆盖既有未跟踪计划或并行修改。先确认同一版本的 DSH ASAR、Playwright、Chromium，确保基线 `lib/client.js` 来自基线源代码。若基线/参考不符导致方案需要变化，或构建写了范围外文件，暂停并填 `## Plan Adjustment`，待确认。按 Coding 阶段的执行规则，每步完成后汇报，最终依据工作树实际变更统一更新第 4 节及 `## Execution Log`。

### Step 1 — 建立输入卡与模型列表回归用例

#### Target

- `scripts/test-client.mjs`：现有 `model picker keeps original effort popup and widens heading hit area`、`model picker keeps original missing-model and pending behavior` 浏览器夹具，及同一 ASAR/CSS 加载路径下的输入卡计算样式用例。
- `scripts/test-theme.mjs`：`composer width axis and active row styles ship in the generated bundle` 和 `hero composer context strip and card styles ship in the generated bundle` 中的输入卡断言。

#### Current Behavior

- 模型夹具已覆盖外壳、28px 单行、hover 和滑条，但短目录没有模型描述，因此看不出说明把行撑高，也未保护二级文案、长目录以及打开后的焦点。主题测试有旧 hero 表面选择器的 CSS 文本断言。

#### Change

- [ ] 给主夹具的两个模型加 `description: 'Fixture model description'`；进列表后断言 `list.getByRole('heading', { name: '选择模型', exact: true })` 可见、弹层可访问名称为 `选择模型`、文本不含该说明、`.dsc-option small` 为 0；继续按名称定位 `menuitemradio` 并量选项行高和内缩。不改变现有滑条用例的真实提交断言。
- [ ] 构造两个不同供应商的同名模型和单供应商长目录（12 个模型，已选模型排尾），用 `window.__setSnapshot()` 改未过滤源数据。断言短列表不显示搜索和单渠道标题，长/多渠道保留搜索、渠道可辨认；筛选到一个结果时搜索仍在，清空后恢复。分别在鼠标和键盘打开时核对当前可用项/首个可用项的焦点，搜索可经 Tab 或 Shift+Tab 访问；没有可选行时标题接焦，`pending` 不提交。保持原有 `window.__selectCalls` 的精确载荷断言。
- [ ] 用同一宿主资源浏览器夹具加公开标记的普通和 hero 输入卡，测 `getComputedStyle` 的 `backgroundColor`、`boxShadow`、`borderRadius`、输入/占位尺寸；明暗各测一次，浅色比较 `900px` 与 `600px` 视口的 `80px/40px` 光晕。计算样式用例分别验证 20px 基础圆角或支持 `corner-shape` 时 25px；核对宽度变量、输入口和 footer 未被改到。该夹具证明生成 CSS 的行为，真实 DSH 的编辑器/附件链路另做手验。
- [ ] 主题测试仅替换直接约束旧 hero 表面选择器的两处断言，改为校验新普通/hero 共用卡片规则及明暗作用域；保留现有 hero 布局、提示文字、宽度轴和无关浮层断言。

#### Reason

先让旧实现稳定地暴露差异；沿用宿主资源与真实生成包，不以 CSS 字符串或模型目录替身单独代替交互验证。

#### Risk

旧断言可能误把新版布局当回归；只迁移与本需求直接冲突的断言，不削弱共享菜单、宽度轴或档位测试。浏览器/ASAR 缺失导致跳过，不是有效红灯。

#### Verification

用第 5 节环境与定向命令运行基线。预期新用例明确败在旧文案、模型说明、默认搜索焦点、短列表或输入卡表面；记录具体首次失败位置，不接受环境错误或不可解释的超时。

### Step 2 — 对齐普通会话与新建聊天输入卡表面

#### Target

- `src/style.css`：`conversation.composer.bar` 下的 `[data-composer-card]`、`[data-composer-input]`、`[data-composer-placeholder]`，及 hero 的重复表面规则。
- `lib/client.js`：由 `npm run build` 更新，用于浏览器和主题测试。

#### Current Behavior

普通卡的外投影来自 `--cx-composer-shadow`，hero 自带另一套阴影；实际卡片及宿主编辑器几何由两层规则叠加。

#### Change

- [ ] 在 `body[data-dsh-codex-style] [data-slot="conversation.composer.bar"] [data-composer-card]` 集中绘制卡面。保留既有插槽令牌映射，不改变通用 `--dsw-*` / `--cx-*` 的值和作用域。普通和 hero 默认双行卡都取 `--cx-radius-3xl`（20px）；支持 `corner-shape` 时按原编译圆角规则用 `calc(var(--cx-radius-3xl) * 1.25)` 与 `superellipse(1.5)`。不改 `min-height`、卡宽、overflow、DOM 或工具行布局。
- [ ] 暗色卡面沿用已确认的 hero `#2a2a2a` 和 `inset 0 0 1px #fff3`，无外投影；浅色用 `var(--cx-composer-fill)`（白）及一层边缘、两层柔影，卡片局部逻辑为 `box-shadow: 0 0 0 1px #0000000a, 0 2px 8px #0000000a, 0 4px var(--dsc-composer-halo, 80px) 8px #00000006`。在 `@media (width < 40rem)` 的同一卡片作用域将 `--dsc-composer-halo` 设为 `40px`；不额外叠一个实体边框或强制裁切阴影。删除 hero 重复的圆角、底色和阴影声明，保留 `96px` 最小高度、间距、footer 与项目条。
- [ ] 编辑区保持原最小高和自然增长，用 `padding-inline: 12px` 统一左右内距；占位起点与第一字对齐。桌面默认文本与占位行高用 `calc(20px + var(--dsh-content-font-delta, 0px))`，字号继承宿主卡（默认 `14px`），不移除宿主字体大小和粗指针放大。仅给普通可编辑、非阻塞、非工作区触发态的占位文字用参考的半透明效果；hero 已有的占位伪元素保留原有 `.5`，不叠成 `.25`。保留禁用/阻塞/选择工作区的宿主提示。
- [ ] 运行构建刷新 `lib/client.js`，不手改生成文件；若只比较输入卡，可先跑 `composer input card` 浏览器子集与主题测试，列表新断言留待 Step 3 转绿。

#### Reason

输入卡差异来自表面和编辑区密度，不是浅色底色本身。统一实际绘制节点即可修正普通/hero 的差异，不把卡片阴影传给 dock、附件或弹层。

#### Risk

调整行高/内距可能移动 caret、遮挡占位或改变自然增高；双重阴影或新边框也可能导致宽度连锁偏移。保留卡尺寸/宽度轴、送出按钮占位和 hero 结构；在长草稿、附件、项目选择、粗指针和窄窗时检查。

#### Verification

`npm run build` 后，定向输入卡及主题用例通过。对照普通/hero、暗色仅内高光、浅色两种光晕，并检查实际卡宽、编辑器文字与占位对齐、项目条/Todo/Goal/Queue 及正文宽度不受影响。

### Step 3 — 精修二级模型列表的文案、行密度和焦点

#### Target

- `src/client.js`：`ReasoningSlider` 的标题按钮提示、`makeModelPicker` 的二级视图与 `Popover` 的定位后初始焦点入口；复用 `Option` 和现有图标。
- `src/style.css`：`.dsc-model-panel` 内标题、模型行、渠道标题和搜索；`lib/client.js` 由构建刷新。

#### Current Behavior

标题和弹层名称用「修改模型」，目录一直渲染搜索和渠道标题，每行把 `m.description` 传给 `Option`。共享 `Popover` 命中排在前面的搜索框，导致鼠标打开也显示搜索焦点。

#### Change

- [ ] 列表标题与 `Popover` 的 `label` 改为 `选择模型`；`ReasoningSlider` 标题按钮的 `title` 同步，不隐藏原有档位/模型名，也不改点击或 pending 处理。直达列表的触发器提示用 `选择模型`，推理面板入口仍用 `选择推理强度`。列表标题渲染为 `h('h2', { className: 'dsc-menu-heading', tabIndex: -1 }, '选择模型')`，作为无可用行时的焦点目标。
- [ ] 从模型行的 `h(Option, ...)` 删除 `detail: m.description`，无需 CSS 隐藏或删除目录字段。继续以供应商 ID 和模型 ID 判断当前项、保留 `aria-checked` 和右侧勾；提交、失败恢复、选择同一模型不重复写入、`reasoningEffort` 的默认/省略语义一律保留。
- [ ] 从**过滤前**的非空渠道计数：`const catalogGroups = state.groups.filter(g => g.models?.length); const showSearch = catalogGroups.length > 1 || catalogGroups.some(g => g.models.length > 11);`。`11` 为标准滚动区 `Math.floor(316 / 28)` 的整行容量。一个渠道且不超过 11 行时不渲染常驻搜索和重复渠道标题；多渠道或超过 11 行时保留分组标题和紧凑搜索（即使筛到一个渠道，也维持身份区分）。模型匹配继续使用 `${g.name} ${m.name}`，在 `showSearch` 为 false 时不应用隐藏 query；目录变短隐藏搜索时清掉该 query，普通过滤不会切掉搜索控件。极短视口通过现有滚动与定位可达全部行，不按视口高度来回销毁搜索。
- [ ] 为 `Popover` 增加仅此实例使用的可选 `initialFocus` 回调。现有定位后自动聚焦分支中，只有传入回调时才用其结果；未传入时完整保留 `keyboardMode` 和默认查找顺序。`makeModelPicker` 中在 `ModelPicker` 之外定义稳定的列表回调，只在 `shown === 'root'` 时传入。先查 `.dsc-model-list [role="menuitemradio"][aria-checked="true"]:not([aria-disabled="true"])`，再查首个未禁用的模型行，最后回退到标题；从不自动聚焦搜索。若目标行不在可见区域，只调整 `.dsc-model-list` 的 `scrollTop` 到将行带入最近边缘，沿用 `focus({ preventScroll: true })`，避免滚动宿主页面。不改方向键入口、`localKeys`、`keyboardMode` 或 Escape/外点关闭。
- [ ] 样式只在 `.dsc-model-panel` 中生效：标题降为 `12px/16px` 的 `--cx-text-3`，`4px 8px` 内距，清除标题默认 margin；紧凑搜索保留手动焦点轮廓并弱化分隔。选项继续 `28px`、`4px` 外部内缩，选项名 `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`，勾选图标不收缩；不裁切渠道失败或全局 `ErrorLine`。保留模型浮层表面、`254px`、`5px`、`316px`、hover tint 和原有 reduced-motion，搜索、结果及错误各按原层级摆放。
- [ ] 运行 `npm run build`，再跑模型选择器和输入卡、主题用例；确保查询样本由原目录状态驱动，无新增数据源或依赖。若发现对共享 `Option`、宿主目录、样式全局令牌有新增改动需求，先停在审批点。

#### Reason

模型列表的高度主要被说明、分组和搜索撑大，不应继续缩外壳。将信息减到可一眼扫描的模型名称与当前勾选，同时保留大目录的辨认和检索能力。

#### Risk

错误地按过滤后列表显示搜索会使搜索框消失；复用通用 autofocus 的顺序会波及其他菜单。明确无可用项回退、过滤前目录阈值和模型实例专属焦点；收短长名称仅限渲染，不能改变可访问名称或模型 ID。

#### Verification

Step 1 的文案、无描述、单行几何、搜索与焦点断言全部转绿；选中与 hover 独立，移动鼠标后不出现搜索蓝框；键盘使用 Enter/Space、方向键、Home/End、Tab/Shift+Tab、Escape 仍可达。模型、Reset、拖动取消、不支持推理、锁定、pending 和同模型无重复提交的载荷与基线一致。

### Step 4 — 复验产物和影响范围

#### Target

- `lib/client.js`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`，以及第 5 节列出的全量验证；此步不新增源码范围。

#### Current Behavior

测试和打包读取 `lib/client.js`，只检查源码或 0.5.5 版本号不能证明构建包包含新版。此前旧分支打包曾带入旧样式。

#### Change

- [ ] 在实施分支运行构建、语法检查、定向与全量测试，核对产物差异只有本轮输入卡、列表及测试关联的预期内容；记录版本、测试计数和跳过项。
- [ ] 按第 5 节采同条件截图与桌面交互证据；如获准进一步打包，在运行目录核对 Git 提交，再检查解包的 `lib/client.js` 同时包含新标题、输入卡规则和列表行为，并比对包内与本次构建的文件哈希。此计划不执行发布或安装。
- [ ] 按用户要求填写执行日志、最终文件清单、各步验证结果、仍待验证的事项；不把宿主资源夹具结论写成真机验收。

#### Reason

把源码、产物和宿主行为分开验收，避免重现合入了代码但包仍含旧实现的问题。

#### Risk

全量测试曾有无关的正文动画取样波动；若复现，报告原失败并用隔离/串行复测定位，不删断言或未经批准修无关模块。若构建生成计划外的追踪文件，暂停并记录，不能直接提交或恢复他人改动。

#### Verification

运行第 5 节全部适用检查；核对 `git diff --stat`、`git diff --check`、`git status --short --branch` 与第 4 节一致。未进行的真机/打包项明确标注原因。

## 4. Changed Files Tracking

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-09-codex-composer-and-model-list-refinement-implementation-plan.md` | Add | 新增执行计划，并在编码和验证后记录实际差异、执行结果及未覆盖项。 |
| `scripts/test-client.mjs` | Modify | 增加真实宿主样式下的输入卡浏览器测试，以及列表文案、紧凑行、键盘焦点、目录边界和提交载荷回归。 |
| `scripts/test-theme.mjs` | Modify | 校验普通与新建聊天共用的卡面规则及浅色光晕，保留宽度轴和 hero 布局断言。 |
| `src/style.css` | Modify | 对齐普通与新建聊天卡面、编辑区和占位样式；收紧模型列表标题、组头和搜索，模型名过长时单行省略。 |
| `src/client.js` | Modify | 统一「选择模型」文案，取消行说明，按未过滤目录显示搜索和分组，并为模型列表配置初始焦点和内部滚动。 |
| `lib/client.js` | Modify | 由 `npm run build` 重新生成，包含输入卡样式和模型选择器更新。 |

本表按执行后的 `git diff --name-status` 和新增文件状态填写；未改动文件不列入。

## 5. Verification Checklist

- [x] **主流程（浏览器夹具）：** 有推理档位的模型 → 打开推理面板 → 点标题/Enter/Space 进入「选择模型」→ 点击或回车选择 → 验证 `provider`、`model`、`reasoningEffort` 原样提交；已选项只导航/退出，不重复提交。无推理档位或当前模型缺失时直达列表。正常行只显示模型名，不出现说明或空行。
- [x] **键盘与可访问性（浏览器夹具；减弱动效守住原有滑条和选项规则）：** 鼠标进入无搜索焦点，键盘保留可见焦点；选择当前/首个可用项，空或 pending 列表聚焦标题；Tab/Shift+Tab 可进入正常搜索，方向键/Home/End 和 Escape 回到触发器可用。hover 不改勾选；锁定/子代理无越权显示或提交；滑条拖动、取消、重置、减少动效全部延续。
- [ ] **关联流程：** 新建聊天和已有会话中输入、换行、输入法组成、草稿保留、附件、发送/停止，以及 Todo/Goal/Queue、项目条、正文/回到底部对齐；抽检共享权限/项目/视图菜单。真实 DSH 中验证 composer 与原生 `/model` 双向同步，并区分新建与既有会话。无真机条件不伪称通过，也不替换日常 profile。
- [x] **边界（浏览器夹具）：** 单渠道 11/12 条阈值、多渠道同名、多渠道过滤只命中一组、搜索无匹配/清空、加载/空目录/部分渠道故障、提交失败和重试、pending、长模型名及窄/短视口下内部滚动。保证页面不会随初始焦点滚动、搜索不会随结果个数消失、长错误消息没有被选项省略规则裁掉。
- [ ] **视觉：** 浅色与深色分别记录普通与 hero 卡、推理面板、二级列表的静止、hover、键盘及选中状态。与图一/二及原始 CSS 对照，记录窗口、系统缩放、DPR、版本与相同档位；不以图三的 Max 紫色对比图一的普通档蓝色。至少测 `900×760`、`600px` 宽和窄窗口列表；组头/搜索/错误单独验收，不与无这些内容的 Codex 图强行比较整图。
- [x] **Build / Test：** 构建后无语法错误、无非预期生成文件；模型选择器、输入卡、主题及全量测试通过。浏览器用例必须实际运行；保留命令、日志及通过/失败/跳过数。若默认并行测试失败，先留失败证据并诊断，也可对同一列表串行重跑；如实报告两次结果。
- [x] **Lint / Typecheck（不适用；替代检查通过）：** 当前 `package.json` 没有独立 lint/typecheck 脚本，标记不适用；运行下列 `node --check` 和 `git diff --check`，不新装工具。

```bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSC_PLAYWRIGHT_PATH="$(node -p 'require("node:path").dirname(require.resolve(require("node:os").homedir()+"/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))')"
export DSC_BROWSER_CHANNEL=chromium
npm run build
node --check src/client.js
node --check scripts/test-client.mjs
node --check scripts/test-theme.mjs
node --check lib/client.js
node --test --test-name-pattern='model picker|composer input card' scripts/test-client.mjs
node --test scripts/test-theme.mjs
npm test
git diff --check
git status --short --branch
```

## Plan Adjustment

当前无调整。执行中遇到范围扩大、原计划不准确或需新增文件时，记录 **原计划 / 新发现 / 为什么需要调整 / 新增修改范围**，暂停 Coding，待确认后才继续。

## Execution Log

### Step 1 Completed

- **Modified:** `scripts/test-client.mjs`、`scripts/test-theme.mjs`。
- **Changes:** 补模型说明、紧凑列表、长目录、同名供应商、初始焦点及 pending/空状态回归；用宿主 ASAR 的 InputBar 样式验证普通与 hero 的计算样式。
- **Reason:** 先证明测试能发现旧列表和输入卡的差异，同时保留原有档位及载荷断言。
- **Verification:** 基线构建未改动跟踪产物，`npm test` 361/361、0 跳过。加入测试后旧产物在行高、文案、焦点、普通卡底色及圆角上按预期失败；定向浏览器和主题测试均未跳过。

### Step 2 Completed

- **Modified:** `src/style.css`、`lib/client.js`（构建生成）。
- **Changes:** 普通和 hero 卡共用局部卡面；暗色只保留内高光，浅色光晕随窗口变窄；桌面正文及占位使用 20px 基准行高，保留字号缩放、工作区提示、输入自然增高、宽度轴和工具行。
- **Reason:** 统一外观，不改宿主编辑器、动作或邻接 dock。
- **Verification:** 构建通过；输入卡浏览器 3/3、主题 17/17，0 跳过。

### Step 3 Completed

- **Modified:** `src/client.js`、`src/style.css`、`lib/client.js`（构建生成）。
- **Changes:** 统一「选择模型」，模型行仅显示名称和选中勾，长名称单行省略；短单渠道不常驻搜索，长目录和多渠道保留搜索及分组。模型列表打开时使用独立的初始焦点，必要时只滚动内部结果。
- **Reason:** 对齐参考布局，同时保留查找、分渠道选中、无可用项回退与共享菜单默认行为。
- **Verification:** 模型选择器与输入卡定向 14/14、主题 17/17，0 跳过；请求载荷、同模型不重复提交、Escape、滑条及 hover 的既有行为通过回归。

### Step 4 Completed

- **Modified:** 无新增源码改动；在本计划记录复验结果。
- **Changes:** 重新构建复核生成产物和实际文件范围；补查浅深色卡面、两级弹层、短窗滚动及错误和权限边界。
- **Reason:** 确认测试所用生成文件与源码一致，并区分浏览器夹具与真实桌面端验收。
- **Verification:** `npm run build`、四项 `node --check`、`git diff --check` 均通过；`npm test` 全量 368/368，0 失败、0 跳过。生成 `lib/client.js` 为 761294 bytes，SHA-256：`231f2b3b424c90f204375ef9757867a66bea07f5a22440510023421b0ba2153e`。仓库没有独立 lint 或 typecheck 脚本。
- **浏览器补验:** Chromium 151.0.7922.34、DPR 1；截取浅深色的模型选择器和普通／hero 卡（900×760 与 600×760）。紧凑模型列表测得 254px 宽、28px 行高、4px 横向内缩；浅／深 hover 为 6% 黑／8% 白。额外验证锁定、子代理、首项回退、长渠道错误换行、选择失败后重试及现有滑条的减弱动效规则。证据保存在 `C:/Users/guojl/AppData/Local/Temp/dsc-composer-visual.lxs7wg/`，未加入仓库。
- **未验收:** 真实 DSH 的输入法、草稿、附件、发送／停止、完整 dock 联动、原生 `/model` 双向同步，以及与 Codex 桌面相同系统缩放及背景下的像素级对照。未打包、安装、提交、合并或推送。
