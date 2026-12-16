# DSH 非流式性能优化总执行索引 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在不改变 DSH 现有体验的前提下，逐项减少相同结果回传、无关组件计算与同帧强制重算，给每项改动留下可复查的取舍依据。

**Architecture:** 复用宿主 React 的虚拟 DOM、现有派生源和测量总线。按消费者隔离更新，按浏览器读写依赖评估批处理。基准、候选变更和换序归因分开，允许单项停止而不影响其他项。

**Tech Stack:** Node.js ≥20（本机 24.19.0）、`node:test`、React、Cordis、DSH ASAR `0.3.0-rc.1`、Playwright、Chromium CDP、Git Bash。

## Global Constraints

- 主方案不修改 CSS 文件、CSS 文本、CSSOM 规则、选择器、动画、过渡、时长、缓动和减少动态效果设置。已有动态尺寸与动画变量的最终值、更新时点和计算公式不变。
- 不改变节点顺序、层级、类名、文案、ARIA、键盘行为、焦点、鼠标命中、滚动锚点、菜单位置和拖放目标。不增加包装节点，不更换 Portal 容器。
- 不改变排序逻辑、项目归属、归档、置顶、完成、未读、通知、权限、错误与恢复语义。宿主动作的次数、顺序及参数不变，不改宿主共享快照。
- 不节流、不防抖、不降帧、不延迟首帧、不新增定时器和跨帧任务。不关闭功能，不改变现有订阅启停、观察器释放及隐藏后恢复的时机。
- 不增加第二个渲染器、第三方运行时依赖、全局缓存、全局观察器、全局补丁或用户开关。不改 DSH、profile、安装包或版本元数据。未来如需构建，`lib/client.js` 只能由项目构建生成。
- 凡是依赖关系不完整、行为无法证明一致或收益无法复现的优化，保留原路径并记录原因。不用比较耗时、内存占用或维护成本更高的新系统替换局部重复计算。

---

**状态：已授权原地分支实施。** 依据[已审阅的设计](../specs/2026-12-15-codex-local-rendering-design.md)。仅在当前目录 `git switch -c codex-local-rendering`，不另建工作树。不使用子代理，覆盖模板默认建议，按 `superpowers:executing-plans` 串行实施。所有提交点都需要另行授权；不安装、不发布。设计 §7 的 CSS 备选不进入任何任务。

**自检修订（优先于原示例）：** P 分开检验点击到首次可见与点击到浏览器呈现，基线和候选统一 LF 并核实差异。A 增加真实菜单动作参数回归。B1 分离前台状态和后台完成，先验证跨分钟语义；B1 的整行状态投影和 C 的整树复用已触发时间依赖停止条件，仅保留回归。E 为每个提示层记录列表、会话和对应动作。没有安全证明的 D1 不启用批处理，D2 没有可消除的同批强制刷新则不改总线。缺证、出现冲突或仅计数下降均不进入组合。

## 1. 从这里开始

基线 `@anthony/dsh-codex-style@0.6.0`，提交 `b1444eba3c91a4ce64f769f187998e3d8ae5cd54`，客户端 Git blob `d3e00c6a7c03aaf7df517e002e3bedf2abbc6aa1`。历史数据只能帮助排序：离屏改名曾使树调用从 48 降到 24；全扫描读写分离曾使 8 次面板切换的累计任务时间从 807.12 降到 610.69 ms。这两组不是同一候选，不加总，不用作固定通过线。

| 顺序 | 打开对应计划 | 主要文件与产出 | 进入下一步的条件 |
| --- | --- | --- | --- |
| 0 | [P 共同基线和测量](2026-12-15-codex-local-rendering-evidence.md) | `scripts/fixtures/local-rendering.mjs`、`scripts/bench-local-rendering.mjs`、`scripts/test-local-rendering.mjs` | 固定基线可启动、A/A 对照可复跑、无缺失指标 |
| 1 | [A 排序去重](2026-12-15-codex-local-rendering-sidebar.md) · Task 1 | `src/chrome.js` 接收端、`scripts/test-client.mjs` | 完整顺序和动作一致；重复回传不再触发第二次子树计算 |
| 2 | [D1 消息全量扫描](2026-12-15-codex-local-rendering-measurement.md) · Task 1 | `scripts/test-body-message-fold.mjs`、`src/body.js` | 先证实滚动条和换行不互相影响；证据不足只保留反例 |
| 3 | [B 行状态与标题](2026-12-15-codex-local-rendering-sidebar.md) · Tasks 2、3 | `src/client.js` 的 `SessionRowStatus` 与 `ThreadTitle` | 真实未变状态确有重复发布才做投影；标题复用单独决策 |
| 4 | [C 定位与内容隔离](2026-12-15-codex-local-rendering-geometry.md) | `src/chrome.js` 的 `SidebarChrome`、通知与侧栏测试 | 保留几何信号，跨分钟、焦点和锚点对照无差异 |
| 5 | [D2 标题同批测量](2026-12-15-codex-local-rendering-measurement.md) · Task 2 | `src/client.js` 的 `createTitleMeasurementBus` | `add` 同步、隐藏恢复与旧清理不变，实际批次有收益 |
| 6 | [E 真实换序归因](2026-12-15-codex-local-rendering-reorder.md) | 仅开发期 `scripts/trace-local-reorder.mjs`、`scripts/test-local-reorder.mjs` | 四种场景，验证实际顺序和节点身份；不安排产品变更 |
| 7 | 本文 Task 2 | 已单独通过的候选组合 | 全套回归、行为与收益重新验收 |

**依赖关系：** P 是唯一共同前置。A、B1、B2、C、D1、D2 均以同一原版为对照，不把上一个候选偷偷带入下一项。B2、C 都可能减少标题工作，D2 可能与两者重叠；组合测量不复用单项结论。E 先跑基线，组合后再跑一遍。某项暂停不阻塞独立模块；缺失共同基线则暂停全部收益判断。

## 2. 文件与执行边界

项目根目录是包含 `package.json` 和 `scripts/build.mjs` 的内层 `dsh-codex-style`。以下命令按 Git Bash 编写，逐行运行。示例采用相同进程环境；换终端时重新导出变量。`scripts/test-client.mjs` 的浏览器测试加载 `lib/client.js`，`scripts/test-body-message-fold.mjs` 直接加载源码，两者不能互代。`npm test` 不包含额外的视觉、动画、P 和 E 套件。

### Task 1: 建立可重现的执行环境

**Files:** 只读 `package.json`、`scripts/build.mjs`、`scripts/fixtures/dsh03-host.mjs`；执行期报告放到已忽略的 `.investigation/local-rendering/`。不依赖之前机器上的临时脚本。

**Interfaces:** Consumes: 基线提交、当前已安装的 ASAR 和浏览器。Produces: `DSH_ASAR`、`DSC_PLAYWRIGHT_PATH`、`DSH_BROWSER_EXECUTABLE`、`DSC_BASE`、`DSC_REPORTS`，供所有子计划使用。

- [x] **Step 1: 核实执行授权和工作树。** 验证 HEAD、工作区和分支名，保留已有未跟踪文档。用户指定在原目录新建分支。各候选依次从同一基线构建，仅反向撤回自己的单项差异；临时报告在忽略目录保存，不自动提交。

```bash
git status --short --branch --untracked-files=all
git rev-parse HEAD HEAD:lib/client.js
node -p "require('./package.json').version"
```

预期：确认基线提交、blob 和 `0.6.0`。若分支已前进，重新核对命名锚点和接口，并把新基线单独记录；不得把本计划的历史数值当成新基线。

- [x] **Step 2: 设置并确认环境。** 以下是本机可用的默认值；已有显式设置时优先使用。只检查安装位置，不启动或切换实际 DSH。

```bash
export DSC_BASE=b1444eba3c91a4ce64f769f187998e3d8ae5cd54
export DSC_REPORTS=.investigation/local-rendering
export DSC_PLAYWRIGHT_PATH="${DSC_PLAYWRIGHT_PATH:-D:/Develop/playwright-mcp/node_modules/playwright}"
export DSH_BROWSER_EXECUTABLE="${DSH_BROWSER_EXECUTABLE:-C:/Program Files/Google/Chrome/Application/chrome.exe}"
export DSC_BROWSER_CHANNEL="${DSC_BROWSER_CHANNEL:-chrome}"
export DSH_ASAR="$(node -p 'process.env.DSH_ASAR || require("node:path").join(require("node:path").dirname(process.env.DSH_NODE_EXECUTABLE),"resources","app.asar")')"
node -e 'const fs=require("node:fs");const a=require("node:assert/strict");a.ok(+process.versions.node.split(".")[0]>=20);for(const k of ["DSH_ASAR","DSH_BROWSER_EXECUTABLE"])a.ok(fs.statSync(process.env[k]).isFile(),k);a.ok(require(process.env.DSC_PLAYWRIGHT_PATH).chromium);require.resolve("@deepseek-ai/cordis");console.log("environment OK")'
git rev-parse "${DSC_BASE}:lib/client.js"
```

预期 `environment OK` 以及上述 blob。`test-body-smoothing.mjs` 单独使用 `DSC_BROWSER_CHANNEL`，不读取 `DSH_BROWSER_EXECUTABLE`；两项应指向同一已安装的浏览器。任何空变量、找不到 ASAR、测试替身代替宿主、未匹配用例或 `skip` 都不能算绿灯。

- [x] **Step 3: 建立原版行为记录。** 先在干净基线运行，再按 P 建立测量工具。`npm run build` 会生成多个 `lib/` 文件；原版构建后不应产生无关差异。

```bash
npm run build
git diff --exit-code -- lib
node --test --test-reporter=tap scripts/test-sidebar-recents.mjs scripts/test-sidebar-pins.mjs scripts/test-body-message-fold.mjs scripts/test-body-reasoning.mjs
node --test --test-reporter=tap --test-name-pattern='sidebar row status|title measurement|hidden initial sidebar|sidebar notifications stays interactive|floating sidebar holds|native sidebar sort' scripts/test-client.mjs
```

预期：目标用例数大于零，失败、取消和目标跳过均为零。若原版已有焦点警告或失败，记录触发步骤，不把它记作候选引入，也不删除断言或静默过滤警告。

- [x] **Step 4: 使用 P 做原版对原版的五轮校准。** P 通过后，仅带入 P 的开发文件作为每个独立候选的共同起点。未获提交授权时仅记录基线、候选差异和测试报告，不运行任何提交命令。

## 3. 每个候选的共同判据

| 检查 | GO | HOLD 或退回 |
| --- | --- | --- |
| 行为 | 实际界面、宿主动作的目标/次数/参数/顺序、出错恢复、布局和动态效果均与原版一致 | 任一差异、未测边界、缺少浏览器证据或出现新警告 |
| 工作量 | A 父树、B 无关行或标题、C 纯位置刷新时的内容、D 强制重算分别减少 | 只降低一个替代指标，或比较/缓存导致更高开销 |
| 时间 | 五对中至少四对目标更快，配对差中位数超过同场景 A/A 绝对差中位数 | 只看最好一轮或收益未超过噪声；先扩大样本再决定 |
| 非目标 | 空闲、输入、滚动、搜索、通知的任务时间、帧间隔 P95 和真实点击反馈无稳定退化 | 反方向满足同一四对与噪声规则，或目标的其他指标稳定退化 |
| 长期维护 | 观察器、监听、挂载节点和临时数组随当前视图释放 | 重复开关后持续增长、跨会话状态残留或需新增全局调度 |

`GO` 是进入组合验证的资格，不等于上线。`HOLD` 保留反例、测试和原因，不把实验代码、备用分支或新配置塞进产品。`REVERT` 只撤回本次独立候选：未提交则仅在隔离副本中反向应用该项已审差异，重新构建；已提交且获撤回授权时按精确提交逆向撤回。不得全目录重置或丢弃用户改动。

### Task 2: 组合复验与交接

**Files:** 仅合并已通过项涉及的 `src/chrome.js`、`src/client.js`、`src/body.js`、对应测试和自动生成的 `lib/client.js`；保留 `src/notifications.js`、所有样式与版本文件原样。

**Interfaces:** Consumes: P 的独立候选报告、A 至 E 的判定。Produces: 同一浏览器及 ASAR 下组合报告、失败反例或可撤回的变更清单。

- [x] **Step 1: 将单项 GO 的差异逐个带入独立组合环境。** 在每次叠加前核对上一项的行为结果，B2 和 D2 都涉及 `ThreadTitle`，检查注册与测量逻辑是否仍各执行一次。不要合并 HOLD 项。

- [x] **Step 2: 从源码重新构建，跑全量和额外合同。**

```bash
npm run build
npm test
DSC_CHECK=A node --test --test-reporter=tap scripts/test-animation-parity.mjs scripts/test-visual-parity.mjs scripts/test-local-rendering.mjs scripts/test-local-reorder.mjs
git diff --check
git diff --exit-code "$DSC_BASE" -- '*.css' package.json src/notifications.js
git status --short --untracked-files=all
```

预期：每个套件实际执行，失败、取消、跳过为零；CSS、版本和通知定位消费者没有差异。静态测试通过不等于视觉已验证，继续执行 P 的交互、截图和轨迹核验。

- [ ] **Step 3: 对比组合与同一原版，重跑 E。** `combined` 必须是未用过的报告名。独立复查四长消息和无长消息组，不拿不同输入互比。

```bash
node scripts/bench-local-rendering.mjs combined
node scripts/trace-local-reorder.mjs combined
```

预期：报告中包含两版构建哈希、五对原始样本、同版本校准、负对照及可见顺序。对可疑组合一次拿掉一个候选复测，不把单项收益相加。没有同内核桌面证据时结论限定为隔离 Chromium 测试。

- [ ] **Step 4: 填写交付记录并停止。** 逐项记录 `候选编号、基线/候选哈希、ASAR/浏览器版本、目标计数、时间差与噪声、负对照、首帧/动画/交互证据、回退范围、GO/HOLD/REVERT 及理由`。缺任何关键证据写 HOLD。仅在另获提交授权时按子计划的文件清单拆分提交，不提交本地性能原始数据，不安装、不推送、不发布。

## 4. 执行记录

以下为实际执行结果，子计划中的代码块为实施示例；有差异时以本节及项目内 `scripts/` 为准。原分支 `codex-performance-followup`，在同一目录切到 `codex-local-rendering`。原版构建无差异，原版侧栏及正文 79 项、针对性浏览器 8 项通过。使用 Node 24.19.0、ASAR 0.3.0-rc.1、Chrome 158.0.8127.109，未使用桌面 Electron 内核。只对隔离环境、180 个会话、12 个项目、40 轮非流式历史记录负责。

### 口径与实施修订

- 按要求先实现再联合验收。单项计时取原版 `git show "$DSC_BASE:lib/client.js"`，在内存中仅带入一个候选的构建差异。四个不重叠区间分别从 `NotificationPanelSeat`、`makeWorkspaceTree`、`createTitleMeasurementBus`、`useNativeExtensionNavigation` 到 `makeShellChrome`、`permissionDirectory`、`RowTooltip`、`createSidebarPresentation` 之前；锚点必须唯一，四项合回与当时构建逐字一致。最终组合直接读重新构建的文件，不用插桩版计时。
- 报告均在 `.investigation/local-rendering/`。两列数值依次为四条长消息、无长消息。时间为**一组操作**的配对差中位数（原版减候选，ms），正数为节省；噪声为同场景独立 A/A 配对绝对差中位数。每组五对、交替先后，每次独立开页。场景顺序会影响展开项目数，只在同一报告、同一组内比较两端。所有复测保留初轮，不合并不同操作序列的绝对耗时。
- P：最初 `baseline.json` 因固定日历改写事件时间戳导致点击配对失败，作废。改为在固定日历前保存原生时间读数，并用事件目标及时间配对。`baseline-native.json` 有 640 条计时、64 条独立计数，搜索与通知各 120 次呈现完整。原版对原版也出现换序、缩窗等反向信号，因此复核可疑结果。一次以通知开始、随后收起侧栏的复测在原版第一个校准页触发焦点仍留在通知按钮的 `aria-hidden` 警告；该次中止，保留警告检查，按常规先收起侧栏再开通知。没有修改产品焦点逻辑。
- 客户端 LF 归一化 SHA-256：原版 `e9ee1da34aa859eac0b1d6de3c205d91e501249613ae1cd2c7c25df3c2f43a1a`；含全部三个实验与导航修复的中间构建 `06431204b8e95ddcfac213e902055262a576cbe62dc04e8eabcbf1b224aa7322`。

### 单项判定

| 项目 | 证据与边界 | 处理 |
| --- | --- | --- |
| A 完整排序 | `A.json`，24 次离屏改名：回传仍为 24 次，树 48 → 24，行 1200 → 600，选择器 3600 → 1800。脚本节省 30.103 / 32.480，噪声 9.682 / 7.300，均 5/5。真实换序仍为 48 次树、1440 次行。 | 进入组合；回退只涉及 `reuseActiveOrders`、首次状态和接收回调。 |
| B1 状态投影 | 真实源有 24/24 等值克隆；前台会话两处运行时，父树更新为 0，其他行仍需从「刚刚」变为「1分钟前」。后台会话的完成未读也要更新两处。 | HOLD，保留 `SessionRowStatus`。 |
| B2 标题复用 | `B2.json`：离屏改名标题调用 1200 → 0，改可见标题 1200 → 24。但前者脚本差 −10.093 / −7.274，胜 2/5、1/5；后者 −0.159 / −0.060，均 2/5。另有通知、滚动及搜索反向信号。 | HOLD，已撤回 `React.memo`、调用点和 VM 替身。 |
| C 定位 | 8 次仅位置刷新对应 8 次几何信号和 8 次树调用，跨分钟更新时间；外壳同尺寸时通知真实锚点仍须跟随移动 17 px。 | HOLD，不阻断内容更新或定位。 |
| D1 消息 | 传统滚动条消失后，后行宽 465 → 480，17 → 16 行，高 364 → 344，折叠控件为 0；无占位时宽保持 480、高 364、控件为 1。依赖负例中无条件批读使控件 1 → 2。同步首扫与稳定态、359/360/361 边界另有回归。 | HOLD，不改 `src/body.js`。 |
| D2 标题同批测量 | `D2.json`：8 次缩窗与恢复，标题读数均为 300，样式节省 3157.277 / 3051.003，噪声 226.905 / 148.943，均 5/5；仅切侧栏未过线。`D2-review2.json` 复测仍有滚动反向信号。 | HOLD，已撤回总线、测量闭包和专属批次断言；保留溢出边界与动效回归。 |
| E 真实换序 | `baseline-reorder.json`：等序改名无增删，组内移动 2 次、无提示增删；跨上限增删各 2 行及各 4 提示；跨组增删各 4 行及各 8 提示。节点按列表、会话、动作归属。 | 仅归因。不能把 BODY 失效记录或迫使刷新的 `measure` 直接当作根因。 |

A 的 SHA-256 为 `ec35b596154ee310eb7906490a83fdbc75861d9634767dc79ce7190375c538b5`，B2 为 `255d1f9d846bd8d02a9d7fb3a608a26b5b5e0361003a804b097046d473c264b1`。A 首轮长组换序脚本、通知可见时间及短组输入任务分别为 −11.60、−7.60、−15.65。`A-review2.json` 另五对未重现这些信号，短组换序 P95 出现 −5（噪声 4）；首轮与复测均保留，交由组合再次检查。

D2 的 SHA-256 为 `91cc636ec39509b5630f314b54ef32cbf8452293eae9faaec8b78a9a36dae7fc`。首次整段缩窗追踪丢事件，作废。`layout-attribution.json` 按单次视口切换分段、保留调用栈，关闭额外失效追踪，两种消息组均看到标题在 ResizeObserver 中触发的样式刷新 115 → 19，恢复时 100 → 4。首轮换序、空闲、通知等反向信号复测未重复，但无长消息组滚动任务两轮分别慢 4.949、3.559 ms（噪声 3.764、2.838，5/5、4/5 变慢）；长组复测也慢 4.959 ms。滚动未观察到标题测量，无法证明因果，按负对照门槛不采用。

### 联合验收发现的导航节点滞留

原计划要求重复使用不持续增长。`lifetime-E5tsDH` 发现原版和当时的实验版均会滞留已替换的原生标签与固定按钮（含 SVG 子节点）。原因是 `useNativeExtensionNavigation` 的属性和样式还原表长期强引用离线节点。仅在已有同步中还原并释放离线记录、解除离线导航监听，卸载仍完整还原，无新调度。`lifetime-QylQe9` 的 5 次预热及 3 × 20 次循环后，原版 detached 36/176/316/456，修复版 1/1/1/1，订阅 28、观察目标 50、提示 50，卸载后观察目标 0。此项为生命周期修复，不计作时延收益；可独立撤回该 hook 的清理差异，但会恢复已证实的增长。

### 组合构建与回归

- `npm run build` 重新生成 `lib/client.js`，LF 归一化 SHA-256 `1643772b43f86c428bea68b689060022f75ee2c011adb5a0be8166ef61fd5858`。从原版仅带入 A 和导航清理两个区间可逐字复原。`src/client.js`、`src/body.js`、`src/notifications.js`、CSS 及版本元数据与基线相同。
- 首次全套暴露两处测试环境问题：流式套件默认使用未安装的 Edge，另有三个 SDK 用例因隔离依赖不完整跳过。指定 `DSC_BROWSER_CHANNEL=chrome`，只在 `scripts/test-image-annotations-host.mjs` 内补齐 `dsh-error` 和消息模块的相对导入，并从同一 ASAR 读取 Cordis 4.2.0 与 Cosmokit；本地开发版 Cordis 4.0.5 缺少协议使用的 `Context.root`。原有断言及产品依赖不变。重跑 `npm test` 为 794/794，附加四套为 20/20，均无跳过、取消、失败，见 `npm-chrome.log`、`extra-final.log`。
- 真实菜单验收覆盖两个侧栏实例首次空映射、等序改名、换序、手动初始化完整成员；改名后立即按 Shift+F10，再置顶、取消置顶和归档均只作用于最新会话。双实例状态克隆、等待、删除和重新接入，以及标题 0/1/2 px 溢出边界和键盘动画通过。
- `visual-A7mxwu`：明暗主题 × 普通/减少动态效果 × 5 个状态，20 对截图逐字节一致。`motion-twno39`：两种动态模式、两版各 7 个动作，侧栏开关、展开收起、悬浮、搜索和通知的终态与等进度断言通过；悬浮标题的五个位移为 0、−36.5、−73、−109.5、−146 px。`lifetime-yohTa6` 再次验证原版 36/176/316/456、组合 1/1/1/1，订阅、观察和提示数量稳定。
