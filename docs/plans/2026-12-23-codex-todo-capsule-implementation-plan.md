# Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. 每完成一个 Step，同步更新本文件的 Changed Files Tracking 与 Execution Log。未经明确授权不提交、不推送、不安装到日常 profile。

**Goal:** 只把输入框上方的 Todo 透明文字入口改成参考图的描边胶囊，并落实其内部尺寸、外部间距和浅色静止态表面。

**Architecture:** 保留现有 React 标记、宿主 `todos` 投影、槽位注册、圆环、浮层和全部交互，只替换 `src/style.css` 中 Todo 专属的触发器样式。描边、内边距和背景挂在现有 `[data-dsc-todo-trigger]` 按钮上，颜色通过 `.dsc-todo-dock` 的局部变量适配现有深浅主题；最终由现有构建器写入 `lib/client.js`。

**Tech Stack:** CSS、现有 React `h()` 生成的按钮与内联 SVG、Node.js 20+、现有 `scripts/build.mjs`、`node:test`、现有 Playwright/Chromium 夹具与真实 DSH 渲染。

## Global Constraints

- 用户确认的唯一实现范围是 **“把表层的透明文字入口改成目标描边胶囊”**；其余问题不在本次范围。
- 手改产品源码只允许 `src/style.css` 中的 Todo 专属规则；`lib/client.js` 只能由现有构建生成。
- 不修改 `src/todo.js`：不改中文或英文文案、圆环属性、进度派生、SVG、ARIA、焦点或浮层逻辑。
- 不修改 `assets/icons.json`、`assets/tokens.css`、`src/client.js`、`scripts/build.mjs`、安装脚本、包版本或其他组件。
- 不修改测试文件，不新增测试依赖或框架，不顺手更新仍在锁定旧透明入口的断言。
- 不修改 Goal、Queue、输入框、共享 popover 或其他 Todo 规则；不把 Codex 外部样式整包引入项目。
- 不重构、不新增抽象、不改变现有架构和代码风格。
- 若执行中发现必须修改范围外文件、几何或颜色与参考证据冲突、或构建带出非预期差异，先停止并记录 **Plan Adjustment**，等待确认后继续。

---

## 1. Goal

### 本次修改目标

1. 将 `[data-dsc-todo-trigger]` 的可见表面从透明、无边框、无圆角的文字按钮改成参考图的浅色描边胶囊。
2. 按已确认方案落实完整间距：上下内边距 `8px`、左右内边距 `12px`、1px 边框、`6px` 图文间距、自然高度 `38px`、全圆角、无额外 margin，由既有 `.dsc-todo-dock` 保持水平居中及底部 `4px` 间距。
3. 用 Todo 局部颜色变量提供浅色目标表面，并让深色、hover 在没有参考图的情况下沿用语义对应的现有颜色体系。

### 不包含的内容

- 不把中文“第 X 步 / 共 Y 步”改成其它文案；英文文案也不动。
- 不给圆环增加圆头线帽、零进度透明控制、动画改动或其它 SVG 调整。
- 不改任务状态图标、展开浮层背景、圆角、定位、滚条、渐隐、焦点、键盘操作、行为或生命周期。
- 不改全局字体、文字颜色、边框、表面、圆角 token，不改其它按钮或共享样式。
- 不把浅色展开面板改成白底；不处理深色原版未取证外观或退出动画。
- 不编写或更新自动化测试来认可新外观。
- 不提交 Git、不发布 npm 包、不安装到用户的日常 DSH profile。

### 成功标准

- 浅色、简体中文、静止未悬停时，Todo 入口呈白色填充、1px `#efefef` 细描边、全圆角胶囊，无外投影；文字为局部 `#5d5d5d`，圆环保持现有颜色及进度。
- 胶囊盒模型为 `border-box`：`padding: 8px 12px`、`border: 1px`、`line-height: 20px`，自然外高为 `38px`。
- 高度稳定为 `38px`；参考图对应缩放下的观测外形约为 `108×38px`。宽度必须由内容、字体和padding自然产生，不写死 `108px`；本机 Windows Chromium 用现有字体测量中文标签约为 `106.2px`，属于允许的平台字体差异。
- 触发器外部 `margin` 为 `0`，在既有居中 dock 内水平居中；胶囊底边到 dock 外边界为 `4px`，不再由负 margin 越界。
- 真实 DSH 中输入卡、Goal、Queue、正文底部均不被胶囊遮挡；浮层仍相对新胶囊外框居中并在上方保持原有 `8px` 间距。
- hover 时只改变文字颜色，背景仍为胶囊底色，margin、padding、边框宽度、圆角和尺寸不变；其它行为和内容零变化。
- 构建成功，生成文件差异只对应 `src/style.css` 中的 Todo 规则；真实渲染结果与上述几何一致。

---

## 2. Current Understanding

### 当前实现方式

- **视觉规则：** `src/style.css:76` 的 `.dsc-todo-dock` 是居中的弹性容器，`padding: 0 0 4px` 并运行现有淡入动画。
- **当前入口：** `src/style.css:77` 的 `[data-dsc-todo-trigger]` 是 `inline-flex`，`gap: 6px`、`margin: -6px 0`、`padding: 6px 0`、`border: 0`、`border-radius: 0`、`background: transparent`、`box-shadow: none`，颜色为 `var(--cx-text-2)`，字体 `13px/20px var(--cx-font-sans)`。`:hover` 仍显式设置 `background: transparent`，只将文字改成 `var(--cx-text)`。
- **布局影响：** 透明按钮由 `6px` 上下内边距形成 `32px` 边框盒，再用 `-6px` 上下 margin 抵消成 `20px` 外部布局贡献；加上 dock 底部 `4px`，整个 dock 流式占位为 `24px`。只读 Chromium 布局探针实测：760px 宽容器内，现有按钮为 `80.203125×32px`，顶边比24px高 dock 的顶边高6px，底边比 dock 底边低2px。
- **当前标记：** `src/todo.js:83–96` 渲染 `div.dsc-ui.dsc-todo-dock > button[data-dsc-todo-trigger]`，按钮内部为现有 `TodoProgressRing` 和文字 `span`。标记、属性、事件均无需改变。
- **当前环和文字：** `src/todo.js:99–113` 是本地 `12×12` 内联 SVG 双圆；`src/todo.js:28` 生成当前中英文标签。它们本计划全部原样保留。
- **当前解析：** `src/todo.js:125–166` 使用触发器实际 bounding rect 计算浮层位置；`src/style.css:83–104` 的浮层、列表、图标及动效规则不变。

### 数据流 / 调用链

```text
宿主 todos 投影
  → src/client.js:3069 注入的 mountCodexTodo
  → src/todo.js CodexTodoDock：只读任务、派生 step/total/percent、生成本地标签
  → CodexTodoProgress：按钮内保留 TodoProgressRing + label
      ├─ 外观：src/style.css:76–82（本计划唯一手改源码）
      └─ 交互：本地 open/焦点 refs → TodoTaskPopover portal，读取新按钮 rect 定位
```

任务数据、进度百分比、语言、会话 ID、浮层状态和浮层内容均不经过新样式，也不保存新状态。

### 已确认的影响范围

- **直接源码：** `src/style.css:76–82`。
- **生成产物：** `scripts/build.mjs:34,40,50–53` 已把 `src/style.css` 与 `src/todo.js` 拼入 `lib/client.js`；只需运行 `npm run build`，不改构建脚本。构建还会原样重写其它生成入口，预期无内容差异。
- **关联几何：** 新按钮为 `38px` 高且 margin 为 `0`，其外部占位从 `20px` 增至 `38px`，dock 总占位从 `24px` 增至 `42px`，增加 `18px`。相对 dock 顶部，胶囊顶端从向上突出 `6px` 变为从 `0` 开始；底端从向外伸出 `2px` 变为向内保留 `4px`。这是真实可见胶囊需要的流式空间，不用负 margin、定位或 transform 藏回去。
- **拟议盒模型实测：** 仅把本计划 Step 1 的候选CSS追加到只读 Chromium 探针后，深、浅主题均得到按钮 `38px` 高、`margin: 0px`、`padding: 8px 12px`、`border: 1px`、`border-radius: 9999px`、`gap: 6px`；dock 高 `42px`，按钮顶边等于dock顶边、底边到dock底边 `4px`。浅色下另测得背景 `rgb(255, 255, 255)`、边框 `rgb(239, 239, 239)`、文字 `rgb(93, 93, 93)`，环 `12×12px`、位于按钮内 `13px` 的左边距处且垂直居中。此探针验证的是CSS盒模型，不代替真实 DSH 的相邻组件、主题切换及交互验收。
- **关联消费者：** dock 附近的输入卡和其它槽位只受正常流式高度变化影响；Todo 浮层读取新按钮外框自动上移居中，不需要坐标硬编码。应在真实渲染中确认不重叠。
- **已有实现复用：** 复用 `--cx-surface`、`--cx-radius-full`、`--cx-text-2`、`--cx-text`、现有字体、现有 CSS 作用域及构建链；不新增 token、组件或生成步骤。

### 参照证据与边界

- 参考图一为归一化 PNG，预览 `267×95px`。胶囊外边界约 `x=87…194、y=52…89`，宽 `108px`、高 `38px`；横向与底部有均匀 1px `#efefef` 细线，内部纯白，四角全圆。
- 图中圆环可见范围约 `12×12px`；纯色环像素约 `rgb(214,235,255)`，与当前 `#0285ff` 以 16% 合成到白底吻合。参考预览的108px总宽可由12px环、6px间距、约64px文字推进宽度、24px左右padding和2px边框解释；本机 Windows Chromium 的实际标签 span 推进宽度为 `62.203125px`，所以同一CSS在该环境得到约 `106.2px` 总宽。归一化预览的缩放与系统字体回退均可能产生这类约2px的采集差异，不能通过写死宽度或缩小间距消除。
- `8px 12px` padding、20px行高、1px上下边框合计38px；圆环在20px行盒内居中后，其上下各距外轮廓约13px，与预览一致。预览可能被缩放或重编码，因此108px是采集条件下的结果，不是所有语言字体下都应固定的宽度。
- 源码浅色静止文字 `var(--cx-text-2)` 解析为 `#505050`，hover 为 `#0d0d0d`；图二近黑文字更符合 hover 或旧运行版本，不能拿它否定图一的浅灰静止色。
- 深色、hover、按压、焦点、动效和新版展开浮层没有完整参考图。本计划只为主题对应和不变性提供最小默认值，不宣称这些状态已逐像素取证。

### 测试基线及已知合同冲突

- 调查阶段在干净基线 `main @ 5bb3593` 只读运行 Todo 定向测试，结果5项通过、0失败、0跳过。该结果是旧外观基线，不是改后验收结果。
- `scripts/test-theme.mjs:285` 的 `Todo surface and motion remain local to the task presentation` 仍要求触发器 CSS 声明 `background: transparent`，改后会失败。
- `scripts/test-client.mjs:11661` 的浏览器用例 `Todo portal preserves dock geometry, focus, updates and theme surfaces` 在打开浮层之前就要求初始深色 fixture 的 computed background 为 `rgba(0, 0, 0, 0)`；候选CSS在该主题解析为 `rgb(17, 17, 17)`，所以该用例会在此断言提前失败。
- Node 的单个 `test()` 在首个失败的 `assert` 处终止，因此上述浏览器用例中位于背景断言之后的浮层背景、焦点、更新、假溢出、滚条、减弱动效及清理断言，不会因这次运行而得到验证。不能把“没有继续报错”写成“仍然通过”。
- 改后定向运行应预期：进度派生、槽位注册、Todo 状态图标这3个独立顶层用例继续通过；上述 CSS 合同用例和浏览器用例共2项失败。若实际结果不是这3通过、2项在指定旧断言处失败，或出现跳过、页面错误及其它失败，应停止并按计划外情况调查。
- 这2项锁定的是用户明确要求替换的旧外观。按本次范围不编辑测试，也不通过保留透明背景让旧断言虚假通过。浏览器用例未执行到的交互回归由真实 DSH／浏览器手工验证补充，但不把未由自动化执行的断言记作自动化通过。旧中文文案断言因文案未改而仍成立，不过本轮运行不会执行到它，不能虚报已运行。

---

## 3. Implementation Steps

### Step 1

- [x] **将 Todo 透明入口替换为局部主题化描边胶囊。**

#### Target

- 文件：`src/style.css`
- 范围：仅第76–78行的 Todo 专属规则，即 `.dsc-todo-dock`、`[data-dsc-todo-trigger]`、`[data-dsc-todo-trigger]:hover`。
- 不改第79行起的圆环、浮层、列表、动效，也不改其它模块的选择器。

#### Current Behavior

```css
body[data-dsh-codex-style] .dsc-todo-dock { display: flex; justify-content: center; min-width: 0; padding: 0 0 4px; animation: dsc-todo-enter 150ms ease-out both; }
body[data-dsh-codex-style] [data-dsc-todo-trigger] { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; min-width: 0; margin: -6px 0; padding: 6px 0; border: 0; border-radius: 0; background: transparent; box-shadow: none; color: var(--cx-text-2); font: 13px/20px var(--cx-font-sans); font-variant-numeric: tabular-nums; white-space: nowrap; cursor: pointer; }
body[data-dsh-codex-style] [data-dsc-todo-trigger]:hover { background: transparent; color: var(--cx-text); }
```

入口没有可见表面，按钮实际尺寸与负 margin 的补偿把内容压进输入区接缝。

#### Change

仅把上述三条规则替换为以下完整代码，保留文件原有单行紧凑风格：

```css
body[data-dsh-codex-style] .dsc-todo-dock { --dsc-todo-trigger-border: rgba(255, 255, 255, .08); --dsc-todo-trigger-text: var(--cx-text-2); display: flex; justify-content: center; min-width: 0; padding: 0 0 4px; animation: dsc-todo-enter 150ms ease-out both; }
body[data-dsh-codex-style][data-dsc-color-scheme="light"] .dsc-todo-dock { --dsc-todo-trigger-border: #efefef; --dsc-todo-trigger-text: #5d5d5d; }
body[data-dsh-codex-style] [data-dsc-todo-trigger] { box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; max-width: 100%; min-width: 0; margin: 0; padding: 8px 12px; border: 1px solid var(--dsc-todo-trigger-border); border-radius: var(--cx-radius-full); background: var(--cx-surface); box-shadow: none; color: var(--dsc-todo-trigger-text); font: 13px/20px var(--cx-font-sans); font-variant-numeric: tabular-nums; white-space: nowrap; cursor: pointer; }
body[data-dsh-codex-style] [data-dsc-todo-trigger]:hover { background: var(--cx-surface); color: var(--cx-text); }
```

布局值固定为：

| 属性 | 执行值 |
| --- | --- |
| `box-sizing` | `border-box` |
| `display` / `align-items` | `inline-flex` / `center` |
| `gap` | `6px` |
| `margin` | `0` |
| `padding` | `8px 12px` |
| `border` | `1px solid var(--dsc-todo-trigger-border)` |
| `border-radius` | `var(--cx-radius-full)` |
| `background` | `var(--cx-surface)`，hover 相同 |
| `color` | 深浅主题局部变量；hover 仍 `var(--cx-text)` |
| `font` | `13px/20px var(--cx-font-sans)`，保持现有系统字体与等宽数字 |
| 宽度 | `auto`，保留 `max-width:100%; min-width:0`，不写固定宽度 |
| dock 底部间距 | 保持 `4px`，不加其它 margin、定位或 transform |

#### Reason

- `#efefef` 描边、白底、全圆角直接建立图一的胶囊外形；`#5d5d5d` 对应图一的灰色文字和 Codex `gray-500` 级别，不污染全局浅色文字。
- 只有 `8px 12px` 内边距、20px行高和1px边框同时存在，才能得到图中38px高、约108px宽的几何；仅加边框而不处理负 margin 会让胶囊侵入原接缝。
- hover 显式沿用胶囊底色可避免旧 `background: transparent` 在悬停时抹掉表面；不改文字 hover 色，不添加布局或动画变化。
- 局部变量复用既有主题标记，避免改变共享 token 以及 Goal、Queue、普通按钮等消费者。

#### Risk

- 38px真实占位会使 Todo dock 增高，应检查输入卡及正文底部是否随之自然排布，不能为保留旧占位恢复负 margin。
- 使用 border-box 后尺寸由内容决定；不同语言、字体或DPI下宽度可以不同，不能为了108px设置固定宽度或挤压内边距。
- 只按现有 `load`/`dark` 标记调整；若实际运行时没有设置 `data-dsc-color-scheme="light"`，浅色会错误沿用深色局部变量；现有主题同步和既有 Todo 浮层浅色规则均依赖同一标记，验证时需确认。
- 新增局部变量应与周边风格一致，若格式化导致大段无关差异，应撤回无关格式改动。

#### Verification

1. 执行 `git diff -- src/style.css`，确认只有第76–82行范围内的 Todo 规则变化，新局部变量、三条选择器和声明与上面完全一致。
2. 执行 `sed -n '76,105p' src/style.css`，确认后面的 `.dsc-todo-ring*`、`[data-dsc-todo-popover]`、scrollbar 和 reduced-motion 规则未改。
3. 执行 `git diff --numstat -- src/style.css`，预期仅 `src/style.css` 计入差异；对其它源码无改动。
4. 在更新 Changed Files Tracking 后记录本步为 `Step 1 Completed`，不要在本步提前宣称视觉验收通过。

---

### Step 2

- [x] **用现有构建刷新客户端发行入口，并确认产物只包含计划内差异。**

#### Target

- 手改目标：无；只运行现有构建器。
- 生成目标：`lib/client.js`，其 `CSS_TEXT` 内嵌第76–82行新样式及未变的其余 CSS。
- 不改：`scripts/build.mjs`、`package.json`、任何 Host 文件、其它 `lib/` 文件内容或版本号。

#### Current Behavior

`lib/client.js` 是仓库跟踪的发行入口，目前内嵌旧的透明 Todo 规则；只改 `src/style.css` 而不重建，实际加载的插件不会变化。

#### Change

在工作树根 `D:/code/ai/dsh-codex-style/dsh-codex-style` 执行：

```bash
npm run build
```

构建应退出0并打印 `Built @anthony/dsh-codex-style@0.7.0: ...`。不手改 `lib/client.js`，不提交、不安装。

#### Reason

现有构建链已经读取 Todo 源码与样式并验证生成脚本语法；复用它是让真实插件生效的最小、可复现方式。

#### Risk

- 构建会重写多个生成入口，可能因既有未提交改动或基线不一致带出无关差异；执行前先确认工作树状态，若出现范围外差异暂停并记录 Plan Adjustment。
- 构建只验证语法与拼装，不代表真实浏览器渲染或旧测试契约通过。

#### Verification

1. `git status --short` 与 `git diff --stat`：除本计划文件和 `src/style.css` 外，跟踪文件差异只允许 `lib/client.js`。
2. `git diff --check` 退出0。
3. 从 `lib/client.js` 检查生成 CSS：包含 `--dsc-todo-trigger-border: #efefef`、`--dsc-todo-trigger-text: #5d5d5d`、`margin: 0; padding: 8px 12px; border: 1px solid var(--dsc-todo-trigger-border)`、`border-radius: var(--cx-radius-full)`、`background: var(--cx-surface)`，且 Todo hover 不再有 `background: transparent`。
4. 确认生成 bundle 中 `Step`/`deriveTodoProgress`、`strokeDashoffset`、`TodoTaskPopover` 等未因本计划手改，构建未改其它跟踪文件。
5. 更新 Changed Files Tracking 与 `Step 2 Completed` 日志。

---

### Step 3

- [x] **完成真实几何、相邻流程、边界与既有测试分类验证，并记录实际结果。**

#### Target

- 无新增产品代码修改。
- 验证对象：真实 DSH 渲染中的 `.dsc-todo-dock`／`[data-dsc-todo-trigger]`／相邻输入区与浮层，及现有 Todo 定向测试。
- 只维护本计划文件的验证记录；如发现偏差，先记录 Plan Adjustment 等确认，不自行扩大源码范围。

#### Current Behavior

改动后的源码和生成包尚未经过本计划规定的真实渲染与回归验证。现有自动化测试仍将旧外观当作契约，预计两项定向用例会在与透明背景直接相关的旧断言处失败；其中浏览器用例会提前终止，其后半段交互断言不会运行。

#### Change

按下方 Verification Checklist 执行检查并记录命令、结果、截图观察和预期失败分类。不得通过修改测试、改回透明或修改范围外代码来追求全绿。

#### Reason

确认视觉和间距改动只作用于 Todo 入口，不破坏输入区、进度、浮层、主题及既有行为；同时如实保留用户限定范围导致的旧测试冲突。

#### Risk

- 浏览器 fixture 与真实 DSH 的字体、DPI、应用缩放、宿主间隙可能不同；38px高度由确定的CSS构成可严格检查，宽度以真实窗口的自然字体测量为准。本机无头探针实测约106.2px，参考归一化预览观测约108px，108px不能跨环境硬断言。
- 现有浏览器回归在旧背景断言处提前终止，故其后半段焦点、浮层、更新和滚条断言没有自动化结果；必须通过真实 DSH／独立浏览器诊断补齐对应人工证据，并明确哪些项目只有人工验证。
- 测试运行需要本机 DSH ASAR、Chromium 和 Playwright；环境缺失导致的跳过不等于通过。
- 截图或浏览器工具可能改变 hover 状态；必须先移开指针再比较静止态。

#### Verification

执行第5节全部项目，并在 Execution Log 中明确写明：哪些真实场景通过、两项预期失败的实际输出与失败断言位置、哪些浏览器后置断言因提前失败只能靠手工验证覆盖，以及是否有任何计划外失败或跳过。完成记录前不得标记本步完成，不输出最终完成声明。

---

## 4. Changed Files Tracking

以下为 Coding 与验证完成后的实际结果，不记录未修改文件：

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-23-codex-todo-capsule-implementation-plan.md` | Add | 建立并自检执行计划；回填实际修改范围、验证证据、预期旧测试失败及剩余人工验收项。 |
| `src/style.css` | Modify | 仅替换 Todo 专用规则：新增深浅主题局部变量、描边胶囊背景/边框/圆角、`margin:0`、`padding:8px 12px` 及保持底色的 hover；`4` 行新增、`3` 行删除。 |
| `lib/client.js` | Modify | 由 `npm run build` 生成；仅嵌入的 Todo 四条规则及非 CSS 内容核对结果符合计划，生成文件未手改。 |

验证没有修改任何既有测试文件；临时诊断副本已删除。`assets/tokens.css`、`assets/icons.json`、`src/todo.js`、`src/client.js`、`scripts/build.mjs`、安装脚本及其它 `lib/` 文件均无差异。

---

## 5. Verification Checklist

### 主流程验证

- [x] **生成包浅色静止态：** 从 `lib/client.js` 提取实际生成 CSS 后，在 Windows Chromium 1x 下渲染与原 React 标记一致的 Todo 入口。已确认背景 `rgb(255,255,255)`、1px `rgb(239,239,239)` 实线、全圆角、`box-shadow:none`、文字 `rgb(93,93,93)`；圆环仍为原 `12×12px`、`rgb(2,133,255)`、轨道16%透明度，未改 `src/todo.js` 或任何环规则。零进度环顶部现存微小亮点的旧表现不在用户限定的胶囊修改范围内。
- [x] **内部间距：** 实际测量按钮 `106.203125×38px`（中文 `第 1 / 4 步`、本机无头 Chromium），`padding:8px 12px`、`margin:0px`、`border-width:1px`、`border-radius:9999px`、`gap:6px`、字体 `13px/20px`、字重400。圆环 `12×12px`，圆环左边到按钮外框左边13px（1px边框+12px左padding），文字右边到按钮外框右边13px（12px右padding+1px边框），垂直居中。自然宽与归一化参考图108px的采集差异按计划保留，不为凑数改padding或写死宽度。
- [x] **外部间距：** 实际测量触发器顶边等于 dock 顶边、触发器底边到 dock 底边 `4px`；dock 高 `24px→42px`，按钮 `32px→38px`，不再由负 margin 越界。触发器在760px宽容器中水平居中。
- [x] **hover：** 实际悬停后文字 `rgb(93,93,93)→rgb(13,13,13)`；背景仍 `rgb(255,255,255)`、边框仍 `rgb(239,239,239)`，宽高、padding、gap、圆角与位置均不变。

### 关联流程验证

- [x] **浮层与交互：** 用临时诊断副本运行原浏览器真实 React 用例，仅把第一条旧深色透明背景期望从 `rgba(0,0,0,0)` 改为实际 `rgb(17,17,17)`，其余断言原样保留，结果1通过、0失败、0跳过。覆盖 portal、打开前后 dock 几何不变、新外框上方8px、跨缝、Tab/Shift+Tab、Escape回焦不重开、深浅切换、任务更新、滚条及减弱动效。原测试文件未改，临时副本已删除。
- [ ] **真实 DSH 相邻窗口：** 未将新生成包安装到用户日常 profile，也未在真实完整 DSH 窗口中人工目视 Goal、Queue、多行输入卡同时出现的最终效果；Windows 输入卡不被遮挡仍需用户实机验收。Todo 自身的打开不改变 dock 包围盒已由真实 React 夹具验证。
- [x] **主题：** 生成包实际计算样式：浅色背景白/边框 `#efefef`/文字 `#5d5d5d`；切到深色后背景 `rgb(17,17,17)`、边框 `rgba(255,255,255,0.08)`、文字 `rgba(255,255,255,0.7)`，几何不变；切回浅色已在真实 React 下游诊断中覆盖。深色为设计系统语义对应，不是原版像素实测。
- [x] **修改隔离：** 实际源码仅改三条旧规则为四条 Todo 专用规则；生成包仅对应嵌入式CSS变化，非CSS bundle逐字等同基线。Goal/Queue/普通按钮等没有选择器改动或 token 改动；Todo 图标与主题静态测试通过。未把既有环境中的其它组件失败当作本次通过。

### 边界情况验证

- [x] 无任务或任务清空时不渲染空胶囊；恢复任务、切换会话、卸载清理由原浏览器用例的后续断言覆盖并通过；临时诊断只放宽了初始深色背景期望。
- [ ] 多语言、两位数、其它系统字体、高DPI与应用缩放的宽度仅由无硬编码宽度、inline-flex自动尺寸和源码未改保证；只实测了本机1x Chromium 的中文 `106.2px` 与诊断中的英文标签行为，未做跨字体/高DPI矩阵人工测量。
- [x] 原浏览器用例的后续断言语境已验证窄窗280×380、30项长列表、长文本换行、滚动渐隐和底部减弱动效；没有新增浮层或任务算法。物理触控板、高DPI实机仍是未覆盖人工项。
- [x] `prefers-reduced-motion: reduce` 的现有旋转/进度规则未改；下游诊断已执行到相关断言并通过。生成包静态探针在带真实 `--dsc-todo-ring-target:100` 的零进度情形确认轨道色 `rgb(214,235,255)`、填充偏移100px。
- [x] `git diff --name-only` 仅为 `lib/client.js` 与 `src/style.css`；`src/todo.js` 零差异。定向测试中进度派生和同ID注册两项通过，证明纯样式改动未改步骤、完成比、语言、任务、ARIA或生命周期实现。

### Test

- [x] 使用现有环境运行定向命令并保存实际输出分类：

```bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
export DSC_PLAYWRIGHT_PATH="$(cygpath -m "$HOME")/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"
node --test --test-name-pattern='Todo' scripts/test-client.mjs scripts/test-theme.mjs scripts/test-icon-assets.mjs
```

**实际结果：4通过、1失败、0跳过，退出码1。**

- 通过：`Todo progress is derived from the current task snapshot`、`Todo registers a single same-id dock override and leaves Goal and Queue alone on disposal`、`Todo status icons use local currentColor artwork on the 16px grid`、`Todo surface and motion remain local to the task presentation`。
- 唯一失败：浏览器用例 `Todo portal preserves dock geometry, focus, updates and theme surfaces`，在 `scripts/test-client.mjs:11654` 的旧深色透明断言失败，实测 `rgb(17, 17, 17)`，旧期望 `rgba(0, 0, 0, 0)`。
- 自检原预测3通过2失败不准确：旧 CSS 正则位于父测试 `composer width axis and active row styles ship in the generated bundle`，名称不含 `Todo`，所以定向名称过滤不运行它。单独按该父测试名运行后确认其在 `scripts/test-theme.mjs:285` 的 `background: transparent` 正则处失败，退出码1，0通过1失败0跳过。
- 为区分旧断言与真实回归，在仓库内创建了临时诊断副本；只把浏览器用例第一条背景期望改成实测的 `rgb(17,17,17)`，其余断言完全原样，使用同一生成包运行。结果该“Todo portal preserves…”用例 **1通过、0失败、0跳过**，覆盖了原运行未到达的全部后续断言。临时副本随即删除，正式测试文件零改动；因此这证明后置交互未回归，但不把未改的正式套件描述成全绿。
- 没有新增自动化测试；原测试中对圆形线帽、新胶囊样式等没有新断言，这些由独立生成包 Chromium 探针记录实际值。

### Build

- [x] `npm run build` 退出0，输出 `Built @anthony/dsh-codex-style@0.7.0: client 1086265 bytes, navigation 260 bytes`；生成 `lib/client.js`；`git diff --check` 退出0；跟踪文件实际差异只包含 `src/style.css` 和 `lib/client.js`，计划文件为本次新增且无其它源码/测试/产物差异。
- [x] 从实际 `lib/client.js` 提取 `CSS_TEXT`：新深色默认变量、light 覆盖、胶囊规则、hover 底色全部存在；去掉7条旧/新 Todo 规则后，新旧嵌入CSS逐字一致；去除非CSS负载后，新旧bundle逐字一致。`src/style.css` 为4行新增、3行删除，`lib/client.js` 为1行替换的生成差异。

### Lint

- [x] 已核对 `package.json:25–28` 只有 `build` 和 `test`，没有独立 lint 脚本；记为不适用，不新增 ESLint、Stylelint、Prettier 或其它工具链，不以 `git diff --check` 冒充 lint。

### Typecheck

- [x] 已核对 `package.json` 没有独立 typecheck 脚本；记为不适用，不新增 TypeScript 或其它工具链。构建器内置脚本语法检查退出0，生成包已在真实 Chromium 与 DSH React 夹具中运行。

---

## Self-Review

### 需求覆盖

- 唯一手改产品源码是 `src/style.css:76–78` 的 Todo 入口规则，直接解决“透明文字入口改成目标描边胶囊”；`src/todo.js` 的文案、圆环、浮层、状态和行为均未列入修改。
- 间距方案同时覆盖胶囊内部盒模型、与 dock 的外边距、hover 不变性、窄窗自然宽度和浮层锚点二阶影响；没有把“表面调整”偷换成全局 token 或组件重构。
- 执行文档包含用户指定的 Implementation Plan、Goal、Current Understanding、Implementation Steps、Changed Files Tracking、Verification Checklist、Plan Adjustment 和 Execution Log；每一步都有 Target、Current Behavior、Change、Reason、Risk、Verification。

### 自检后修正

1. 用只读 Chromium 探针实测当前与候选 CSS 的实际 `getBoundingClientRect()` 和 computed style，确认旧入口确实 `32px` 高并越出24px高 dock 约2px；候选胶囊为 `38px` 高、dock `42px` 高、底部余4px，证明移除负 margin 是必要范围。
2. 修正宽度结论：同一候选 CSS 在本机 Windows Chromium 的中文标签下实测约 `106.2px`，参考归一化预览测得约108px；计划明确以38px高度与已确认间距为硬约束，不通过硬编码宽度或缩小已确认间距来凑预览像素。
3. 修正测试结论：改后不是“所有其它浏览器断言仍通过”，因为旧浏览器用例会在第一个背景断言失败并停止。自检时曾预期定向过滤会得到3通过、2失败；实际执行后发现的过滤器归属偏差及修正见 Plan Adjustment 与 Execution Log。

自检当时只改本计划文档；产品源码、测试、生成产物、依赖和用户 profile 均未改变，当时尚未开始 Coding。后续实际执行结果如下。

---

## Plan Adjustment

### 验证预测修正，不改变实现范围

- **原计划：** Todo 名称过滤的定向回归预计3项通过、2项失败，其中包含 `Todo surface and motion remain local to the task presentation` 的透明断言失败。
- **新发现：** 实际定向命令为4通过、1失败、0跳过。旧透明 CSS 正则实际位于父测试 `composer width axis and active row styles ship in the generated bundle`，父名称不含 `Todo`，名称过滤不选中它；该测试单独运行时确在 `scripts/test-theme.mjs:285` 失败。`Todo surface and motion remain local to the task presentation` 实际通过，因为其断言只检查旧浮层颜色、圆环、动效和 reduced-motion，不含触发器透明背景。
- **为什么需要调整：** 原预测错误地归属了测试名称，且“定向过滤”不等于运行全部含 Todo 断言的父测试。产品实现、目标CSS和文件范围完全不变，不需要新增或修改任何源码/测试文件。
- **新增修改范围：** 无。仅按真实命令结果修正验证记录；不把失败数量用作产品代码绿色通过声明。

后续若出现需要改 `src/style.css` 以外手写源码或测试、实际重叠需改宿主/token/浮层定位、参考证据与指定值无法解释、或构建带出非 Todo 差异，仍须停止并等待确认。

## Execution Log

计划创建与只读自检完成后，用户明确进入 Coding Execution。以下记录最终实际结果。

### Step 1 Completed

- **Modified：** `src/style.css`。
- **Changes：** 原第76–78行三条透明 Todo 入口规则替换为计划给出的四条规则：dock 增加深色默认局部变量；light 主题覆盖 `#efefef` 边框和 `#5d5d5d` 文字；触发器增加 `box-sizing:border-box`、`margin:0`、`padding:8px 12px`、1px 实线边框、全圆角、语义 surface 背景及局部文字颜色；hover 保持胶囊背景。保留原 `gap:6px`、字体、等宽数字、nowrap、cursor 和 dock 淡入。
- **Reason：** 将透明文字入口改为参考图描边胶囊，并落实确认的盒模型和间距。
- **Verification：** `git diff -- src/style.css` 只显示上述三条规则替换；`git diff --numstat -- src/style.css` 为 `4 新增、3 删除`；`sed` 核对圆环、popover、滚动条、动效和 reduced-motion 全部原样。

### Step 2 Completed

- **Modified：** `lib/client.js`（现有构建生成，不手改）。
- **Changes：** `npm run build` 将 `src/style.css` 拼入 `CSS_TEXT`。从新旧 bundle 提取并比较：只移除批准替换的7条旧/新 Todo 规则后，其余嵌入 CSS 逐字相同；把 `CSS_TEXT` 负载替换为占位后，新旧非 CSS bundle 逐字相同。
- **Reason：** 发行入口必须与源码同步，使实际加载的插件使用新胶囊。
- **Verification：** 退出码0，输出 `Built @anthony/dsh-codex-style@0.7.0: client 1086265 bytes, navigation 260 bytes`；bundle 含 light 覆盖、1px边框、圆角和 hover 新背景；`git diff --check` 退出0；跟踪文件的代码/产物差异只有 `src/style.css`（4增3删）和 `lib/client.js`（1行替换）。

### Step 3 Completed

- **Modified：** 产品/测试/生成物无新增改动；只更新本计划文档记录。验证中的临时诊断副本和基线比较副本均已删除，最终 `git status` 只有计划文件、`src/style.css`、`lib/client.js`。
- **Changes：** 从实际生成 bundle 提取 CSS 做 Windows Chromium 探针；用真实生成包和 DSH React 夹具运行原浏览器交互用例；运行正式定向测试、独立主题父测试和完整套件；记录旧断言失败、实际几何和未做真机验收的边界。
- **Reason：** 证明胶囊确实进入发行包、间距/主题/hover数值正确，且旧测试失败是已知透明背景契约而非新交互回归；不修改测试扩大到用户排除的范围。

**Verification — 生成包实际渲染：**

- Windows Chrome、无头 Chromium、1x、760px 视口，页面只加载从 `lib/client.js` 提取的完整实际 `CSS_TEXT`；DOM 保持原 Todo 类名、12×12环和中文标签。结果为只读渲染探针证据，不冒充完整 DSH 窗口验收。
- 浅色静止：按钮 `106.203125×38px`，位置 `x=326.890625,y=100`；dock 高 `42px`、顶边 `y=100`、底边 `y=142`；按钮顶边到dock顶边 `0px`、按钮底边到dock底边 `4px`。`padding:8px 12px`、`margin:0px`、`gap:6px`、边框 `1px solid rgb(239,239,239)`、`border-radius:9999px`、背景 `rgb(255,255,255)`、文字 `rgb(93,93,93)`、阴影 `none`、字体13px/20px/400。
- 环：`12×12px`、颜色 `rgb(2,133,255)`、轨道透明度0.16、填充偏移100px；位于按钮 `x=339.890625,y=113`，距外框左边13px（1px边框+12px padding），垂直居中。16%合成白底轨道主像素 `rgb(214,235,255)`，与参考吻合。源码未改环；探针中看到零进度旧填充线帽的极小亮点，属于明确排除项。
- 文字 span：`62.203125×20px`，`x=357.890625,y=109`；环右边到文字左边6px；文字右推进边到内右侧12px，加1px边框右边距13px。按钮总宽由内容自然得到106.203125px；参考归一化预览108px不写成固定宽度。
- 浅色 hover：文字 `rgb(93,93,93)→rgb(13,13,13)`，背景/边框/阴影/宽高/位置/padding/gap全部不变；不会回到透明。
- 深色静态：同一几何；背景 `rgb(17,17,17)`、边框 `rgba(255,255,255,0.08)`、文字 `rgba(255,255,255,0.7)`、环不变。未把无参考图的深色说成原版像素实测。
- 实际保存并查看了静止截图；初版探针曾因省略原组件的 `--dsc-todo-ring-target` 变量导致填充不隐藏，那是探针 DOM 不完整，不是产品问题；按原组件变量复测得到正确轨道像素。该探针文件只在系统临时目录，不属于交付物。

**Verification — 测试与回归：**

- **正式定向命令：** `node --test --test-name-pattern='Todo' scripts/test-client.mjs scripts/test-theme.mjs scripts/test-icon-assets.mjs` → 4通过、1失败、0跳过、退出码1。失败位于未修改浏览器用例 `scripts/test-client.mjs:11654` 的旧透明断言，actual `rgb(17, 17, 17)`、expected `rgba(0, 0, 0, 0)`。其它4项通过。
- **旧主题契约单独确认：** `node --test --test-name-pattern='composer width axis and active row styles ship in the generated bundle' scripts/test-theme.mjs` → 0通过、1失败、0跳过、退出码1；失败位置 `scripts/test-theme.mjs:285`，正则要求触发器 `background: transparent`。这正是第二个预期旧契约失败，只是不被 `Todo` 名称过滤选中；实际归类见 Plan Adjustment。
- **真实生成包交互诊断：** 临时复制未修改的 `scripts/test-client.mjs`，只把第一条背景期望改成新实测 `rgb(17,17,17)`，其余断言零改动；使用同一新 bundle 和真实 DSH React/Chromium 运行该 Todo 浏览器用例 → 1通过、0失败、0跳过。说明旧背景断言之后的 portal、dock几何不因打开而变、上方8px、跨缝、键盘Tab/Escape、主题切换、任务更新、窄窗长列表、滚条、减少动态效果、会话隔离、清空与卸载等原断言均未回归。临时文件删除，未改正式测试。
- **完整套件：** 首轮有并发浏览器探针，结果为761 tests、704 pass、54 fail、3 skipped；在没有其它新启动浏览器探针时重新完整运行 `npm test`，结果同为 **761项、704通过、54失败、3跳过、0取消，duration 475494.4609ms**。退出码为非零。这2项为上述与本次有意改外观直接相关的旧契约失败；其余52项不是本次绿色证据，分布在 host版本、其它UI/流式/窗口等既有范围。抽样 `Codex queue stays aligned to the current composer in both layouts and themes` 与 `composer context reserves the active main composer clearance` 在独立未修改HEAD基线副本中同样失败（各2失败、0通过），故至少这两项不是本补丁造成；未声称对全部52项逐一做完整基线二分。3项跳过是因为未设置 `DSC_BASE`，不计通过。未修改、屏蔽或顺手修复这些无关测试。
- **源码/产物完整性：** `git diff --check`退出0；`git diff --name-only`仅 `lib/client.js`、`src/style.css`；`git status --short`额外只有本计划文件。没有修改 `src/todo.js`、共享 token、图标、其它组件、测试、依赖或版本。
- **Lint：** 不适用；无脚本，不新增工具。
- **Typecheck：** 不适用；无脚本，不新增工具；构建器内置语法解析和实际 Chromium/DSH React 执行已通过。

**Remaining Verification：** 未安装到用户日常 DSH profile；真实完整 DSH 窗口的最终人工目视、Goal/Queue/多行输入同屏及高DPI/触控板场景留用户实机验收。它们不阻止交付已批准的最小样式改动，但不能标为已实测通过。
