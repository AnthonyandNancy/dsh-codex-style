# Codex 圆环与分层背景信息窗口 Implementation Plan

> 执行使用 `executing-plans` 与 `test-driven-development`，按 Step 顺序在新工作树内执行；每步验证后报告。遇到合同或范围不符，停下等待确认。

**Goal:** 模型选择器左侧只常驻一枚上下文圆环，悬停见 Codex 三行预览，激活见三项摘要，可逐项进入详情。

**Architecture:** 保留既有 Session 槽位、读取口径及圆环几何。先验证同一输入区已渲染的统计控件能否由局部布局安全呈现，成功才用它们承载摘要和原生下钻；不能可靠隔离时保持原生。

**Tech Stack:** React/Cordis Session slots、CSS、Node.js 20+、`node:test`、Playwright、Windows DSH Desktop `0.2.2-rc.5`。

**调查基线：** `codex/codex-design-five-fixes` @ `319ebf3`；创建工作树前重新核对分支。依据 [已确认的设计稿](../specs/2026-12-09-codex-composer-context-window-design.md)。本计划只替代圆环的旧执行路线，不修改旧计划或其它工作树。上一轮已确认 `WC` 是多个条目共用的诊断名，不再尝试以它筛选原生条目。

## Global Constraints

- 只收纳常驻的上下文用量、会话步骤、Token 用量及缓存命中。Todo、Goal、队列、模型选择与推理强度、发送／停止、附件、权限和顶部会话摘要保持不变。
- 不复制或移动宿主控件、DOM 或 React 节点；不重注册原生组件，不调用原生 `inject`，不重算统计、不写设置、不改宿主或挂接私有 loader。
- 宿主裁决不变：未知第三方内容保留，不能分辨第三方同 ID 胜出时不得收起原位内容。共享诊断名、槽位 ID、DOM/CSS 签名、组件形状和注册顺序都不是来源证据。
- 不新增运行时依赖、Remote、配置、公共组件抽象或全局样式。不得改安装包、日常 profile 或使用凭据。桌面测试只用隔离 profile、临时安装副本及 loopback 数据源。
- 验证通过前不放行正式替换。不提交、合并、部署或改其他工作树。产品文件超出 Impact Map 须报告 `Additional Change Required`；其他计划冲突同样先暂停。

## Impact Map

| 范围 | 文件／宿主接口 | 风险与约束 |
| --- | --- | --- |
| 生效边界 | `src/composer-context.js`；`conversation.input.right`、`conversation.composer.dock`、`[data-composer-card]` | 按同一输入区实例定位；仅在来源与可用性已确认时收纳，不跨会话、不影响其它同槽条目。 |
| 用量与设置 | `src/composer-context.js`；`contextPressure`、`contextBreakdown`；已渲染的 Activity/Usage | 上下文估算和累计计量分开。原生控件仍消费其实时投影与精简／详细设置，保持空值、缓存精度与动作。 |
| 交互与视觉 | `src/composer-context.js`、`src/style.css`、`locale/composer-context/{en,zh}.json`；复用 `src/client.js::Popover` | 同锚点分层、关闭与焦点回退、窄窗和动效；优先用现有 `extraRoots`、`pointerRoots`、`deferEscape`。仅允许新增圆环专用的 opt-in 行为，不改其它调用默认值。 |
| 回归与打包 | `scripts/test-client.mjs`、`scripts/test-theme.mjs`、构建生成的 `lib/client.js` | 用已安装 ASAR 验证产品判定；保留齿轮的原有约束。构建脚本已嵌入源和两份 locale，不改构建布局与打包清单。 |
| 记录 | 本计划 | 在工作树执行副本中写最终核验与真实改动；设计稿只是只读参考，不带入其它未提交文档。 |

## Mini Plan

1. 在隔离工作树核实当前基线，证明或否定同实例原生控件的来源与原位布局合同。
2. 仅在合同成立时，用原位控件替换旧草稿的重复统计注册；按实例判断可用性并可逆降级。
3. 实现「预览 → 摘要 → 分项详情」，保留原生动作、读数、设置和逐层返回。
4. 校准 Codex 样式和动画，完成真实桌面与自动回归，最后更新实际改动表。

## Step 1 — 隔离基线与宿主兼容门槛

**文件：** 只读 `src/composer-context.js`、`src/client.js`、`src/style.css`、`scripts/test-client.mjs`、已安装 ASAR。允许计划执行副本、忽略的依赖和系统临时目录内探针；不改产品或测试文件。

- [ ] 从当前分支的确认 HEAD 创建兄弟工作树 `../worktrees/codex-composer-context-window`、分支 `codex/composer-context-window`。先验目标路径及分支不存在、未处于 linked worktree，不重用旧圆环工作树；将本计划复制到新工作树同路径。保留原目录的全部本地文件。
- [ ] 初始化锁定依赖（`npm ci`），用安装版 ASAR 跑基线；不预先重建或覆盖来自分支的 bundle。工作树设置 `DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'` 与 `TZ=Asia/Singapore`，浏览器用例 timezoneId 同样为 `Asia/Singapore`。如自动探测不可用，配置现有 `DSC_PLAYWRIGHT_PATH` 与 `DSH_BROWSER_EXECUTABLE`。记录退出码、通过、失败、跳过。

  ```bash
  node --test --test-name-pattern='composer context|gear third-party group|model picker keeps original|Todo portal preserves' scripts/test-client.mjs
  npm test
  ```

  预期定向用例无失败、无目标浏览器跳过；全量可有可选测试跳过。当前分支的齿轮断言已限定在 footer 代码片段，不能沿用上次的全包失败结论。若出现新失败或关键跳过，报告具体失败后暂停。
- [ ] 在 `0.2.2-rc.5` 的安装版包和隔离 Desktop 核对来源。检查 Chat 的公开导出、SlotRegistry 的 `entriesOfSlot`／`snapshot` 以及可用的客户端模块目录：是否有可把当前 winner 与宿主原生控件关联的独立身份。模块目录或库存若只记录模块是否活跃，而没有连接到槽位条目的身份，则判失败；不通过增加 Remote 或劫持 loader 弥补。验证不可只用给 Chat fiber 显式命名的旧夹具；真实桌面仍应有不放行旧草稿时的统计、旧环及原生弹窗锚点证据。
- [ ] 若存在独立来源证据，再对照真实 ASAR 夹具的原生基线及第三方同 ID 替换（包括外观和常见字段相同的替换）。只读取实际 winner，记录当前卡、统计 outlet 和原生环的归属；第三方胜出时无法分辨即失败，不更改 winner。
- [ ] 通过来源检查后，才在隔离 Desktop 用临时局部 CSS 验证原位呈现：记录原统计节点、父节点、按钮和占位前后的几何；不挪 DOM，展开两项原生明细并按 `style.positionAnchor === stat.style.anchorName` 确认对应关系。验证明细和摘要分别可达，返回／Escape 正常，精简／详细更新后节点可以重判；同时验证第二个输入区、未知同槽内容和已有打开的原生对话框不被改变。
- [ ] **硬门槛：** 来源、原位布局、原生动作、第三方保留四项必须同时成立。任一不成立，停止，不改代码、不打开 `compatible`，报告 `Plan Conflict`，说明哪项失败、证据以及待审批的调整；不能把探针结果或测试放行作为产品兼容。若实际需要补充本计划没有定义的来源接口或改变呈现方式，同样先等待确认。

## Step 2 — 同实例呈现与可逆回退

**文件：** `scripts/test-client.mjs`、`src/composer-context.js`、构建生成的 `lib/client.js`。**前置：** Step 1 通过并记录可复验的宿主合同。本步不放行正式替换。

- [ ] 用 `bootComposerContextFixture` 替换旧「复制注册」用例。对装卸前后的原生 `entriesOfSlot` 比较对象引用与顺序，验证没有增加 `codex-style.composer-context.stats`，没有以产品代码执行原生注入。两实例及第三方同 ID 用例必须覆盖正反例，使用正式的同实例判定，不以 `compatible=true` 放行。先观察预期红测，再改源。
- [ ] 保留 `deriveComposerOccupancy`、`ComposerContextRing` 和独立的 Session key；移除 `CHAT_REGISTRANT`、`readNativeComposerStats`、`bindComposerContextStats` 和旧复制子槽位。只使用 Step 1 已证实的来源合同与本实例锚点，不从 ID／样式推断组件身份；原生组件仍由宿主渲染。入口的 register 仍是 `conversation.input.right`、`order: 1000`、`locale: codexStyleComposerContext`。保持此动作由当前绑定消费：

  ```js
  if (!props.sessionId || typeof props.useProjection !== 'function') return null;
  return h(ComposerContextSeat, { ...props, key: props.sessionId });
  ```

- [ ] 用自身 marker 找到最近的 `[data-composer-card]`，只看同父的唯一 `[data-composer-dock]` 及其直系统计 outlet。根据 Step 1 合同输出该实例的可用对象（`{ dock, outlet, activity, usage, nativeMeter }`）或 `null`。`activity/usage` 允许宿主合法缺省；占用有效时要求存在唯一原生环、占用缺失时允许没有环。有 slot error、重复候选、无法证明来源、不可见、尚有原生对话框开着或无法定位时不接管。只跟踪当前 dock、当前工具组和必要的尺寸／注册变化，清理观察器和自身标记，不全页观察。
- [ ] 构建并跑 `node --test --test-name-pattern='composer context|gear third-party group' scripts/test-client.mjs`；目标用例通过，不撤销齿轮断言，无未列出的产物差异。静态校验不再包含旧复制子槽位，产品入口仍未替换旧布局。

## Step 3 — 预览、摘要和分项详情

**文件：** `scripts/test-client.mjs`、`src/composer-context.js`、两份 `locale/composer-context/*.json`、必要时仅加性修改 `src/client.js::Popover`、构建生成的 `lib/client.js`。

- [ ] 扩展现有 ASAR 测试，以真实宿主节点验证圆环组件层交互，先观察缺摘要／逐层返回的红测；本步不对宿主开启常驻替换，整条产品路径留到 Step 4 验证。对同一环断言：hover 是只读三行 tooltip；Enter 和触屏打开摘要而不是直接显示 `dl`；点每个可用行后只显示对应详情；逐层 Escape 退回各行再回环；点外焦点仍在点击目标。记录旧原生节点身份，从初始到返回必须一致。
- [ ] 将已存在的 `phase` 区分为 `closed | preview | summary | context | activity | usage`；用同一锚点、同一详情壳体，不新建通用面板框架。预览三行保留图示色阶和只读语义；摘要用「上下文占用」「会话步骤」「Token 用量与缓存命中」，呈现原生读数和对应箭头，无动作的行不用 button。上下文详情使用 `contextBreakdown` 的有效非负字段，标估算，不拿三项之和作占用分子。
- [ ] 已渲染的原生会话步骤／用量控件只改本实例呈现。用实际触发器布局和 CSS anchor 对应明细，保留原生 React 回调，不模拟计量。通过 `extraRoots`／`pointerRoots` 识别该实例的控件与已验证的原生 portal；`deferEscape` 先给原生子层处理，再在摘要关闭时还焦圆环。不关联其他弹窗；模式变化导致详情消失时回到摘要，从不可达行回退到摘要标题。不可见层级不进入 Tab 顺序。
- [ ] `npm run build` 后运行 `node --test --test-name-pattern='composer context|model picker keeps original|Todo portal preserves' scripts/test-client.mjs`，确认会话切换、键盘、触屏、无容量、0%、精简／详细及已打开明细的实时变化。未经兼容门槛的环境仍只显示原生。

## Step 4 — Codex 样式、动画与正式替换验证

**文件：** `scripts/test-client.mjs`、`scripts/test-theme.mjs`、`src/composer-context.js`、`src/style.css`、构建生成的 `lib/client.js`。

- [ ] 先断言折叠时唯一入口、模型相邻、原位不留空、安装版 CSS 实际生效、减弱动效不执行位移；保留第三方同槽内容可见、两个输入区独立、卸载和不兼容完整回退。浏览器测试不得用临时 z-index 或测试放行开关。
- [ ] 在插件样式作用域内标记已接管实例；设置圆环透明默认态、同排命中区与可见焦点，按参考图校准小黑预览及灰白三行。摘要与详情使用同一宽度和基准锚点：紧凑圆角、细边与轻阴影，标签左对齐、等宽数字靠右。浮层优先在上方，空间不足换边、限高、可滚动。保持现有锚点定位与其它菜单层级；只改圆环窗口的局部表面。
- [ ] 开合用短淡入淡出和小位移，切层保持锚点稳定且不驱动输入框布局；用 `prefers-reduced-motion` 取消位移及切层动画。不等动画事件才处理焦点、关闭或释放控件。
- [ ] 仅在 Step 1 已核实的真实宿主合同且当前入口可见可用时启用替换。底部只隐藏被同一个窗口覆盖的旧环／对应呈现，控件本身由宿主管理；确认无其他内容后才去掉统计行占位。遇兼容失效、活动模式、当前会话变化、插件停用或未知同 ID 胜出，恢复原生，不留不可达控件或孤立弹窗。
- [ ] 依照 Verification Checklist 执行；完成前不推送、不改日常配置，不把夹具通过等同于实机验收。

## Verification Checklist

- **主流程：** Windows 隔离 Desktop 记录三行预览、三项摘要、分项导航和两项原生下钻；收起仅一枚环，原生统计内容、精简／详细和缓存精度一致。模型左侧同轴。
- **关联／边界：** 记录已知、未知、0%、满／超容量、缓存接近全命中、活动模式、模型和会话切换、两个输入区、第三方兄弟／同 ID、原生已打开、卸载。检查模型与发送、权限、附件、Todo／Goal／队列及顶部摘要不变。
- **视觉和动效：** 与用户 Codex 参考图同尺度比对；中英文、浅深主题、窄窗、滚动、键鼠／触屏、减少动态效果。数值不截断，焦点、原生 portal 和窗口锚点层级正确，无跳位。
- **Build / Test：** `npm run build` → `node --test scripts/test-client.mjs scripts/test-theme.mjs` → `npm test`。带安装版 `DSH_ASAR` 运行；报告实际结果，关键浏览器用例不能跳过。
- **Lint / Typecheck：** 项目未配置独立命令。执行 `git diff --check`；运行 `node --check src/composer-context.js`、`node --check src/client.js`、`node --check lib/client.js`；两份 JSON 可解析且键一致，不称为独立 lint/typecheck。
- **记录：** 每步验证后按用户格式报告；结束后用 Git 实际差异一次性更新下表，记录未覆盖项；不把计划修改误报为产品实现。

## Plan Adjustment

旧计划 Step 3 复制注册依赖可靠的宿主条目来源，真实 Desktop 无法用 `WC` 证明来源，且旧夹具显式命名不等于真实运行。已确认的新路线是先验证同一输入区中原生控件的原位呈现和分层交互，不复制注册。不扩大原始功能或产品文件范围；仍须通过 Step 1 才能改产品代码。后续变更先报告、经确认后记录。

## Changed Files Tracking

| File | Action | Change |
| --- | --- | --- |
