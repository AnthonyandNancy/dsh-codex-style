# Implementation Plan

> **执行方式：** 按获批计划执行，行为改动使用 Red → Green。按用户要求在隔离工作树完成编码和验证后集中补记 §4、§7，再集成本地 `main`。

- **主题：** 将侧栏收件箱的完成通知改为 Codex Desktop Activity 条目样式。
- **状态：** 已在 `codex/notification-template` 隔离工作树完成编码和验证；全量例外见 §6，实机视觉对照的未验证项见 §7。
- **基线：** 内层仓库 `D:/code/ai/dsh-codex-style/dsh-codex-style`，`main @ bbacd66`。现有改动为 `CHANGELOG.md`、`README.md`、`lib/client.js`、`package-lock.json`、`package.json`，不得覆盖、混入产物或自行清理。
- **架构：** 原 owner 收件箱提供通知标识、时间与已读；会话目录提供标题；仅在收件箱打开且条目可见时，通过 DSH 已有被动历史接口读出与通知对应的消息。预览状态只在当前面板内，Windows 系统通知不消费它。
- **技术栈：** DSH `0.2.2-rc.5` 公共会话接口与 Typert Remote、React + Portal、插件局部 CSS、Node.js ≥20、`node:test` 与 Playwright/Chromium。不增加依赖、服务、配置或新的宿主版本要求。

## 1. Goal

**目标：** 改造铃铛打开的应用内完成通知。正常可用条目上方显示真实会话标题，下方显示该次完成的可见助手消息预览；版式和行内操作以图一及 Windows Codex Desktop Activity 行为准。

**不包含：** Windows 系统横幅的外观、标题、投递和设置；新增 Host RPC、修改收件箱协议或迁移存储；Codex Activity 分组、按会话合并、独立工作区动作体系；修改通用菜单、正文、会话摘要、普通会话排序或完成圆点；改依赖、版本、安装与发布。

**成功标准：**

- [x] 同一会话连续完成两轮时仍有两条通知，各自显示对应的预览；正常条目不再显示「会话已完成」和相对时间作为主信息。重命名即时反映在标题上，不改写预览。
- [ ] 正常行标题单行省略、预览使用三级字色和 `12px/16px`、最多两行并预留两行高度；尾部置顶/归档在悬停或键盘聚焦时显示，不压到正文。Windows 实机同宽度、文案、DPI/缩放和主题下对照图一；裁图尺寸不写死为 CSS。**条目几何已在夹具验证；实机像素对照未完成。**
- [x] 打开面板不标读；只有成功打开原目标或使用不可用条目的显式标读才标记该条。置顶/归档不导航、不标读、不重排收件箱。
- [x] 面板关闭不读历史；只为列表可视区内、导航可用的条目发请求，每个面板同一时刻至多一个。失效和旧连接的结果不可见；无正文、无权限、旧宿主或查询失败只降级该行，不阻止打开会话。
- [x] Windows 两个文本槽、默认/回退、原生身份、开关和入箱/去重语义均保持原样。

## 2. Current Understanding

| 环节 | 当前实现 / 修改边界 |
| --- | --- |
| 触发与数据所有权 | `src/notifications-host.mjs` 的 `completionNoticeOf` 监听宿主提交的 `session/event`，只认成功的 `turn/end`，排除子智能体，不排除普通 fork。当前 profile 的 inbox 以 `(sessionId, seq)` 去重，保留最近 100 条；记录只有 `{ sessionId, seq, time, read }`。 |
| 传输与导航 | `src/notifications.js` 的 `mountNotificationsRemote` / `createNotificationSource` 挂载 owner `watch()`，做帧验证；`markRead({ sessionId, seq })` 参数严格。`notificationConnections` 用于判断连接代次。`activate` 先用 `notificationTarget` 判断会话目录与归档状态，导航后等待宿主确认可用且留在主视图，再执行标读。 |
| 错误版式的根因 | `NotificationRow` 把固定完成文案和相对时间放上方，实时目录标题放在第二行；其输入没有消息预览，单改 DOM/CSS 无法得到正确的正文。`src/chrome.js` 的 `makeSidebarChrome` 持有铃铛、面板、导航选择与归档流程；`src/style.css` 中通知样式独立。 |
| 预览来源 | rc.5 的 `ctx.remote.session.events(request, signal)` 是被动的按消息划页读，支持 `throughSeq` 和 `turnWindow`。成功响应为 `{ ok: true, value: { cursor, records, hasMore } }`；`records` 为 `{ type: 'event', event }[]`。已提交的 `assistant/message` 有 `data.turn / step / message` 和可选 `interrupted`；只读 `message.content` 中的可见文本。页大小是消息数，不是宿主扫描事件数或字节数。 |
| 原生 UI 依据 | Windows Codex `26.1120.6357.0` 的 Activity 行启用 `hideTimestamp`、`wrapSecondaryContent`、`showPinActionOnHover`；标题上、预览下，正文 `line-clamp-2 min-h-8 text-xs leading-4 text-tertiary`。原版取会话最新有效预览；本计划按**完成事件**固定预览切点。以图一、该版本 Activity 行为主，参考 [design.md](https://codex-design.beacon.host/design.md)、[CSS](https://codex-design.beacon.host/codex-design.css) 和 [实机 Activity 图](https://codex-design.beacon.host/screens/sidebar-activity-view.png)；不套用站内 Cards 区的 Notification card、Toast、Notice card。 |
| 现有复用点 | `src/client.js` 的 `Popover`、`ThreadAction`、`PinMark`、`createArchiveFlow`、`ArchiveConfirmation` 和会话目录的 `uiWorkspace.pinSession / unpinSession`。归档由 workspace 宿主操作，已有确认、失败反馈和撤销；本计划只增加收件箱入口。 |
| 独立系统链路 | `src/notifications-host.mjs` 经独立 Windows 队列读取提交标题，生成现有两槽文本；`src/notifications/toast.ps1` 经 AUMID 调 WinRT `ToastGeneric`。不传预览、不改该路径。 |
| 测试与构建 | `scripts/test-client.mjs` 的 `archiveSettingsBrowser` 加载真实宿主资源和生成的 `lib/client.js`；`scripts/build.mjs` 把通知、侧栏和 CSS 打入该产物。Host 签名及系统投递已有测试，不新增 Host 测试文件。 |

**数据流：** 已提交的 `turn/end` → 原 owner inbox/`watch` → `NotificationPanel` 结合会话目录与归档快照 → 可见条目用自己的 `sessionId + seq` 读取被动历史 → 面板只保留截短后的纯文本 → `NotificationRow`。主按钮继续走 `activate → openSession → retainInfo → markRead`；尾部动作只走宿主 workspace 服务。

## 3. Implementation Steps

以下路径均相对于内层仓库。编号按依赖顺序；完成编码和验证后集中更新 §4 和 §7。超范围或发现先决条件不成立时按 §6 暂停，不在当前工作树临时打补丁。

### Step 1

#### Target

建立隔离执行基线，并为预览链路添加失败测试。目标是 `scripts/test-client.mjs` 的 `archiveSettingsBrowser`、现有 `sidebar notifications` 用例及测试级历史 RPC 夹具；运行构建时只允许 `lib/client.js` 产生本功能的产物差异。

#### Current Behavior

浏览器夹具支持推送收件箱帧、记录导航和标读调用，但不提供预览历史。浏览器用例默认可能跳过，且读取的是生成产物而非源码。

#### Change

- [x] 批准后加载 `using-git-worktrees`、`executing-plans` 和 `test-driven-development`。重新核对 `git rev-parse --short HEAD`、`git status --short --branch`，以已确认提交建立独立工作树。安装已有锁定依赖仅在隔离工作树且确有需要时进行；不迁入本地版本调整。执行日志始终更新在这份计划中。
- [x] 用 §5 的环境跑基线构建及定向测试。在夹具给 `ctx.remote.session.events(request, signal)` 增加可控成功、拒绝与延迟响应，记录请求切点、并发和取消；默认不影响其它用例。准备 `ordinary` 会话两个独立完成序号，按 `throughSeq` 返回对应页。例如以下夹具工厂返回宿主同形响应：
  ```js
  const completedPage = (seq, turn, text) => ({
    ok: true,
    value: {
      cursor: seq, hasMore: true,
      records: [
        { type: 'event', event: { seq: seq - 1, type: 'assistant/message',
          data: { turn, step: 1, message: { role: 'assistant', content: [{ type: 'text', text }] } } } },
        { type: 'event', event: { seq, type: 'turn/end', data: { turn, reason: { kind: 'completed' } } } }
      ]
    }
  });
  ```
- [x] 增加 `sidebar notifications requests history at each visible completion cut`：推送同一会话 `seq: 20` 和 `seq: 40`，打开前请求为零，打开后等待两个切点，断言只使用普通 Session 地址、不调用导航或标读。以请求计数为断言，不通过任意睡眠放宽失败。

#### Reason

让读取权限、回合关联与生成产物都可复现；避免旧 bundle 或被跳过的测试掩盖问题。

#### Risk

基线可能有历史失败、宿主版本或 Playwright 不匹配。若无法形成可信 Red，则先记录并停下；不改包清单或夹具以外的测试设施来取得通过。

#### Verification

运行 §5 的构建与相关测试。未改产品代码时，新增测试仅因预览请求缺失失败；原有收件箱测试执行且通过。记录是否实际运行、失败断言与环境。

### Step 2

#### Target

`src/chrome.js` 的 `makeSidebarChrome / SidebarChrome`；`src/notifications.js` 的 `NotificationPanel` 及同文件局部取值函数；`scripts/test-client.mjs` 的通知用例。

#### Current Behavior

收件箱不读会话历史；重连会清空并替换通知快照，但没有预览队列或缓存。

#### Change

- [x] 向面板传入读取能力。沿用可选的 `useRemoteAccess?.('session/events')`，明确为 false 时不发请求；无该钩子时，仅在 `ctx.remote?.session?.events` 已绑定、owner inbox 快照为 ready 且目标可见时调用。由现有 Gateway 校验权限，RPC 拒绝只降级本行；不新增注入项、手写授权或回退到其它历史路径。
- [x] 在面板内用列表节点作为 `IntersectionObserver` 根，注册普通行，调度进入列表视口的目标；无观察能力时降级，不把全部项入队。面板内一个在途请求，按 `notificationConnections` 连接代次 + `notificationKey` 缓存完成的文本或缺失状态；同代已读快照不重查。离开视区的待调度行不发请求；关闭、目标失效、淘汰或连接改变时终止不再有效的工作、清掉对应缓存。信号发出后仍校验请求身份、代次和目标，晚返回不得写入；同一面板只在上一请求 settle 后发下一条。
  ```js
  const result = await ctx.remote.session.events({
    address: { kind: 'session', sessionId: item.sessionId },
    throughSeq: item.seq,
    maxMessages: 12,
    turnWindow: { minMessages: 1, minTurns: 1 }
  }, controller.signal);
  ```
- [x] 局部函数 `notificationPreviewOf(page, seq)` 返回 `string | undefined`。要求游标等于 `seq`，页尾事件也在 `seq` 且是具有有效轮号的成功 `turn/end`。从页尾向前检查，最多读取后缀 256 个事件，遇到本轮 `turn/start` 或上一轮完成边界即停止；只接受相同 `data.turn`、未中断的 `assistant/message`。按内容顺序只读 `type: 'text'` 的字符串块，以空格连接并折叠空白；跳过空结果，保留最近一个有正文的候选。遍历原文最多 4096 个 Unicode 码点，输出最多 600 个，不切断代理对；不把结构化块、工具输入/输出、推理、附件或完整事件页存入状态。无有效值、错切点、异常响应、超出本地读取范围均按缺失处理；不追页或读整段历史作为备选。
- [x] 面板把可选 `preview` 传给 `NotificationRow`；Step 3 消费该 prop。夹具覆盖已读后不重读、明确拒绝权限不发请求、延迟请求时峰值并发为 1、100 条时不读取不可见行；模拟重连/关闭后旧响应迟到。

#### Reason

以事件切点而不是当前会话最近消息决定预览，防止连发或晚返回时显示错轮次；不扩展协议或持久层。

#### Risk

冷会话可能先由宿主载入历史再划页；限消息数不等于限宿主 I/O。只做视口触发及单并发，响应即时丢弃完整历史，不打正文日志、不持久化、不进入 Windows 路径。若实机发现宿主无法提供正确切点，按 §6 停止，而不是增加 Host 接口。

#### Verification

构建后运行 `node --test --test-name-pattern='sidebar notifications' scripts/test-client.mjs`（浏览器环境见 §5）。Step 1 的请求切点 Red 转 Green；延迟、取消、权限及长列表用例实际运行并通过。对清空前到期的请求、旧连接同键及当前连接同键分别核对。

### Step 3

#### Target

`src/notifications.js` 的 `NotificationRow`；`src/style.css` 的 `.dsc-notification-*`；`scripts/test-client.mjs` 的通知条目用例。

#### Current Behavior

正常条目为「会话已完成 + 时间 → 会话名」，标题行和正文行没有 Codex 层级；收件箱加载、空、不可用状态及标读已有实现。

#### Change

- [x] 先新增 Red：同一标题的两行分别渲染不同消息；夹具加入上一轮文字、中断的同轮输出、含工具/思考块的回复、缺失/不匹配完成边界、只有空白、长 CJK/emoji 和形似 HTML 的文本。断言只出现对应可见消息、没有额外 HTML 元素，错误行显示降级文案。
- [x] 正常行主按钮继续走 `source.activate`。上方标题从当前目录取 `title → displayTitle → 未命名对话`，下方用 React 文本节点渲染 `preview`，缺失用「暂无消息预览」，不猜项目名、不回填旧轮次。读取中保留相同预览区域高度，完成后仅替换文本。正常行不再显示固定完成文案或相对时间；不可用、空列表、加载及显式标读分支保持可判别。保留只标记当前通知键、未读样式与无障碍提示，预览不覆盖主按钮现有可访问名称。
- [x] 仅改通知面板局部样式。标题单行省略，消息两行截断（`display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2`），`min-block-size: 32px`、`font-size: 12px`、`line-height: 16px`、`color: var(--cx-text-3)`；长无空格文本允许折行。复用主题的圆角、弱悬停填色及焦点描边。保留列表独立滚动、布局适配、关闭回焦和减弱动画。

#### Reason

还原标题与正文的视觉顺序，使用真实内容而不是完成提示，且保留插件既有状态和键盘语义。

#### Risk

预览和长标题可能扩大最小宽度或挤压可滚动区；旧标题 CSS 也影响不可用行。正常行使用局部新布局，不改变不可用行的按钮与错误反馈。

#### Verification

定向浏览器测试确认 `.dsc-notification-title` 在 `.dsc-notification-preview` 上方、两行截断/留高且横向不溢出；预览就绪不重新定位焦点。复跑浮动窄窗、Escape、外点和互斥用例；实机对照见 §5。

### Step 4

#### Target

`src/chrome.js` 对 `NotificationPanel` 的 `archive` 接线；`src/notifications.js` 的正常行尾部动作；`src/style.css` 的通知行专属动作槽；`scripts/test-client.mjs` 的置顶、归档与焦点用例。只消费 `src/client.js` 已有能力，不修改它。

#### Current Behavior

收件箱只有整行跳转与不可用时的显式标读；普通侧栏会话行已实现 `ThreadAction`、置顶/取消置顶、归档确认及撤销。

#### Change

- [x] 先为夹具补充 `uiWorkspace.pinSession / unpinSession`、workspace 快照响应及 `ArchiveConfirmation`/Undo 的现有挂载方式。以正常点击、键盘操作、宿主拒绝和活动会话确认测试建立 Red；断言尾部操作未调用 `openSession` 或 `markRead`。
- [x] 在主按钮旁新增同级动作区，严禁嵌套按钮。用 `ThreadAction`（显式传 `onIntent`）配 `PinMark` 和 `PrototypeIcon siteArchive`；仅在目标可用且宿主能力存在时提供动作。置顶以 `workspaces.pinnedSessionIds` 为准，操作前重读最新状态，调用 `ctx.uiWorkspace.pinSession(sessionId)` 或 `unpinSession(sessionId)`；对异常或 `ok: false` 显示短错误，通过宿主快照反映成功，不做乐观排序。
- [x] 归档调用 `await archive.request(item.sessionId, focusTargets)`，`focusTargets` 含可用的铃铛节点。只在该调用产生匹配当前 session 和本次焦点参数的确认请求时关闭收件箱，交由现有确认框处理 Escape、确认重试与回焦；空闲归档保持面板打开，宿主快照生效后转为不可用行，已有 Undo 可恢复。拒绝时复用 `ErrorLine`/现有归档失败提示；待处理重复触发不再提交，丢弃已卸载或失效行的反馈。
- [x] 动作区对齐标题，预留稳定空间，正文不和动作叠放。默认视觉隐藏；行内收到键盘焦点或指针悬停时可见，动作本身获得焦点时保持可见。可 Tab 到按钮，不让不可见按钮吃指针；无悬停设备可用同一动作。保留焦点环，不修改通用 `ThreadAction / Popover` 样式。

#### Reason

补齐已确认的 Activity 行内交互，同时沿用宿主行为和反馈；归档不是删除通知，置顶也不是改变收件箱排序。

#### Risk

行尾动作可能冒泡导航；活动确认与浮动侧栏可能同时响应 Escape；确认取消或归档后原 action 节点可能卸载。以主/尾按钮分离、原流程确认及可用铃铛回焦规避。

#### Verification

构建并运行 `node --test --test-name-pattern='notification|archive' scripts/test-client.mjs`。验证置顶状态只随 workspace 快照、列表顺序不动、错误保留条目；活动归档取消/确认、归档后显式标读、Undo 和停靠/浮动键盘回焦通过。主按钮原有打开和标读测试全部保留。

### Step 5

#### Target

`lib/client.js` 构建产物、`scripts/test-client.mjs` 最终回归、§4 文件追踪和 §7 执行日志。只读核对 `scripts/build.mjs`、Host 和安装引用。

#### Current Behavior

初始工作树有用户的 `lib/client.js` 版本差异；构建会生成多个文件，不能假定所有产物都属于本次变更。

#### Change

- [x] 在隔离工作树重新构建，核对仅允许列表内文件有本需求差异；其他产物若有差异先比对 Step 1 基线。禁止手改 bundle、同步用户脏文件、将无关产物纳入交付。
- [x] 逐项运行 §5，记下测试结果、是否有跳过与实机同条件对照结果。保留截图对照证据与已知风险；不因 CI 通过而宣称像素通过。
- [x] 更新文件记录与执行日志。按用户后续授权，在验证通过（仅保留 §6 的已知例外）后将功能提交合入本地 `main`，保留主工作树中已有的未提交变更。不推送、不安装到日用 profile。

#### Reason

保证交付内容可复现，验证生成产物和 Windows/Host 非变更范围，同时保护已有工作。

#### Risk

宿主资源不可用会跳过 browser 测试；DPI/字体与参考错配会掩盖视觉问题。两者分别报告，不标为通过。

#### Verification

执行 §5 的 Build、Test、Lint/Typecheck、差分及实机清单，以实际结果为准。

## 4. Changed Files Tracking

此表只记录功能提交中的实际文件。

| File | Action | Change |
| --- | --- | --- |
| `src/notifications.js` | Modify | 按完成序号读同轮预览，管理视口队列和代次缓存；渲染标题、正文与行尾动作（Steps 2–4）。 |
| `src/chrome.js` | Modify | 接入历史读取能力与既有归档流程；保持浮动面板回焦，重开时复用动作进行中状态（Steps 2、4）。 |
| `src/style.css` | Modify | 通知局部的标题、两行预览、悬停与焦点动作槽（Steps 3–4）。 |
| `scripts/test-client.mjs` | Modify | 增加历史和 workspace 夹具，覆盖视口、权限、断线、异常内容、几何、置顶、归档和回焦（Steps 1–5）。 |
| `lib/client.js` | Modify | 由 `npm run build` 重新生成，功能提交不夹带本地版本调整（Steps 2–5）。 |
| `docs/plans/2026-12-10-codex-notification-template-implementation-plan.md` | Add | 记录获批方案、既有测试例外、实际文件及验证结果（Steps 1、5）。 |

**批准后的允许范围：** `src/notifications.js`（预览与条目）、`src/chrome.js`（能力及动作接线）、`src/style.css`（通知局部样式）、`scripts/test-client.mjs`（客户端回归）、`lib/client.js`（构建产物），以及本计划的追踪与日志。功能提交不纳入主工作树的未提交修改。集成保留现有 `0.5.7` 版本改动及其他未提交文件；不删除项目文件。

## 5. Verification Checklist

在隔离工作树，Git Bash 中设置已安装的 DSH ASAR；必要时按现有夹具配置 `DSC_PLAYWRIGHT_PATH` 或 `CODEX_PLAYWRIGHT_MODULE`，以及 `DSH_BROWSER_EXECUTABLE` 指向可用的 Chromium。定向 browser 用例的跳过不是通过。

```bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
npm run build
node --test --test-name-pattern='notification|archive' scripts/test-client.mjs
node --test scripts/test-notifications-host.mjs scripts/test-host-signatures.mjs
npm test
git diff --check
git status --short
```

| 类别 | 通过条件 |
| --- | --- |
| 主流程 | 真实完成后正确入箱；标题在上、对应回复在下。同会话两条不同 `seq` 分别渲染本轮消息；打开面板不标读，打开目标成功后只标记该条。重命名更新标题但不重读或串改预览。 |
| 关联流程 | workspace / 无项目会话可照常打开；不可用目标可显式标读、不自动恢复。置顶不排序，归档确认、退出、撤销与错误反馈均保持旧语义。铃铛、搜索、视图菜单仍互斥；列表独立滚动、点击外部及 Escape 正常。 |
| 边界与性能 | 缺权限、旧宿主、无可见文本、异常页、短/长预览、中英文和 emoji、删除/归档、断线或切 profile、晚返回、关闭和重开；100 条列表只查询可视区且一个在途；不记录或泄露旧连接内容、推理、工具或正文到日志/Windows。 |
| Windows 视觉 | 在同平台的 Codex Activity 和插件对照同宽度、同文案、同主题与 DPI/缩放，检查首行位置、预览行高与截断、尾部动作、圆角及弱 hover。覆盖深/浅、默认/悬停/键盘焦点、窄窗、停靠/浮动和 reduced motion；未作实机比对记未验证。 |
| Test | 定向浏览器断言及 Host 签名/通知行为回归均运行，无相关跳过；全量复跑不得新增失败，已批准的基线超时按 §6 记录。Windows 两槽、回退、开关、队列和重连不重发均与基线相同。 |
| Build | `npm run build` 成功，bundle 通过构建中的 `new Script(...)` 语法检查；仅纳入本功能产物。 |
| Lint | 基线 `package.json` 无独立 lint 任务，记为「未配置」，执行 `git diff --check` 验证空白差分；不将其当作 lint。 |
| Typecheck | 基线无独立 typecheck 任务，记为「未配置」；核对 rc.5 接口形状并执行现有签名测试，不将其当作静态类型检查。 |
| 范围 | 比对 `git status --short` 与 §4；集成时只引入功能提交，保留主工作树已有未提交改动。构建产物必须保留原有的本地版本差异，不动 Host 和 Windows 脚本。 |

## 6. Plan Adjustment

### 已批准：全量基线的既有摘要超时

- **原计划：** 要求干净的回归基线并执行 §5 中的全量测试。
- **新发现：** `main @ bbacd66` 构建通过，通知/归档定向基线 17/17 通过；未改产品代码时全量测试停在现有摘要用例附近。单独运行 `summary changes handles missing, partial, malformed and empty host records without falling back` 也超过 35 秒。
- **调整原因：** 该用例不在本次改动范围，且已在原基线复现。用户确认允许继续，保留该已知超时，不将全量结果记为通过。
- **新增修改范围：** 无。完工后带时间上限复跑全量，单独覆盖除已知超时用例外的其余相关验证。仅在通知/归档等验证通过且没有新增失败时合并回 `main`；如再发现非既有阻塞，仍按下列规则暂停。

执行中如果发现范围扩大、计划不准确或必须改额外文件，立即暂停；先报告，获批后在本节记录原计划、新发现、调整原因和新增修改范围，再继续。

## 7. Execution Log

### Step 1 Completed

- **Modified:** `scripts/test-client.mjs` 与本计划。
- **Changes / Reason:** 从 `main @ bbacd66` 建立隔离工作树；给通知夹具补历史请求和两次完成切点的失败测试。
- **Verification:** 基线构建成功、通知/归档 17 项通过、0 跳过。新增切点测试 Red：实际请求 0 次，预期 2 次。摘要测试的既有超时见 §6。

### Step 2 Completed

- **Modified:** `src/notifications.js`、`src/chrome.js`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes / Reason:** 复用被动 `session/events`，经权限、视口、单并发与连接代次校验取得本轮文本。关闭/失效取消，旧响应不写回；同代已读更新复用结果。
- **Verification:** 构建成功，侧栏通知 7 项通过、0 跳过。

### Step 3 Completed

- **Modified:** `src/notifications.js`、`src/style.css`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes / Reason:** 会话标题在上，完成轮次的纯文本预览在下，缺失显示「暂无消息预览」；保留旧的不可用分支。
- **Verification:** 3 项断言先因模板缺失失败，随后侧栏通知 9 项通过、0 跳过。断言覆盖本轮正文、旧连接响应、Unicode、焦点和两行几何。

### Step 4 Completed

- **Modified:** `src/notifications.js`、`src/chrome.js`、`src/style.css`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes / Reason:** 复用宿主置顶/取消置顶、归档确认和撤销；动作不导航、不标读、不排序。
- **Verification:** 4 项行尾动作测试先 Red 后 Green，覆盖宿主拒绝、撤销、停靠及浮动确认回焦。合并前复核又复现并修复重开收件箱重复置顶和失效条目的迟到归档确认。

### Step 5 Completed

- **Modified:** 本计划；确认 `lib/client.js` 是唯一因本需求改变的构建产物。
- **Changes / Reason:** 复核修改范围、生成产物及 Host/Windows 独立路径，记录自动化结果与视觉验证的界限。
- **Verification:** `npm run build`、`git diff --check` 通过。通知/归档客户端 27 项、Host 通知/签名 15 项全部通过、0 跳过。
- **全量：** 使用 `package.json` 的 `npm test` 套件列表，附 `--test-timeout=50000 --test-concurrency=3`，指定已安装 Chrome（`DSC_BROWSER_CHANNEL=chrome`）给原本默认使用 Edge 的正文平滑套件。508 项中 507 通过、0 断言失败、0 跳过，1 项为 §6 的已批准摘要超时，整体退出码 1。首次全量出现的 19 项 Edge 未安装启动错误，在单独与全量 Chrome 运行中均不再出现。
- **视觉：** Windows 上运行加载真实 rc.5 客户端资源的 Chromium 夹具，采集浅色默认、悬停、键盘焦点和深色窄窗浮动态截图。测得预览为 `12px/16px`、高 `32px`，行尾按钮与标题中心线对齐；两主题无横向溢出。夹具不等同于原生实机：未在两个实际应用中同宽、同缩放、同文案对照，不宣称像素级一致。
- **其余：** 未配置独立 lint/typecheck。Host、Windows 脚本、通知协议、存储和安装逻辑未改。未发布、未安装到日用 profile。
