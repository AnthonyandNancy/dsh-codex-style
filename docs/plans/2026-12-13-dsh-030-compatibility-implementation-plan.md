# Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Feature:** DSH 0.3 兼容性修复：侧栏/rail、摘要子智能体、Remote 文件操作与 slot DOM

**Baseline:** `codex-performance-followup @ 1b85640`，工作树在计划创建前干净；本机可审计宿主为 DSH `0.3.0-rc.1`（commit `644b8bfa…`）。本计划不把 rc.1 的静态合同称为正式 `0.3.0` 的实机验证。

**Goal:** 在保持宿主数据所有权和插件现有交互的前提下，修复当前 DSH 0.3 宿主暴露的启动依赖、文件 Remote、摘要 composer、slot 包装层和浏览器夹具兼容问题。

**Architecture:** 继续复用 DSH 的 `sessions`、`workspaces`、`uiWorkspace`、公开 slots、`modelDirectories` 和宿主 layout；插件只在自己的注册入口声明缺失的 `uiSession.sessionStatus`，并在局部文件动作处探测 `desktopFiles.open`。DOM 适配只穿透已确认的 `data-slot-factory`、`data-slot-item`、`data-slot-children` 包装，真实 0.3 fixture 负责验证 renderer、metadata 和 React 合同。

**Tech Stack:** Node.js `>=20`、CommonJS client bundle、Cordis/Typert Remote、React `createElement`、CSS、Node `node:test`、Playwright/Chromium、ASAR 读取。

## Global Constraints

- 只修改本计划列出的文件；执行中发现额外生产文件、接口合同或支持版本范围时，先更新本计划的 `Plan Adjustment`，暂停并等待确认。
- 本次执行不修改 DSH 安装包、宿主源码、profile、锁文件、依赖版本或 `engines.dsh`；不执行安装、发布、推送或合并。
- 宿主证据来自 DSH `0.3.0-rc.1`；在没有正式 `0.3.0` 包和签名证据前，不宣称正式 `0.3.0` 已验证，也不把 rc.1 的 hash 无条件推广到未来版本。
- `lib/client.js` 只能通过 `npm run build` 生成，禁止手工编辑；源码、测试和生成产物必须保持同步。
- 保持现有代码风格、宿主动作参数、权限边界、原生菜单优先级、会话真实 ID、React children 合同和 plugin owner metadata。
- 不修改现有 `@keyframes`、`animation-*`、`transition-*`、动画时长、缓动、迭代次数、填充模式或 `prefers-reduced-motion` 分支；本次 CSS 只能增加已确认 wrapper 的匹配路径。
- 不把 `HocShare.children: ReactNode` 改成 `h(children)`；不全量迁移浏览器端 package root `require`；不重写导航数据模型、侧栏几何、queue/todo 状态或宿主 renderer。
- 文件打开能力是局部可选能力；`desktopFiles` 缺失或拒绝时只禁用对应文件动作，不阻塞侧栏、技能页或整个插件 scope。
- 每个实现步骤遵循 Red → Green：先补能暴露旧行为的测试，再做最小源码修改，再运行该步骤的定向验证。
- 当前 `package.json` 没有独立 lint 或 typecheck script；执行阶段记录 `node --check`、`git diff --check` 和现有测试结果，不新增工具链。
- 任何会写 profile 或安装数据的现有测试都不作为本次默认验证命令；`scripts/test-install.mjs` 与 `scripts/test-image-annotations-host.mjs` 单独列为不运行项。

---

## 1. Goal

### 本次修改目标

1. 让共享 client scope 在 DSH 0.3 中正确声明并读取 `uiSession.sessionStatus`，恢复 `sidebar.workspaces` 与 `shell.overlay` 注册，使项目栏和最左 rail 同时可用。
2. 让摘要子智能体标题优先使用创建时的 `catalog.label`（工具参数 `description` 的持久化值），同时保持真实 session ID 用于 key、头像、DOM 标识和导航。
3. 将项目 reveal、技能文件打开和技能文件资源管理器定位从 `session.openWorkspacePath` 迁移到 `desktopFiles.open`，保留能力探测、权限错误、旧宿主回退和原生菜单优先级。
4. 适配 DSH 0.3 的 factory/list/HOC 透明包装：恢复摘要主 composer 定位、Composer context 圆环和统计目标，并修正正文/顶部主 content 的精确 CSS 直接子级链。
5. 建立专用的 DSH 0.3 ASAR/真实 module/renderer 测试夹具，使浏览器回归不再依赖旧 `vendor-*` 资源、旧 module table 或旧 bundle marker。
6. 在新宿主签名经过实际解析后更新 Windows 外观版本门禁和签名测试；未知版本继续不接管侵入式外观。

### 不包含

- 不修改 DSH 宿主源码、ASAR、profile、Remote 权限策略或安装器。
- 不重写侧栏/rail 几何、`src/navigation.js` 的历史模型、workspace/session 数据模型、queue/todo 的数据流或通知协议。
- 不把所有后代查询放宽成任意 descendant，不删除嵌入会话过滤，不用 session ID 拼接 CSS selector。
- 不把 HOC children 变成组件类型，不迁移 package root `require`，不改 theme/responsive hook 使用（本插件没有读取这些 hook）。
- 不把 directory picker 的 host Factory roster 改回插件自定义 UI；只做真实 0.3 workspace picker smoke 验证。
- 不把本机 rc.1 的签名结果描述为正式 0.3.0 Electron 实机验收。

### 成功标准

- 共享 scope 在真实 0.3 fixture 中进入 ACTIVE，无 `cannot get property "uiSession.sessionStatus" without inject`；`sidebar.workspaces`、`shell.overlay` 和 `data-dsc-frame` 均存在。
- 项目/会话选择、排序、拖拽、置顶、归档/撤销、搜索、新聊天、目录选择、More/第三方入口、折叠/展开和前进/后退回归通过。
- 摘要概览和详情使用 label → name → ID 回退；重复或空白 label 不改变 ID 导航、React key、头像和来源跳转。
- `desktopFiles.open({ path, action: 'reveal' })` 参数准确；新能力缺失、权限拒绝和旧宿主回退都只影响文件动作。
- 真实 0.3 DOM 中 `[data-slot]`、`[data-slot-factory]`、`[data-slot-item]`、`[data-slot-children]`、`data-plugin` 和 `DocumentStyles` metadata 被验证；Composer、摘要输入框、正文和 header 样式均命中正确实体节点。
- 受影响表面的动画声明、computed animation/transition 合同与减少动效行为和当前基线一致；运行时帧时间、长任务和 observer 回调不劣于基线，未通过该门禁不得声称动画性能未退化。
- `npm run build`、定向安全测试、完整安全回归和 `git diff --check` 通过；无独立 lint/typecheck 命令被虚构或声称执行。

---

## 2. Current Understanding

### 2.1 侧栏和最左 rail 的启动链

`src/client.js:2924` 的共享 `ctx.inject` 当前声明 `sessions`、`uiSession`、`workspaces`、`uiWorkspace`、`layout`、`shortcuts`、`remote`、`locale`、`pluginNavigation`、`modules`，漏掉独立的 `uiSession.sessionStatus`。`src/chrome.js:664-672` 创建 completion tracker 后立即启动；`src/client.js:1283` 读取 `getSnapshot()`，`:1311` 把 service 放进 subscribe 列表。DSH 0.3 只注入 `uiSession` 时会同步抛 `cannot get property "uiSession.sessionStatus" without inject`，失败发生在 `sidebar.workspaces` 注册之前，因此同一 callback 后面的 `shell.overlay` 也不注册。

`src/client.js:2961-2962` 是两个注册点；`src/chrome.js:717-718` 的 sidebar column 推导和 `:978-990` 的 frame/overlay 推导已经用当前 rc.1 DOM 结构复核成立，不因透明包装层修改。通知 child scope `src/client.js:2957-2959` 会从已注入的父 scope 继承 status service；先用测试验证继承，不预先扩大生产改动。

### 2.2 摘要子智能体数据流和 composer seat

子智能体工具的 `description` 在 DSH 0.3 中写入 catalog `label`；本地 `src/session-summary.js:656-676` 唯一选择标题的位置目前使用 `name → label → id`，应调整为 `label → name → id`。`row.id` 仍用于 key、头像、`data-dsc-summary-agent-id`、地址和会话打开参数。

`src/session-summary.js:933-940` 从 header slot root 的 `main.children` 中找 `[data-conversation-content]`；DSH 0.3 的 `renderFactorySlot('conversation.content')` 会插入 `[data-slot-factory="conversation.content"]`，所以直接子节点查询必然返回空，连带影响 `summaryEditableComposer`、`createOutput`、`sourceHandoff` 和 focus。

### 2.3 Remote 文件操作

`src/client.js:1928-1935`、`:2404-2410` 和 `src/skills.js:288-294` 仍调用 `ctx.remote.session.openWorkspacePath`。升级合同把它迁移到全局 `desktopFiles.open`，请求仍为 `{ path, action?: 'reveal', application?: string }`，结果不变。`src/client.js:2265-2267` 的 native/context menu 优先路径和 `src/skills.js:284-286` 的 `sidebarRight.openResource` 分支保留。

### 2.4 0.3 slot 包装和 CSS

renderer 的 single outlet 是 `[data-slot="..."]` + `display: contents`；HOC layer 可能增加 `[data-slot-children]`；list winner 每项增加 `[data-slot-item]` + `display: contents`；factory content 增加 `[data-slot-factory]`。因此 `src/composer-context.js:134-201,286-289` 的 parent/next/direct-child/last-child 假设会 fail-closed，`release()` 隐藏插件 trigger；`src/style.css:267-294` 有对应 direct-child 选择器。`src/body.css:316-338`、`src/header.css:82-85` 的 active → content 直接链会被 factory root 打断。只针对已知 wrapper 做穿透，不改成宽泛后代选择。

### 2.5 真实测试和 Windows 门禁

`src/client.js:8-9`、`src/chrome.js:2003-2004`、`src/host-windows.css` 和 `scripts/test-host-signatures.mjs:107-137` 仍锁定 `0.2.2-rc.5` 及旧 CSS hash。当前 ASAR 仅有 `index-*.js/css`，没有旧 `vendor-*`；真实 renderer 需要保留 package owner、真实 React/ReactDOM、module registrations、metadata 和 `DocumentStyles`，并用语义 DOM 属性断言，不锁定无意义的 CSS hash。

---

## 3. Implementation Steps

### Step 0 — 固化原有样式和动画静态基线

#### Target

- Add: `scripts/test-animation-parity.mjs`
- Add: `scripts/test-visual-parity.mjs`
- Modify: `scripts/test-theme.mjs`
- Modify: `docs/plans/2026-12-13-dsh-030-compatibility-implementation-plan.md`

#### Current Behavior

当前计划有功能和 DOM 合同回归，但没有把 CSS 动画声明、减少动效分支和现有主题行为保存成基线。旧浏览器 fixture 依赖已退役的 vendor 资源，暂不能用于真实 DOM、视觉或帧性能基线；这些运行时基线必须等 Step 1 建好真实宿主 fixture 后、任何生产源码修改前采集。

#### Change

1. 在当前 HEAD `1b85640` 固化静态 CSS 契约：所有 `@keyframes` 名称/正文、`animation-*`/`transition-*` 声明、时长、缓动、迭代/填充模式、`prefers-reduced-motion` 分支，以及 `scripts/test-theme.mjs` 当前 light/dark/system 行为断言。
2. Step 1 完成后、Step 2 及任何其他生产源码修改之前，在真实 fixture 记录运行时表面契约、浅/深主题截图、动画帧指标和 observer 回调数：
   - 运行时表面契约：`[data-dsc-frame]`、`[data-dsc-sidebar-column]`、`[data-conversation-content]`、`[data-composer-card]`、`[data-composer-dock]` 和 `[data-dsc-summary-agent-id]` 中实际存在节点的 computed `animationName`、duration、timing function、transition property/duration/timing function、可见性和尺寸。
   - 动画帧指标：同一浏览器配置下每个表面 2 秒采样的 RAF 间隔 p50/p95/max、`PerformanceObserver` 可见 long-task 数量/总时长、`document.getAnimations()` 的 active 数量。
   - 观察开销：fixture 在插件启动前包装 `MutationObserver`/`ResizeObserver` callback 计数，记录侧栏展开、摘要 composer focus、Composer popup resize 和主题切换四个流程的回调总数。
   - 视觉基线：冻结 sessions/workspaces/status、时间、动画进度和文本输入，在相同视口分别截取浅色/深色的侧栏+rail、摘要、Composer、正文/header 和 Windows surface；只允许计划中声明的 label 文案差异。
3. 将 `scripts/test-animation-parity.mjs` 提供的纯函数契约用于静态和运行时比较：

```js
captureCssAnimationContract(cssText) -> {
  keyframes, animationDeclarations, transitionDeclarations, reducedMotionRules
}
compareRuntimeAnimationContract(before, after) -> { equal, differences }
comparePerformanceBaseline(before, after, { tolerance: 0.05 }) -> {
  passed, regressions, improvements
}
```

4. `scripts/test-visual-parity.mjs` 只负责固定 fixture 的截图裁剪、像素/结构差异阈值和差异文件输出；临时图片放在测试输出目录，不提交到仓库。比较必须使用同一 ASAR、同一浏览器 executable、同一视口和同一冻结交互脚本。
5. 将静态和运行时基线摘要写入本计划执行日志；如果 Step 1 之后仍无法启动真实 renderer，则暂停，不以旧 mock 或手工截图替代真实视觉证据。

#### Reason

用户要求更新插件后功能、界面、样式和动画回到原有行为，并且动画性能至少不退化。基线和明确预算是作出这项保证所需的证据。

#### Risk

浏览器帧时间受机器负载影响；因此性能门禁只在相同环境比较，并使用 5% 容差。若基线缺失、环境不同或指标采样不足，结果只能标记为未验证，不能用主观视觉判断替代。

#### Verification

- Red：先对当前 HEAD 运行静态契约采集，确认报告已有 `@keyframes` 和动画/过渡声明；Step 1 后、生产源码改动前再采集真实 runtime 基线。
- Green：Step 2–6 完成后复测；要求所有动画/过渡声明和减少动效分支完全相等，关键表面的 computed 合同相等，且 `after.p95 <= before.p95 * 1.05`、long-task 总量不增加、observer callback 总量不增加。低于基线的帧时间或回调计数记录为性能改善。
- 视觉绿门禁：只有取得旧版与修复版同一冻结 fixture 的浅/深色关键表面比较，才能声称“回到插件原有界面/样式”；若旧版 ASAR 或可靠基线不可用，明确标记该项未验证，不用静态源码推断代替。
- 任一比较失败都阻止“动画不变/更优”和“需求已完美解决”的结论，并进入 `Plan Adjustment` 或继续修复。

### Step 1 — 建立真实 DSH 0.3 宿主 fixture

#### Target

- Add: `scripts/fixtures/dsh03-host.mjs`
- Modify: `scripts/test-client.mjs`
- Modify: `scripts/test-body-reasoning.mjs`
- Modify: `scripts/test-body-work-steps.mjs`
- Modify: `scripts/fixtures/body-markdown-fixture.mjs`
- Test-only reference: `scripts/test-body-markdown.mjs` 保持调用方式不变

Step 1 是运行时基线的前置设施；完成 Step 1 后先执行 Step 0 的运行时采集，再允许进入 Step 2–6 的生产源码修改。

#### Current Behavior

浏览器 fixture 在多个位置寻找 `vendor-*.js/css`、旧 React module table 和 `return module.exports}});` marker。当前 DSH ASAR 只有 hashed `index-*.js/css`，因此测试可能在业务断言前失败，或退回手造 React/DOM 环境，无法证明 0.3 renderer 合同。

#### Change

1. 先在 fixture 测试中增加语义合同断言：真实页面必须出现 `[data-slot]` display-contents anchor、list 项 `[data-slot-item][data-plugin]`、HOC 内容 `[data-slot-children]`、factory `[data-slot-factory]` 和带 `data-plugin`/`data-path` 的 `DocumentStyles` style。
2. 新 fixture 只实现 ASAR 读取、真实 registrations/chunks 加载和测试路由；ASAR 数据偏移固定为 `8 + headerSize`：

```js
const headerSize = head.readUInt32LE(4);
const headerBytes = Buffer.alloc(headerSize);
fs.readSync(fd, headerBytes, 0, headerSize, 8);
const header = JSON.parse(headerBytes.subarray(8, 8 + headerBytes.readUInt32LE(4)).toString('utf8'));
const dataOffset = 8 + headerSize;
```

3. 从 `@deepseek-ai/dsh-client-ui-react` 加载真实 React/ReactDOM chunks；递归执行 `window.__ModuleLoader__.load` registration 的 `deps`，不以 stub 替换 React。
4. 通过真实 `@deepseek-ai/dsh-client-modules/client` materialize modules、renderer、slots 和 metadata；registration 保留真实 package id，使 `data-plugin` 与 `DocumentStyles` owner 合同可验证。
5. 替换 `test-client.mjs`、`test-body-reasoning.mjs`、`test-body-work-steps.mjs` 和 `body-markdown-fixture.mjs` 中的旧 asset/marker 启动路径；`test-body-markdown.mjs` 只继续调用 fixture，不改业务测试入口。

#### Reason

所有后续行为修复都依赖真实 0.3 的 service、slot 和 React 结构。先修 fixture 才能避免用旧 mock 判断兼容性。

#### Risk

真实 module graph 可能暴露 package owner、chunk 依赖或 metadata 初始化的额外错误。若必须修改未列出的宿主适配文件，停止并写入 `Plan Adjustment`，不在本步骤自行扩展。

#### Verification

- Red：旧 fixture 在当前 ASAR 上无法满足 vendor/marker 或语义属性断言。
- Green：设置 `DSH_ASAR`、Playwright module 和 Chromium 后，以下四组测试至少进入业务断言，且语义属性断言通过：

```powershell
$env:DSH_ASAR = 'D:\Program Files\DeepSeekHarness\resources\app.asar'
$env:CODEX_PLAYWRIGHT_MODULE = 'C:\Users\guojl\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules\playwright'
$env:DSH_BROWSER_EXECUTABLE = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node --test --test-name-pattern='running reasoning|work steps|real Markdown|native conversation cards' scripts/test-body-reasoning.mjs scripts/test-body-work-steps.mjs scripts/test-body-markdown.mjs scripts/test-client.mjs
```

完成上述 fixture 改造后，必须先运行 Step 0 的真实运行时/视觉基线采集并把结果写入 Execution Log；基线采集失败时暂停，不进入生产源码修改。

### Step 2 — 修复共享 `uiSession.sessionStatus` 注入并回归导航

#### Target

- Modify: `src/client.js:2924`
- Test: `scripts/test-client.mjs`
- Test: `scripts/test-navigation.mjs`
- Generated: `lib/client.js`

#### Current Behavior

共享 scope 启动 completion tracker 时读取未声明的 `uiSession.sessionStatus`，导致 `sidebar.workspaces` 和后续 `shell.overlay` callback 失败。宿主原生 workspace 数据服务没有被证明损坏，故不修改 `src/chrome.js` 几何探针或导航 controller。

#### Change

把共享依赖数组从：

```js
['sessions', 'uiSession', 'workspaces', 'uiWorkspace', 'layout', 'shortcuts', 'remote', 'locale', 'pluginNavigation', 'modules']
```

改为保留原有顺序并加入：

```js
'uiSession.sessionStatus'
```

同时在测试 fixture 中验证通知 child scope 只声明 `uiSession` 时可以继承父 scope 的 status service；只有该行为在真实 0.3 fixture 失败时才进入 `Plan Adjustment`，不预先修改 `src/notifications.js`。

#### Reason

DSH 0.3 将旧版 `uiSession.sessionStatus` 普通字段拆成独立 Cordis service；这是项目栏和最左 rail 同时失效的确定根因。显式声明依赖符合宿主 workspace 的公开注入合同。

#### Risk

旧宿主可能没有独立 service。执行时必须覆盖 service 晚到、scope 卸载和旧宿主回退；不得用空 Map、`ctx.get` 绕过 Cordis 依赖或吞掉 effect 异常。

#### Verification

- Red：用只注入 `uiSession` 的 Cordis probe 复现 `cannot get property "uiSession.sessionStatus" without inject`，并确认旧共享注册无法产生两个 slot entry。
- Green：构建后真实 fixture 断言共享 fiber ACTIVE、`slots.entriesOfSlot('sidebar.workspaces')` 和 `slots.entriesOfSlot('shell.overlay')` 都有插件 entry，`data-dsc-frame`/`data-dsc-sidebar-column` 出现。
- 运行项目/会话选择、排序、拖拽、置顶、归档/撤销、搜索、新聊天、目录选择、More、第三方入口和前进/后退回归；确认 sidebar anchor 的父级仍是实体 column、shell overlay 父级仍是 frame。

### Step 3 — 迁移 desktop files Remote

#### Target

- Modify: `src/client.js:1928-1935,2265-2267,2404-2410`
- Modify: `src/skills.js:284-294,334-335`
- Test: `scripts/test-client.mjs`
- Test: `scripts/test-skills.mjs`
- Generated: `lib/client.js`

#### Current Behavior

项目 hover/reveal、旧 reveal 分支和技能详情的打开/显示菜单调用 `ctx.remote.session.openWorkspacePath`。新宿主的公开合同是全局 `desktopFiles.open`；旧调用可能不存在，但文件能力缺失不应阻塞整个 sidebar 或 skills scope。

#### Change

1. 在独立的局部能力路径中优先取得 `remote.desktopFiles.open`，调用参数固定为：

```js
await desktopFiles.open({ path, action: 'reveal' });
```

2. 能力探测顺序为新全局 endpoint `desktopFiles/open` → 旧宿主 `session.openWorkspacePath`；两者都不可用时隐藏/禁用文件动作，但保留 workspace tree、skill detail、`sidebarRight.openResource` 和原生 context menu。
3. 通过现有 RemoteAccess capability pattern 做调用前检查；不得使用资源级 `source(kind, id, action)` 伪造全局 `desktopFiles/open`，不得修改 profile grants。
4. 保留 `uiWorkspace`/contextMenus 优先链、`application` 参数透传、错误回显和旧宿主回退。

#### Reason

这是 DSH 0.3 的明确 API 迁移，参数/结果合同保持不变。能力是局部动作，不能升级为全局必需依赖。

#### Risk

新 Remote namespace 的注入时机和非 owner 权限可能不同；如果把 `remote.desktopFiles` 作为共享 scope 必需注入，会重新造成侧栏级联失败。所有调用必须在局部 menu/action 边界完成探测。

#### Verification

- Red：mock 只有 `session.openWorkspacePath` 或只有 `desktopFiles.open`，旧实现在对应场景无法调用正确 API。
- Green：`test-client.mjs` 和 `test-skills.mjs` 断言新 API 收到精确 `{ path, action: 'reveal' }`，旧宿主回退仍调用旧 API；缺少能力时 sidebar/skills 正常渲染，点击只显示现有失败/禁用行为。
- 真实 0.3 浏览器回归项目 reveal、技能“打开”和“在文件资源管理器中显示”，并验证权限拒绝只影响动作。

### Step 4 — 修复摘要标题和 factory 包装后的 composer

#### Target

- Modify: `src/session-summary.js:656-676,933-940`
- Modify: `scripts/test-client.mjs:1271-1315,8034-8035,8361-8403`
- Generated: `lib/client.js`

#### Current Behavior

标题当前选择 `entry.name → entry.label → id`，导致创建描述不能优先展示。摘要 fixture 把 `[data-conversation-content]` 作为 main root 直接子节点；真实 0.3 把它包在 `data-slot-factory="conversation.content"` 下，使 composer seat 为空，输出创建和 source handoff 失效。

#### Change

1. 标题回退改为：

```js
title: [entry.label, entry.name, id].find(summaryText)
```

2. `summaryComposerSeat` 保留 header marker 的 main root 定位，在后代中读取并按属性过滤：

```js
const content = [...(main?.querySelectorAll('[data-conversation-content]') ?? [])].find(node =>
  node.getAttribute('data-conversation-variant') === 'main' &&
  node.getAttribute('data-conversation-session') === sessionId);
const scroll = content?.querySelector('[data-conversation-scroll]');
return [...(scroll?.children ?? [])].find(node => node.matches('[data-composer-seat]')) ?? null;
```

不把 session ID 拼进 selector，不选 embedded 或其他会话 content。
3. fixture 在 `data-slot-factory="conversation.content"` 下放置 main content，并增加 nested/non-main/wrong-session content，保持 `useSummaryComposer` 的现有 MutationObserver。

#### Reason

`description` 已由宿主持久化为 catalog label；factory root 是 0.3 renderer 的确定包装。显示字段和身份字段必须继续分离。

#### Risk

后代查询若缺少 variant/session 过滤会命中嵌套会话，导致错误 draft/focus；title 顺序若改变 ID 链会破坏导航。测试必须同时覆盖展示和身份。

#### Verification

- Red：旧 selector 在 factory wrapper fixture 中返回 null；旧标题测试在 `label` 与 `name` 冲突时得到错误值。
- Green：覆盖 label、空白 label、缺失 label、name、ID fallback；验证概览/详情一致、React key/头像/`data-dsc-summary-agent-id`/打开参数仍为 ID。
- 运行 `summary keeps source navigation and action feedback scoped`，确认 create output 保留 draft、focus composer，sources 能把输入焦点带回正确 main session。

### Step 5 — 适配 Composer、正文和 header 的已知 slot wrapper

#### Target

- Modify: `src/composer-context.js:134-201,286-289`
- Modify: `src/style.css:249,267-294`
- Modify: `src/body.css:316-338`
- Modify: `src/header.css:82-85`
- Test: `scripts/test-client.mjs`
- Test: `scripts/test-body-reasoning.mjs`
- Test: `scripts/test-body-work-steps.mjs`
- Generated: `lib/client.js`

#### Current Behavior

Composer layout/targets/empty/last-child 检查把 trigger、card、right、model slot、stats 和 dock 当作直接父子节点；0.3 的 `[data-slot-item]`、`[data-slot-children]` 会使它们 fail-closed，插件 trigger 被隐藏。相关 CSS 的 `>` 和 `:has(> ...)` 也只匹配旧直系结构。正文和 header CSS 在 active 与 content 之间缺少 factory root。

#### Change

1. 在 JS 中增加只穿透已知透明 wrapper 的定位逻辑：
   - 通过最近的公开 `[data-slot="..."]` 和命名 `data-composer-*` 节点定位，不依赖固定层数。
   - `root`/`dock`/`outlet` 查询允许 `[data-slot-item]`、`[data-slot-children]` 作为透明层；未知第三方节点继续 fail-closed。
   - 空 dock、统计节点直接归属、`right.lastChild === trigger` 等判断改为“跳过已知透明 wrapper 后的实体节点”判断。
   - `release()`、原生 stats 保留和卸载清理语义不变。
2. CSS 只增加已确认 wrapper 的显式选择分支；不把 Composer selectors 改成任意 descendant，不改尺寸、动画或原生控件层级。
3. 正文和 header 只增加精确 factory-root 组合，例如：

```css
[data-slot="main.conversation"] > [data-phase="active"] > [data-slot-factory="conversation.content"] > [data-conversation-content]
```

同时保留原有无 factory root 的 selector 和 embedded conversation 排除条件；`src/body.js`、`src/header.js` 不改。

#### Reason

renderer 合同明确规定这些 wrapper 的名称和 `display: contents` 行为；只适配公开 wrapper 可以恢复插件功能并避免误认嵌套会话或未知第三方内容。

#### Risk

固定穿透层数会在 HOC/list 组合时再次失效；过宽 descendant 会误命中 embedded content。必须用真实 DOM fixture 检查实体控件，而不是用透明根的尺寸或 children 数量作为依据。

#### Verification

- Red：用 `[data-slot-item]`、`[data-slot-children]` 包装当前 fixture，确认旧 layout/targets/last-child 逻辑调用 `release()`，旧 CSS 不命中 factory root。
- Green：验证 context ring、三项 stats、popup focus/resize、卸载重挂；原生统计在未知结构/竞争 slot/权限拒绝时仍存在。
- 真实 DOM 断言正文流式、思考摘要、work steps、折叠、header tabs 和 Composer 均命中实体节点；不修改 queue/todo 生产逻辑，只做关联回归。

### Step 6 — 更新 Windows 外观版本门禁和宿主签名测试

#### Target

- Modify: `src/client.js:8-9,2825-2826`
- Modify: `src/chrome.js:2003-2004`
- Modify: `src/host-windows.css`
- Modify: `scripts/test-host-signatures.mjs:107-137`
- Modify: `scripts/test-theme.mjs`
- Test: `scripts/test-client.mjs`
- Generated: `lib/client.js`

#### Current Behavior

外观代码只接受 `0.2.2-rc.5`；当前 ASAR 是 `0.3.0-rc.1`，旧窗口/Modal/Lightbox CSS hash 和菜单签名也不再代表当前宿主。仅替换版本字符串会让错误结构被强行接管。

#### Change

1. 先让 `test-host-signatures.mjs` 解析当前 ASAR package version、renderer semantic attributes、Modal/ImageLightbox role/ARIA、workspace/menu data attributes 和 CSS owner marker；删除仅依赖旧 hash 的放行条件。
2. 只有当当前结构与运行时代码的实际选择器、节点关系和 restore path 全部通过时，才把 `HOST_WINDOWS_RELEASE`、`src/chrome.js` 的同版本 gate 和 `src/host-windows.css` 更新为已核验 release；未知版本仍不设置 `data-dsc-host-windows`。
3. `test-theme.mjs` 覆盖 known release、unknown release、missing release 和卸载恢复 pre-existing marker。
4. 不修改 sidebar/frame 几何探针；Windows gate 只负责已核验的窗口呈现。

#### Reason

Windows 外观是版本和结构联合门禁；保守的 semantic signature 比复制旧 CSS hash 更能避免错配。

#### Risk

rc.1 与正式 0.3.0 的版本字符串不同；若执行时没有正式 0.3.0 包，产物只能声明已核验 rc.1。若宿主结构不满足签名，必须保留旧 gate 并记录支持范围，不能为了通过测试强行接管。

#### Verification

- Red：当前旧断言因 `0.2.2-rc.5` 与安装包 `0.3.0-rc.1` 不匹配而失败。
- Green：当前已核验 release 的 semantic signature 通过；unknown/missing version 不设置 marker；known/unknown unload 均恢复原状态。
- 深浅色、Modal 遮罩/Escape/返回焦点、英雄菜单、浅/深窗口装饰在真实浏览器中回归；结果写明是 rc.1 静态/浏览器验证还是正式 0.3.0 验证。

### Step 7 — 构建、全量安全回归、文档和执行记录

#### Target

- Modify: `CHANGELOG.md`（仅在兼容性验证完成后）
- Modify: `docs/plans/2026-12-13-dsh-030-compatibility-implementation-plan.md`
- Test: `scripts/test-animation-parity.mjs`
- Test: `scripts/test-visual-parity.mjs`
- Generated: `lib/client.js`

#### Current Behavior

本轮只有调查结论，工作树干净；没有生成与源码同步的 bundle，也没有把 rc.1 兼容范围写入项目变更记录。

#### Change

1. 按 Step 0–6 的真实结果更新本计划的 `Changed Files Tracking` 和 `Execution Log`，每完成一个 Step 记录修改文件、原因和定向验证。
2. 仅在实际支持范围和测试结果确定后，在 `CHANGELOG.md` 写明从 0.2.2 到当前 0.3 宿主触发的兼容修复，并明确 `0.3.0-rc.1` 与正式 0.3.0 的证据边界。
3. 运行构建并检查生成产物：

```powershell
npm run build
node --check lib/client.js
git diff --check
```

4. 运行安全的定向和全量回归；不运行会写 profile/安装数据的 `scripts/test-install.mjs`、`scripts/test-image-annotations-host.mjs`。完整安全命令至少包含：

```powershell
node --test scripts/test-client.mjs scripts/test-theme.mjs scripts/test-header-tabs.mjs scripts/test-skills.mjs scripts/test-image-annotations.mjs scripts/test-image-annotations-integration.mjs scripts/test-navigation.mjs scripts/test-host-signatures.mjs scripts/test-notifications-host.mjs scripts/test-community-environment.mjs scripts/test-retirement.mjs scripts/test-sidebar-pins.mjs scripts/test-sidebar-recents.mjs scripts/test-body-message-fold.mjs scripts/test-body-smoothing.mjs scripts/test-body-work-steps.mjs scripts/test-body-reasoning.mjs scripts/test-body-markdown.mjs
node --test scripts/test-animation-parity.mjs scripts/test-visual-parity.mjs
```

5. 在最终报告中分别列出 Test、Build、Lint、Typecheck：Lint 和 Typecheck 标为“仓库无独立 script，未执行对应命令”，并以 `node --check`/`git diff --check` 作为静态校验证据。

#### Reason

生成 bundle、文档和执行日志必须反映真实验证结果，不能在 rc.1 静态合同基础上提前宣称正式 0.3.0 支持。

#### Risk

真实浏览器环境可能缺少 Playwright/Chromium 或目标 ASAR；这种情况记录为未完成的环境门禁，不用旧 mock 结果替代真实宿主证据，也不修改无关测试框架。

#### Verification

- `npm run build` 成功，`node --check lib/client.js` 成功，`git diff --check` 成功。
- 定向测试、完整安全回归和真实 ASAR 浏览器测试均记录通过/失败/跳过数量。
- 工作树差异仅包含本计划跟踪的文件；未修改 profile、安装包或未列出的生产文件。

---

## 4. Changed Files Tracking

执行开始时初始化如下；每完成一个实际修改，立即把 Action、具体变更和验证结果补入对应行。当前只有计划文件已创建，其余行是批准后预计范围。

| File | Action | Reason |
| ---- | ------ | ------ |
| `docs/plans/2026-12-13-dsh-030-compatibility-implementation-plan.md` | Add | 固化本次执行范围、步骤、验证门禁和执行日志。 |
| `scripts/test-animation-parity.mjs` | Add | 比较 CSS 动画契约、运行时动画状态、帧时间和 observer 开销，阻止无证据的性能保证。Step 0 已实现纯函数并由 focused tests 覆盖。 |
| `scripts/test-visual-parity.mjs` | Add | 在冻结真实 fixture 上比较浅/深色关键表面的结构和视觉状态，阻止无证据的界面/样式恢复声明。Step 0 已实现确定性 snapshot 比较和缺失证据报告。 |
| `scripts/fixtures/dsh03-host.mjs` | Add | 提供 DSH 0.3 ASAR、真实 module/renderer/metadata 启动夹具。 |
| `scripts/test-client.mjs` | Modify | 覆盖真实宿主启动、status 注入、摘要、Remote、slot wrapper、窗口门禁和导航回归。 |
| `scripts/test-body-reasoning.mjs` | Modify | 迁移真实 0.3 module/chunk/React 启动路径并回归思考正文。 |
| `scripts/test-body-work-steps.mjs` | Modify | 迁移真实 0.3 module/chunk/React 启动路径并回归工作步骤。 |
| `scripts/fixtures/body-markdown-fixture.mjs` | Modify | 移除 vendor asset/旧 bundle marker 假设。 |
| `src/client.js` | Modify | 补 status service、迁移 desktopFiles 调用并更新已核验 Windows release gate。 |
| `src/chrome.js` | Modify | 与 client release gate 同步版本门禁；不改 sidebar/frame 几何。 |
| `src/skills.js` | Modify | 迁移技能文件打开/定位 Remote，并保留原生/右栏优先路径。 |
| `src/session-summary.js` | Modify | label 优先标题和 factory wrapper 下的 main composer seat 查询。 |
| `src/composer-context.js` | Modify | 适配已知 list/HOC wrapper 的 layout、targets、empty、last-child 判定。 |
| `src/style.css` | Modify | 适配 Composer 已知透明 wrapper 的直接子选择器。 |
| `src/body.css` | Modify | 精确兼容 conversation content factory root。 |
| `src/header.css` | Modify | 精确兼容 conversation content factory root。 |
| `src/host-windows.css` | Modify | 仅加入已核验宿主 release 的窗口/Modal/Lightbox 语义签名样式。 |
| `scripts/test-skills.mjs` | Modify | 覆盖 desktopFiles、旧回退、能力缺失和权限失败。 |
| `scripts/test-host-signatures.mjs` | Modify | 从旧 release/hash 断言迁移到已核验 semantic signature。 |
| `scripts/test-theme.mjs` | Modify | 覆盖已核验 release、未知 release、marker 恢复。 |
| `CHANGELOG.md` | Modify | 在验证完成后记录实际兼容基线和证据范围。 |
| `lib/client.js` | Modify | `npm run build` 生成，与源码同步；禁止手工编辑。 |

不在计划范围内的 `src/notifications.js`、`src/navigation.js`、`src/body.js`、`src/header.js`、`src/queue.js`、`src/todo.js`、`src/image-annotations*` 和 `scripts/test-body-markdown.mjs` 只做回归或保持不变；若测试证明必须修改，先走 `Plan Adjustment`。

---

## 5. Verification Checklist

### 主流程验证

- [ ] 真实 DSH 0.3 fixture 启动无 inject 异常，共享 fiber ACTIVE。
- [ ] `sidebar.workspaces`、`shell.overlay`、`data-dsc-frame` 和 `data-dsc-sidebar-column` 出现。
- [ ] 项目/会话选中、排序、拖拽、置顶、归档/撤销、搜索、新聊天、目录选择、More、第三方入口可用。
- [ ] rail 折叠/展开、预览、geometry sync 和前进/后退恢复 session/panel。

### 关联流程验证

- [ ] completion、pending notification、session status Map 更新和 scope unload/reload 无重复订阅或残留浮层。
- [ ] 摘要 label/name/ID fallback、概览/详情一致、create output、source handoff、draft 保留和 focus 正确。
- [ ] 项目 reveal、技能打开/显示使用 `desktopFiles.open`，原生 context menu、`sidebarRight.openResource` 和旧宿主 fallback 保持。
- [ ] queue/todo/header/body/image annotations/notifications 回归不受影响。

### 边界情况验证

- [ ] 空白/缺失 label、重复 label、external/unknown 子智能体、wrong-session/embedded content 不误命中。
- [ ] desktopFiles 缺失、权限拒绝、Remote 晚到和调用失败不阻塞侧栏/技能页。
- [ ] Composer 未知 wrapper、同 ID slot 竞争、统计缺失、窄窗、focus/resize、卸载重挂仍 fail-closed 且保留原生统计。
- [ ] unknown/missing Windows release 不接管 marker；卸载恢复原有 marker。
- [ ] 深浅色、减少动效、Modal Escape 和返回焦点保持可用。

### Test

- [ ] DSH 0.3 fixture 定向浏览器测试通过，使用真实 ASAR、真实 React/ReactDOM、真实 modules/renderer/metadata。
- [ ] 安全 Node 回归命令通过；报告明确跳过 profile/install 写入测试。
- [ ] 旧业务测试 `test-navigation.mjs`、`test-theme.mjs`、`test-skills.mjs` 等继续通过；mock 测试不替代真实 fixture。

### Build

- [ ] `npm run build` 通过。
- [ ] `node --check lib/client.js` 通过。
- [ ] 生成 bundle 只来自源码，未手工编辑。

### Lint

- [ ] 检查 `package.json` 后确认没有独立 lint script；不新增 lint 工具，不声称运行不存在的命令。
- [ ] `git diff --check` 通过。

### Typecheck

- [ ] 检查 `package.json` 后确认没有独立 typecheck script；不新增 TypeScript 工具，不声称运行不存在的命令。
- [ ] 通过现有 JS 语法检查和 Node 测试覆盖类型/接口使用错误。

### Animation and performance parity

- [ ] 基线和更新后使用同一 ASAR、浏览器、视口、主题和交互脚本。
- [ ] `@keyframes`、`animation-*`、`transition-*` 和 `prefers-reduced-motion` 契约完全一致；任何值变化都先走 Plan Adjustment。
- [ ] 关键表面的 computed animation/transition、可见性、尺寸和 active animation 数量符合基线。
- [ ] 更新后 RAF p95 不超过基线 5%，long-task 总时长和 observer callback 总数不增加；低于基线才记录为性能改善。
- [ ] 若缺少有效基线或真实浏览器指标，最终报告必须写“动画性能未验证”，不能写“动画不变/更优”。
- [ ] 若没有旧版 ASAR 或可靠的旧版视觉基线，最终报告必须把“回到插件原有界面/样式”标为未验证，不能用 rc.1 修复前后 parity 代替原貌对比。

---

## Execution Log

计划创建阶段完成：

- 未修改生产代码、测试代码或构建产物。
- 未运行 build/install/profile 写入测试。
- 已确认基线为 `codex-performance-followup @ 1b85640`，当前工作树干净。
- 等待用户批准后，按 Step 0 → Step 7 执行；每个 Step 完成后更新本节和 `Changed Files Tracking`。
- Step 0 已完成：新增动画静态/运行时/性能比较 helper 与冻结视觉 snapshot helper；扩展主题测试验证当前 CSS 基线。定向测试 29/29 通过，相关 JS 
ode --check 与 git diff --check 通过；真实 DSH 0.3 runtime/视觉/帧基线仍等待 Step 1 fixture。
- 动画/性能自检门禁已加入；当前尚未运行基线采集，因此尚不能声称更新后动画不变或性能更优。

## Plan Adjustment

执行中若出现以下任一情况，暂停 Coding 并先更新本节后等待确认：

- 必须修改 `Changed Files Tracking` 之外的生产文件；
- 正式 0.3.0 与 rc.1 的 service、slot、Remote 或 Windows signature 合同不一致；
- 需要改变宿主权限、profile、依赖、构建工具或公开数据模型；
- 真实 fixture 无法在不引入通用测试框架的情况下加载宿主 modules/React；
- 现有测试需要运行 profile/install 写入流程才能判断本次功能。

## Plan Self-Check

| 用户要求 | 计划覆盖 | 当前结论 |
| --- | --- | --- |
| 更新后动画、功能、界面和样式回到插件原有行为 | Step 0 固化 CSS/runtime/浅深色视觉合同；Step 1–6 覆盖真实 slot、导航、摘要、Remote、Composer、Windows 外观；Step 7 运行安全回归 | 计划已定义修复前后 parity 门禁，但旧版 ASAR/可靠视觉基线尚未采集；当前不能提前保证已回到旧版插件原貌。若旧版基线不可得，最终必须明确该项未验证。 |
| 更新后动画不变，或动画性能更优 | Step 0/Verification Checklist 要求动画声明完全一致、computed 合同一致、RAF p95 ≤ 基线 105%、long-task/observer 不增加 | 计划现在具备证据标准；只有实际比较通过后才能确认“不变/更优”。 |
| 完美解决原始需求 | Step 2–6 对应已确认的 status 注入、label 标题、desktopFiles、factory/list/HOC wrapper、Windows gate 和真实 fixture；每项都有定向测试和边界测试 | 调查范围已覆盖已提出需求，但“完美”仍取决于正式 0.3.0 合同、真实浏览器和全量验证；当前不能宣称已解决。 |

