# Implementation Plan

- **主题：** Codex Style 会话完成圆点、系统通知与侧栏消息面板
- **状态：** Step 1–5 已实施；独立 profile 的通知中心已验证。最终安装版客户端与 Windows 横幅留由用户实机复验。
- **基线：** 内层仓库 `D:\code\ai\dsh-codex-style\dsh-codex-style`，`codex/codex-design-five-fixes` @ `ae220eb`，插件 `0.5.5`，已核对宿主 DSH `0.2.2-rc.5`。路径均相对于内层仓库，源码行号仅作为定位提示。执行前重读分支、工作树和涉及的函数，保留正在进行的其它主题改动。
- **执行方式：** 获批后按 Superpowers `executing-plans` 顺序执行，行为改动用 `test-driven-development` 做 Red → Green；只改 §4 中的文件。§4 以实际差分登记；各步验证见执行日志。用户已授权本地合入当前分支；不推送、不安装到日用 profile。
- **架构 / 技术栈：** DSH/Cordis 公共服务和 Typert Remote、React 快照/Portal、插件局部 CSS、Node.js ≥20、Windows PowerShell 原生 Toast、仓库既有 `node:test` 和 Playwright。无需新增运行时依赖、宿主插件组件或全局 UI 状态。

## 1. Goal

**目标：** 会话完成点按图二显示为圆形；顶层会话真实完成后可收到 Windows 系统通知；插件详情提供默认开启、持久化的「系统通知」开关；在图三所示侧栏搜索旁加图四所示铃铛和新消息标志，入口打开采用 Codex 样式的应用内消息面板。

**成功标准：**

- [ ] 同主题、同缩放/DPI下，会话行完成标志为圆形，保留当前尺寸、右侧对齐和悬停/键盘聚焦让位行为；运行和待处理优先级不变。（已验证实际 CSS 几何与优先级；同缩放实机对照留验。）
- [x] 当前 profile 中，每个新提交的顶层成功回合入面板一次，系统开关启用且 Windows 通道可用时尝试一次原生投递。首开、重连、重启、多个浏览器标签、重复事件均不因加载历史再次投递。关闭开关只停止系统投递，不改变面板或会话行提示。（Host、重开与客户端断线夹具覆盖；实机多窗口见 §5。）
- [x] 新 profile 默认开启；原生设置开关从已保存的宿主值渲染。关/开后无需重启即对新完成生效，重启后仍保留，写失败显示反馈且不显示一个虚假的已保存值。（独立 Host Gateway 加浏览器夹具。）
- [x] 铃铛在搜索左侧；仅有未读时显示蓝点和可读的未读提示。打开收件箱不清未读，点选可用消息跳转并标读；不可用目标可标读但不导航或恢复。面板及已读状态重启后保留，停靠/浮动侧栏、键盘和深浅主题均可用。（交互由浏览器夹具覆盖；安装版客户端修复后的复验见 §5。）
- [ ] 在独立 Windows 桌面验证环境中同时看到原生横幅和通知中心条目；如果受系统权限、勿扰或环境能力影响，单独记录结果，不用网页通知或应用内面板冒充实机投递通过。（通知中心已验证；横幅待用户验收。）

**不包含：** 重新定义侧栏排序、Codex Activity 分组及其快捷键；审批、提问、失败、取消、子智能体等类别；Windows 之外的新系统通道、Web Notification 回退、OS 通知动作或会话深链；会话正文、摘要、归档/置顶语义、账户通知和 DSH 本体更新；改宿主、改最低版本、引入全局设计 CSS、外部图标库或发布部署。未要求的系统通知前台策略不移植：插件不根据窗口焦点自行压制成功事件，由 Windows 管理横幅与勿扰。

## 2. Current Understanding

| 环节 | 已核实的现状和执行锚点 |
| --- | --- |
| 会话行提示 | `src/client.js` 的 `createSessionCompletionTracker`（约 966 行）在 `makeSidebarChrome` 内启动，综合 `sessions.list`、`uiSession.sessionStatus`、`layout.panelInfo` 和焦点；`makeWorkspaceTree` 只消费 UI 未读集合。运行状态消失不等于成功。`src/style.css` 的 `.dsc-thread-completion` 已是 `8 × 8px`、`border-radius: 50%`；DSH 主题的 `corner-shape: superellipse(1.5)` 应用于所有元素，已用宿主 CSS 的 Chromium 探针复现。局部 `corner-shape: round` 成形而不改几何尺寸。 |
| 顶栏与导航 | `src/chrome.js` 的 `makeSidebarChrome` 在 `.dsc-sidebar__header-actions` 渲染搜索，搜索有独立展开/回焦路径；浮动侧栏已有 `sidebar.hold()`、外点、窗口 blur 与 Escape 清理。`src/client.js` 的 `Popover` 提供 `bottom-end`、Portal、边界计算、`localKeys`、`keyboardMode` 与 `panelRef`；`relativeTime` 和 `uiWorkspace.openSession` 可直接复用。 |
| 宿主订阅、授权 | `src/host.mjs` 从 `profileContext.installAnchor` 解析当前 Typert SDK。`src/image-annotations-host.mjs` 已有提交事件观察和 profile 内原子写入的示例。实装 DSH `dsh-session` 的 `session/event` 是提交后的事件，不是初始快照或 seed；`turn/end` 含 `seq`、`time`、`data.turn`、`data.reason.kind`。用 `session.header.origin === 'subagent'` 分类；历史 fork 可能有父 ID，不用父 ID 过滤。`dsh-api-session-controller` 的 `control` 提供全局监听、`Remote({ mode: 'stream' })`、`signal` 取消的参考；Gateway 将实际调用的身份放在 `this.ctx.invocation.peer.principal`，缺失身份不视为 owner。 |
| 设置 | `src/client.js` 的 `registerArchiveSettings` 已注册 keyed `plugins.bundle.config` 的 `view === 'page'`；有原生 `Switch`、`ErrorLine` 和紧凑卡片样式。归档使用 workspace-view 设置与其内存 fallback，不能作为通知存储。DSH `configForms.get(entryId)` 返回订阅式表单，`getSnapshot()` 有 `status/value/writable/revision`，`set(field, value): Promise<boolean>` 走宿主 revision 保护并在拒绝后刷新。Host 只投影 `Config` 的 volatile 字段；`settings.configure({ auto: false }, owner.fiber)` 保留自定义表单而不生成第二个页面。 |
| 系统投递 | `D:\code\ai\dsh-claude-style\code` @ `73b4be9a` 的 D97、`packages/host/src/{settings,notify,turn-outcome}.ts` 和 `notify/toast.ps1` 是参考。本机 DSH 快捷方式已确认有 Windows Shell AUMID，身份值不写死；桌面 preload 没有供插件发普通通知的公开 API。只借鉴原生应用身份、WinRT Toast、有界子进程与 XML/UTF-8 处理，不搬用 Claude 的 POST、浏览器通道、激活交接文件、注册表协议和额外消息类别。 |
| 构建与消费者 | `scripts/build.mjs` 手动拼客户端 bundle、复制 Host 文件；`lib/` 由构建生成并随 npm 包发布，手动 Windows 安装器的预检和复制各用明确清单。项目、最近、置顶、搜索和归档共用会话数据；仅消息导航查看会话目录及归档集合，不改变这些模块的写入。 |

**计划中的数据流：**

`session/event` → 验证顶层已提交成功回合 → 以 `(sessionId, seq)` 去重 → 追加到当前 profile 最新 100 条通知 → Typert owner 快照/标读 → 侧栏铃铛和面板。新记录另外读宿主已保存开关并尝试 Windows Toast；发送失败不影响入箱。会话行未读、收件箱逐条已读和系统投递偏好三者独立；它们不能互相回写。

**视觉对照及差异：** [规范](https://codex-design.beacon.host/design.md)、[样式](https://codex-design.beacon.host/codex-design.css)、[tokens](https://codex-design.beacon.host/tokens.json)、[图标](https://codex-design.beacon.host/icons-real.json)、[组件](https://codex-design.beacon.host/components/)、[原样式](https://codex-design.beacon.host/real/) 和 [审计](https://codex-design.beacon.host/audit/) 用于对齐约 24px 的 tertiary 按钮、图四「铃铛在左、搜索在右」排列、主/次文案 14px/12px、12px 圆角提升面和发丝边框。原版铃铛是活动视图，同一批对话按 Priority/Today/Yesterday 重排；站点右上通知卡也不是收件箱。本次仍实现用户要求的消息面板，只有可核实的部件做 1:1 对照。指南的通用未读点是 6px；图二色块约 8×8、图四约 5×5 是截图像素。保持会话点的现有 CSS 尺寸，图四铃铛另做小蓝点，不把截图像素当成未经校验的 CSS 尺寸。遵守 `THIRD_PARTY_NOTICES.md`：采用项目自绘铃铛，只参考公开的 20×20 轮廓和比例，不复制其原始路径或导入官方素材。

## 3. Implementation Steps

### Step 1 — 局部恢复会话完成圆点

#### Target

`src/style.css`：`.dsc-thread-completion`。`scripts/test-client.mjs`：在现有 DSH 浏览器夹具中加入 `session completion dot: host corner shape`。`lib/client.js`：本步由构建刷新。

#### Current Behavior

完成点已声明 `border-radius: 50%`，但受宿主全局超椭圆规则影响。会话行 hover、focus-visible 会隐藏点以露出行尾按钮，浅色填充走原有 token。

#### Change

- [x] 在真实宿主主题 CSS + 插件 CSS 的夹具渲染一条已完成、未读且未 hover 的会话，先测原始几何与计算曲率。保留字符串匹配不足以发现宿主覆盖，断言定位到实际可见点：

~~~js
const dot = page.getByRole('img', { name: '对话已完成，未读' });
assert.deepEqual(await dot.evaluate(node => {
  const style = getComputedStyle(node);
  return [style.width, style.height, style.borderRadius, style.getPropertyValue('corner-shape')];
}), ['8px', '8px', '50%', 'round']);
~~~

- [x] 构建基线后运行本步定向测试，预期失败值为 `superellipse(1.5)`。仅在原 selector 加一条规则，不改尺寸、inset、颜色或事件：

~~~css
.dsc-thread-completion { corner-shape: round; }
~~~

- [x] 重新构建，验证 8px、right 9px、可访问标签与让位行为；旧 Chromium 忽略未知 CSS 属性时无布局变化。

#### Reason

修复形状来自宿主的覆盖，不需要更改已有的圆角数值、未读算法或全局 token。

#### Risk

全局覆盖会误改其它组件；把会话点按设计指南缩到 6px 会引入截图之外的尺寸变化。选择仅改当前状态点。

#### Verification

`npm run build`，`node --test --test-name-pattern="session completion dot" scripts/test-client.mjs`；预期定向测试成功且没有因为缺少宿主 CSS/浏览器被跳过。人工按图一/图二同缩放对照；回归运行中、待处理、悬停和键盘聚焦。

### Step 2 — 接入唯一的 Host 完成事件、存储和 owner Remote

#### Target

新增 `src/notifications-host.mjs`：`completionNoticeOf(session, event)`、`createNotificationInbox({ profileDir, onWriteError })`、`applyNotificationsHost(ctx, dependencies)`。修改 `src/host.mjs`：在已有 SDK 解析后调用通知模块，根 `inject = ['profileContext']` 不变。新增 `scripts/test-notifications-host.mjs`，补充 `scripts/test-host-signatures.mjs`；`scripts/build.mjs`/`lib/host.js`/`lib/notifications-host.js` 在本步接通 Host 产物。

#### Current Behavior

插件只有渲染层的完成状态，没有跨页面通知记录；Host 已按上下文注册别的 Typert 服务，未监听用于发通知的全局提交事件。

#### Change

- [x] Red：用临时 profile 和事件夹具固定数据契约。代表性的输入与预期如下，随后补重复事件、两回合、fork、子智能体、非完成原因、并发及重开：

~~~js
const session = { id: 'main', header: {} };
const end = { type: 'turn/end', seq: 7, time: 1000, data: { turn: 1, reason: { kind: 'completed' } } };
const first = { sessionId: 'main', seq: 7, time: 1000, read: false };
assert.deepEqual(completionNoticeOf(session, end), first);
assert.equal(completionNoticeOf({ ...session, header: { origin: 'subagent' } }, end), null);
assert.equal(completionNoticeOf(session, { ...end, data: { turn: 1, reason: { kind: 'aborted' } } }), null);
assert.equal(await inbox.append(first), true);
assert.equal(await inbox.append(first), false);
~~~

- [x] Green：只从 `event.type === 'turn/end' && event.data?.reason?.kind === 'completed'` 取值。拒绝子智能体、不合约的 ID（非空、最长 256 字符）、非安全整数/负数的 `seq/time`；不以 `parentSession` 或前端 spinner 推断。记录固定为 `{ sessionId, seq, time, read }`，无标题、正文、任务或系统投递状态。
- [x] `createNotificationInbox` 提供 `append(record): Promise<boolean>`、`markRead(sessionId, seq): Promise<void>`、`watch(signal): AsyncIterable<NotificationRecord[]>`。文件位置固定为 `profileContext.dir/codex-style-notifications/v1.json`，结构 `{ version: 1, items }`。读取仅加载版本与字段验证通过的记录，按保存顺序取最近 100 条；文件不存在等同空，损坏记录告警、降级为空/有效子集，不从旧日志补写。监听在装载协程启动后立即建立，事件先进队列再等初始读取，避免启动窗口漏收。所有变更在同一串行队列检查键、计算完整快照并用同目录临时文件 + rename 写入；在 `finally` 清理本次临时文件。新完成即使保存失败也进内存并告警，下次成功变更可落盘；用户标读写失败则保留未读、返回错误供重试。没有 profile 目录时不改用全局目录或 CWD。
- [x] 用 `ctx.on('session/event', handler, { global: true })`、`ctx.effect` 清理，Host 每个插件实例一个监听。仅 `append` 返回 `true` 的新提交才进入后续投递分支；装载历史、客户端订阅和标读不走该分支。事件回调捕获异步失败，不能影响宿主正常提交。
- [x] 注册 `codexStyleNotifications`，只暴露 `watch(signal)` 与 `markRead(request)`。沿用已有 `TypertRemoteService` 手动注册方式；`watch` 用 `Remote({ mode: 'stream' })`，`signal` 由 Gateway 注入，`markRead` 用普通 `Remote`。两者在读取或写入前确认 `this.ctx.invocation?.peer?.principal?.kind === 'owner'`，非 owner 或缺失身份一律拒绝。

~~~js
async *watch(signal) {
  if (this.ctx.invocation?.peer?.principal?.kind !== 'owner') throw new Error('通知仅对当前 profile 所有者开放');
  yield* inbox.watch(signal);
}
async markRead(request) {
  if (this.ctx.invocation?.peer?.principal?.kind !== 'owner') throw new Error('通知仅对当前 profile 所有者开放');
  const sessionId = request?.sessionId;
  const seq = request?.seq;
  if (typeof sessionId !== 'string' || sessionId.length === 0 || sessionId.length > 256 ||
      !Number.isSafeInteger(seq) || seq < 0) throw new Error('无效的通知标识');
  await inbox.markRead(sessionId, seq);
  return { read: true };
}
~~~

- [x] `watch` 首帧发完整快照，后续只发最新的完整替换帧；版本检查与一次可唤醒等待绑定，首帧和等待之间不丢更新，慢消费者不积压所有历史帧。取消、流结束或作用域卸载要唤醒并释放监听。标读无记录或已读的有效键时成功且不写盘；不接受目录、通知文本或系统投递参数。
- [x] 收件箱按持久化保留范围去重，并在当前宿主会话对象生命周期用 `WeakMap` 记录已经接收的最大完成序号，避免该记录挤出收件箱后被相同活动会话重复回调。重连不触发 Host 事件，启动不重放事件；不承诺对已被淘汰的任意历史事件永久去重。
- [x] 在 `scripts/build.mjs` 写出 `lib/notifications-host.js` 后由 `lib/host.js` 引用；新增服务注册不改变根注入，供下一步在成功追加后调用内部投递函数，不新增公开发送入口。

#### Reason

用宿主提交定义成功，单一收件箱负责身份边界和去重；否则每个页面都可能据同一 `running → idle` 状态重复发送系统通知。

#### Risk

启动读盘和实时事件重叠、并发标读覆盖、取消后仍推送、访客读到会话 ID。通过队列、完整快照、取消信号和显式 owner 判断约束。同一 profile 不新增多 Host 写锁；验收覆盖正常单 Host 下的多窗口/多标签。

#### Verification

先跑 `node --test scripts/test-notifications-host.mjs scripts/test-host-signatures.mjs` 记录缺实现的 Red；实现后同命令应全部通过，再运行 `npm run build`。验收覆盖不同序号、普通 fork 的新成功、相同键去重、先入队后完成装载、100 条淘汰、重开、并发标读、I/O 失败、流取消、两 profile 隔离、拒绝非 owner 和无身份调用、原型签名合法。仅加载或订阅旧记录不触发投递。

### Step 3 — 默认开启的设置与 Windows Toast

#### Target

- `src/host.mjs`：`Config`、`apply(ctx, config)`、设置配置作用域。
- `src/notifications-host.mjs`：告知投递开关、单队列 Windows 投递；新增 `src/notifications/toast.ps1`。
- `src/client.js`：`registerArchiveSettings` 的单一设置卡；新增 `src/notifications.js`：`SystemNotificationsSetting`。测试：`scripts/test-notifications-host.mjs`、`scripts/test-client.mjs`。
- `scripts/build.mjs`：拼接客户端通知源码，复制 Toast 脚本，刷新 `lib/client.js`、`lib/host.js`、`lib/notifications-host.js`，生成 `lib/notifications/toast.ps1`。

#### Current Behavior

插件详情的设置卡只有归档可见性；主 Host 没有通知配置；上一步已可入箱但尚不发 Windows 通知。页面没有受支持的插件原生投递方法。

#### Change

- [x] Red：扩展原生设置卡浏览器夹具，以可订阅的 Host 表单模拟 loading/unavailable、不可写、默认开、写入拒绝、保存成功回读；固定原归档行行为不变。Host 使用临时 profile 和假 `subprocess.spawn` 注入，断言开/关、重开、队列及超时。

~~~js
const control = page.getByRole('switch', { name: '系统通知' });
assert.equal(await control.getAttribute('aria-checked'), 'true');
await control.click();
await page.waitForFunction(() => window.notificationWrites.length === 1);
assert.deepEqual(await page.evaluate(() => window.notificationWrites), [['notifications', false]]);
~~~

- [x] Host 按 Claude 的 runtime-first 方式找当前 Harness 的 `@deepseek-ai/schemastery`（绝对 `process.argv[1]` 或 `process.execPath`，普通模块解析为后备）。仅有 `.volatile()` 时形成 schema；`profileContext.installAnchor` 继续用于注入后解析 Typert，不能作为模块加载前的依赖。

~~~js
const notificationField = Schema?.boolean?.().default(true);
export const Config = typeof notificationField?.volatile === 'function'
  ? Schema.object({ notifications: notificationField.volatile() })
  : undefined;
~~~

- [x] 只占用现有 `ui-skin-codex-style` 条目；可选 settings scope 的 effect 调用 `settings.configure({ auto: false }, ctx.fiber)`，卸载释放。初始化从 `config.notifications.get()` 读值；仅订阅本 fiber 的 `loader/volatile-update` 中 `notifications` 路径，普通更新仍交由宿主处理（见已批准调整）。用真实 DSH 验证设置写入已落盘且 Host 热更新；不以客户端快照代替 Host。若宿主缺少受支持的 schema/settings 能力，停用系统通道并禁用开关，保留收件箱。
- [x] Client 通过独立可选 `ctx.inject(['configForms'], …)` 取得 `configForms.get('ui-skin-codex-style')`，同步到设置卡、卸载清空。用 `useSource` 订阅快照；仅在 `status === 'ready' && writable` 且没有同一行保存请求时允许 `await form.set('notifications', next)`。以正式快照值渲染；返回 false 或抛错时显示独立 `ErrorLine`。行名「系统通知」，说明「会话完成时显示系统通知。关闭后仍可在侧栏查看消息。」复用 28×16 原生 Switch 和现有卡片类；不沿用归档的内存回退。设置 scope 卸载或切换时不接受旧保存操作的迟到 UI 回调。
- [x] 投递仅由步骤 2 的新提交触发。在收到事件时捕获开关值和投递代次，`append` 成功去重后才排队；开始时再检查代次和开关。队列串行、最多 100 个待发项；关闭时递增代次并清空待发项，避免文件写入途中关、开导致旧记录补发。已交给 Windows 的通知不撤回，失败不重试。缺服务、溢出或发送失败不阻塞应用内入箱。
- [x] 仅本地 Windows 桌面 Host 投递。优先 `DSH_DESKTOP_NODE_EXECUTABLE`；变量缺失时，仅在确认 Electron-as-Node 桌面形态时用 `process.execPath`。`toast.ps1` 只在当前用户和公共 Start Menu Programs 查找目标等于该可执行文件的 `.lnk`，读取 `System.AppUserModel.ID`，用 `ToastNotificationManager.CreateToastNotifier(aumid).Show(toast)`。找不到匹配则退出，不改权限、注册表或系统策略，不用其他应用身份。
- [x] Host 用固定通知标题和「会话已完成」正文，不发送会话标题/正文或自由命令；按 Claude 的方式写唯一临时 UTF-8 文本，在 PowerShell 中读入并用 XML DOM 文本节点填充，`finally` 清理本次文件。脚本由 `new URL('./notifications/toast.ps1', import.meta.url)` 相对部署模块定位，应用身份由脚本查找而不是由客户端传。可选 `subprocess` 作用域持有投递能力，不修改根部注入；只使用固定 argv，无 shell 拼接。约束示例（`controller` 在 5 秒 deadline 或卸载时 abort，结束时清除定时器）：

~~~js
const handle = subprocess.spawn({
  argv: [powershellPath, '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden',
    '-File', scriptPath, '-DesktopExecutable', desktopExe,
    '-TitleFile', titlePath, '-BodyFile', bodyPath],
  cwd: profileDir,
  stdio: { stdin: 'ignore', stdout: { maxBytes: 8192 }, stderr: { maxBytes: 8192 } },
  graceMs: 500,
  signal: controller.signal
});
const outcome = await handle.done;
if (outcome.exitCode !== 0) throw new Error('Windows 通知不可用');
~~~

#### Reason

宿主既保存偏好也消费偏好，无需在多窗口间选 sender，应用内消息也不依赖系统投递能力。

#### Risk

设置声明可能不被目标宿主投影，Electron 启动方式、AUMID、PowerShell 策略也可能不同。缺能力时不开网页通知、不假装保存成功；若真实 runtime 需要额外配置/文件或不同接口，先按 Plan Adjustment 停下。浏览器不能证明通知到达。

#### Verification

`npm run build`；`node --test scripts/test-notifications-host.mjs`；`node --test --test-name-pattern="notifications settings|archived settings" scripts/test-client.mjs`。先确认测试因无控件或投递行为而失败，再预期通过。用临时 DSH profile 实走表单验证 default、更新后不重启、关闭后重启仍关闭；模拟无 AUMID、spawn 抛错、超时、卸载、切换期间未发项丢弃，新记录仍能入箱。实机通知验收见 Step 5。

### Step 4 — 侧栏铃铛、未读点与消息面板

#### Target

`src/chrome.js`：`makeSidebarChrome` 的顶栏和浮动侧栏生命周期；`src/client.js`：可选 Remote source 注入；`src/notifications.js`：`createNotificationSource`、`NotificationPanel`；`assets/icons.json`：`notificationBell`；`src/style.css`：局部铃铛和面板样式。测试 `scripts/test-client.mjs`、`scripts/test-icon-assets.mjs`；构建生成 `lib/client.js`。

#### Current Behavior

侧栏 header 只有搜索。既有视图菜单和搜索分别管理自己的关闭与回焦，浮动侧栏有外点处理。已有宿主消息数据尚无侧栏呈现。

#### Change

- [x] Red：复用侧栏浏览器夹具注入 owner 流、标读替身、会话目录和归档集合；命名 `sidebar notifications` 的用例固定入口位置、初次打开不清未读、Escape 回焦：

~~~js
const bell = page.getByRole('button', { name: /^通知/ });
await bell.click();
const panel = page.getByRole('dialog', { name: '通知' });
await panel.waitFor({ state: 'visible' });
assert.deepEqual(await page.evaluate(() => window.notificationReadCalls), []);
await page.keyboard.press('Escape');
await panel.waitFor({ state: 'hidden' });
assert.equal(await bell.getAttribute('aria-expanded'), 'false');
assert.equal(await bell.evaluate(el => el === document.activeElement), true);
~~~

- [x] Green：`createNotificationSource()` 返回 `store`（`{ status: 'unavailable' | 'loading' | 'ready', items }`）、`start(scope): () => void`、`markRead(sessionId, seq): Promise<void>`。在侧栏已有作用域内再单独注入 `['remote', 'remote.codexStyleNotifications']`，对 `scope.remote.codexStyleNotifications.watch()` 的句柄异步迭代；在 `connection/reset` 时 dispose 旧流、清空旧列表并重新订阅。组件作用域卸载清理；远端快照/标读回执用代次忽略旧连接结果。失联显示不可用，不轮询，不显示其他连接残留数据。标读只传 `{ sessionId, seq }`，以 Host 后续快照为准，不乐观清空。
- [x] 在搜索左侧渲染真实铃铛按钮，保留搜索锚点和筛选。两按钮只在顶栏动作组按 24px tertiary 样式对齐；用 `PrototypeIcon` 渲染项目自绘 20×20 SVG。铃铛右上叠非交互小蓝点（初始 5 CSS px，浅色参考 `#007acc`，深色沿用局部强调色，以同缩放复核）；按钮可访问名称「通知」及未读数量，提供 `aria-haspopup="dialog"`、`aria-expanded` 和打开时的 `aria-controls`。图标和色点本身对读屏隐藏。可测的样式基线：

~~~css
.dsc-sidebar__header-actions .dsc-icon-button { width: 24px; height: 24px; }
.dsc-notification-trigger { position: relative; }
.dsc-notification-indicator {
  position: absolute; inset: 2px 2px auto auto;
  width: 5px; height: 5px; border-radius: 50%; corner-shape: round;
  background: var(--dsc-notification-indicator, #4c9bfe); pointer-events: none;
}
~~~

- [x] 用现有 `Popover`（`placement: 'bottom-end'`、`role: 'dialog'`、`keyboardMode: 'dialog'`、`localKeys: true`、`panelRef`），参考宽度 300 CSS px、视口限宽和限高、列表独立可滚动。表面复用 `--cx-popover-fill`（深 `#2d2d2d` / 浅白）、`--cx-elevation-menu`、局部 12px 圆角、14px 主文案/12px 时间与元信息。应用现成焦点和减少动效规则，不改全局 `.dsc-menu`。面板展示「通知」、加载、空态「暂无通知」、不可用和行错误；最新消息在前，标题从 `sessions.list` 读，时间用 `relativeTime`，用可 Tab 的普通按钮和语义列表，不伪装成命令菜单。不在打开或关闭面板时标读。
- [x] 会话目录和归档目录均已就绪、目标可见且未归档，才调用 `uiWorkspace.openSession(id)`。通过公开会话绑定确认内容已打开且目标仍为主会话后才标读；同步或异步失败均保留未读并显示行错误。标读拒绝可重试。同一条操作请求进行期间防重复；目录未就绪不误判目标删除。归档、删除、不可见目标显示「会话不可用」和「标为已读」，不调用导航或归档恢复。
- [x] 面板打开时用 `sidebar.hold()`，铃铛和 Portal 根参与浮动侧栏内部命中，与现有视图菜单等价；搜索、视图菜单、通知互斥。Escape 先关闭通知并回铃铛；外点不抢焦；离开 home、预览消失、窗口 blur 或卸载时按原侧栏规则关闭，迟到请求不得抢焦。复用 `Popover` 键盘与定位机制，不新增另一套全局监听。

#### Reason

入口在侧栏搜索旁，不在窗口标题栏。复用浮层、状态和导航可避免新增入口破坏搜索、归档与焦点行为。

#### Risk

Portal 被误当外点、同次 Escape 关两层、连接切换残留、归档被隐式恢复、窄窗溢出。仅让面板依赖现有目录快照，不改共享目录或全局弹层规则。

#### Verification

`npm run build`；`node --test --test-name-pattern="sidebar notifications|session completion dot" scripts/test-client.mjs`；`node --test scripts/test-icon-assets.mjs scripts/test-sidebar-pins.mjs scripts/test-sidebar-recents.mjs scripts/test-theme.mjs`。先明确入口/行为缺失导致 Red，再预期 Green。检查部署到停靠及浮动侧栏时 Portal 点击、键盘与焦点、开关搜索、菜单切换、连接重置、导航失败、无效会话标读、最后未读消失；回归归档、置顶和主题。

### Step 5 — 安装清单、全量回归与实机验收

#### Target

`scripts/install.mjs`：预检和复制；`scripts/test-install.mjs`：包与手动安装夹具；`package.json`：`scripts.test`。核对从 `scripts/build.mjs` 生成的 `lib/client.js`、`lib/host.js`、`lib/notifications-host.js`、`lib/notifications/toast.ps1`。

#### Current Behavior

npm 的 `files: ["lib", …]` 递归收录 `lib`，但手工安装使用显式 allowlist；工作树里能运行不代表包或安装目录包含脚本。

#### Change

- [x] Red：扩展安装夹具，断言缺每一个通知产物时在修改 profile 前失败、文件完整时临时安装后同时存在两个产物。包清单同样断言两项，并核对 JS 中的脚本相对路径。
- [x] Green：在安装器预检和复制共享同一组路径；保留当前 mkdir、备份和回退流程：

~~~js
const notificationFiles = ['lib/notifications-host.js', 'lib/notifications/toast.ps1'];
for (const file of notificationFiles) await access(resolve(source, file));
// 在既有复制文件数组中追加 ...notificationFiles；现有循环创建嵌套目录。
~~~

- [x] 将 `scripts/test-notifications-host.mjs` 加到现有 npm test 命令。不改包版本、exports、files、依赖或 lock。按 §5 做全量自动回归、打包清单和独立 Windows 测试 profile 验证。只记录本任务产生的差分；如其他文件同步变化，辨别来源，不覆盖、不擅自还原、不混入本任务。记录退出码、实际通过/跳过、截图条件和未验证项。

#### Reason

补齐源码、构建、npm 包和手工安装链路，否则会出现面板正常、装到用户目录后永远找不到 Toast 脚本的情况。

#### Risk

共享分支和夹具正被其它主题使用，不能复原或混入无关差分。包清单和浏览器通过均不代表 Windows 已收到通知，实机限制必须独立报告。

#### Verification

`npm run build`、`npm test`、`node --test scripts/test-install.mjs scripts/test-retirement.mjs`、`npm pack --dry-run --ignore-scripts --json`；构建和测试应退出 0，包清单包含两个新产物。用 `git diff --check` 查空白，逐项记录 §5 独立实机验收。

## 4. Changed Files Tracking

**实际改动（按工作树 Git 差分；无删除）：**

| File | Action | Change |
| --- | --- | --- |
| `assets/icons.json` | Modify | 添加 20×20 的自绘装饰铃铛。 |
| `docs/plans/2026-12-09-codex-session-notifications-implementation-plan.md` | Add | 保留批准计划，记录实际差分、契约调整和验收证据。 |
| `lib/client.js` | Modify | 从合并源码构建设置、侧栏与样式。 |
| `lib/host.js` | Modify | 构建生成，声明默认偏好并注册通知 Host。 |
| `lib/notifications-host.js` | Add | 构建生成通知 Host 模块。 |
| `lib/notifications/toast.ps1` | Add | 构建复制原生投递脚本。 |
| `package.json` | Modify | 仅将 Host 通知测试纳入 npm test。 |
| `scripts/build.mjs` | Modify | 拼接客户端通知模块，生成 Host 模块并复制 Toast 脚本。 |
| `scripts/install.mjs` | Modify | 用同一清单预检和复制两项通知产物。 |
| `scripts/test-client.mjs` | Modify | 覆盖计算圆度、原生设置快照、strict 参数、侧栏交互和异步导航。 |
| `scripts/test-host-signatures.mjs` | Modify | 核对 owner 流取消参数及标读签名。 |
| `scripts/test-icon-assets.mjs` | Modify | 验证铃铛尺寸、装饰性和使用处。 |
| `scripts/test-install.mjs` | Modify | 断言缺件中止、安装/回退及 npm 包内路径。 |
| `scripts/test-notifications-host.mjs` | Add | 覆盖已提交成功回合、去重、存储、授权、生命周期和投递。 |
| `src/chrome.js` | Modify | 添加搜索左侧铃铛，接入浮层互斥和焦点生命周期。 |
| `src/client.js` | Modify | 在现有配置页绑定开关，并可选挂载通知 Remote。 |
| `src/host.mjs` | Modify | 按当前宿主解析 Schemastery 和 Typert，接入通知模块。 |
| `src/notifications-host.mjs` | Add | 实现完成事件过滤、profile 收件箱、owner Remote 和 Windows 投递队列。 |
| `src/notifications.js` | Add | 建立设置快照、客户端收件箱、标读和会话内容确认。 |
| `src/notifications/toast.ps1` | Add | 查找匹配的 Start Menu AUMID，用 WinRT 发送固定文案。 |
| `src/style.css` | Modify | 恢复会话圆点曲率，添加局部铃铛、未读点和消息面板样式。 |

不改 `cordis.patch.yml`、`package-lock.json`、全局主题 token、归档/置顶/最近排序、正文和摘要、窗口标题栏、更新/账户通知、Claude 参考仓库或其他计划文档。构建若引入白名单外差分，查明来源，并按下述审批流程处理本任务新增范围；不覆盖或恢复已有无关改动。

## 5. Verification Checklist

### 主流程

- [ ] Windows DSH 新测试 profile 中，一个顶层成功回合出现一条原生横幅、一个系统通知中心条目和一条面板记录；图四位置有蓝点。打开面板未读不变；点选跳到正确会话并标读，最后一条标读后蓝点消失，已读记录仍在。（通知中心 0→1、收件箱记录已落盘；横幅及修复后安装版客户端待验。其余交互由 Playwright 夹具覆盖。）
- [x] 插件设置页只有一个「系统通知」开关，默认开启。关闭后新完成仍入应用内面板、无系统投递；重启后偏好、收件箱及已读状态保留；重开不补发旧通知。保存失败显示反馈且保持宿主实际值。归档开关表现不变。（真实 Host 配置与持久化，前端交互和拒绝路径由浏览器夹具覆盖。）
- [ ] 相同主题、语言、DPI/缩放对比图二/四和 Codex 有证据的控件；记录自定义消息面板没有原版逐像素基准，不以通用 Notification card 作为本面板截图。（已做深浅主题与 1.5 DPR 自动验证；同条件人工截图对照留验。）

### 关联流程与边界

- [x] 项目、最近、置顶、搜索、归档确认和撤销；等待、运行中、完成提示和行尾按钮优先级不变。窗口侧栏切换与 DSH 更新入口不受影响。
- [x] 停靠/浮动侧栏、窄窗、长标题、减少动效、深浅主题；铃铛/面板 Tab、Escape 回焦、外点和窗口失焦；切回搜索或视图菜单不打开两层、不抢焦。
- [ ] 多窗口/标签页、重连、重开侧栏、重启、重复事件、相邻的不同回合、两个 profile；历史/seed 不误发，普通 fork 新完成可发，子智能体、失败、取消、审批和提问等待不误发。（去重、重连及 profile 隔离已自动覆盖；真实多标签联动待验。）
- [x] 消息超 100 条、存储损坏/不可写、目录加载中、已归档、已删除、权限不可见、导航/标读失败、visitor 或无身份调用。只标读本 profile 的有效键，归档不被恢复；失效目标可标读。（Host 与浏览器夹具。）
- [ ] Windows 无快捷方式/AUMID、脚本禁止或超时、OS 勿扰、非桌面或非 Windows、开关关而后开；如无系统能力，主题和面板仍可用，关闭时清理尚未发送队列项。（缺能力、发送失败、超时和开关队列由夹具覆盖；未调整系统勿扰、脚本策略或快捷方式做实机测试。）

### Test / Build / Lint / Typecheck

- [x] **Test：** Step 1–5 定向验证先看 Red 的预期失败，再确认 Green；随后 `npm test`。使用本机 `DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'`，用已有 `DSC_PLAYWRIGHT_PATH` 或 `CODEX_PLAYWRIGHT_MODULE`，必要时设 `DSH_BROWSER_EXECUTABLE`；记录实际命令、通过和跳过，不把目标用例跳过当通过。（最终集成结果补于合并记录。）
- [x] **Build：** `npm run build` 与 `npm pack --dry-run --ignore-scripts --json`，确认 JS 和嵌套脚本都进包；用临时目录验证安装预检和复制结果。
- [x] **Lint：** 当前无专用 lint。检查 `git diff --check`、改动 JS/MJS 的 `node --check`、图标 JSON 解析，Windows 上用 PowerShell `Parser.ParseFile` 检查脚本语法；这些不声称是全量 lint。
- [x] **Typecheck：** 当前无专用 typecheck；执行 bundle 解析、宿主 Remote 签名与真实 DSH Gateway/表单验证，记录为接口检查，不新增类型工具链、不声称 typecheck 通过。
- [x] **实机证据：** Windows 横幅和通知中心分别核对；如未具备条件，记具体未验证项及限制，不能拿 fixture 的 fake spawn 或页面通知替代。（记录详见执行日志；不表示横幅验收通过。）

## Plan Adjustment

### 2026-12-09 — 已批准：记录基线间歇失败后继续

- **原计划：** 在干净的独立工作树跑通全量基线，再开始 Step 1。
- **新发现：** `226e302` 未改源码即出现 `scripts/test-body-work-steps.mjs` 展开动画断言失败；串行全量为 410/411 通过、无跳过，两个正文失败项的定向复跑均通过。
- **为什么需要调整：** 基线存在间歇失败，不能归入本功能回归。按用户确认，从 Step 1 继续做定向验证；最后重跑全量并单列该用例。
- **新增修改范围：** 无；不修改已有正文动画测试或实现。

### 2026-12-09 — 已批准：使用实际宿主的 volatile 更新事件

- **原计划：** 在 `apply` 读取已解析的布尔值，用 `internal/update` 更新投递偏好。
- **新发现：** 已安装 DSH `0.2.2-rc.5` 的 Schemastery 将 `.volatile()` 解析为稳定引用；`cordis-plugin-loader/src/config/entry.ts` 的 `_commitVolatile()` 原地更新引用后发出 `loader/volatile-update`，不经过 `internal/update`。
- **为什么需要调整：** 读取 `config.notifications.get()` 并只监听该字段的更新路径，关闭即清队列、递增代次；由宿主继续处理普通更新，不拦截重载。保留独立 profile 的真实热更新验收。
- **新增修改范围：** 无；调整只在 Step 3 已批准的 Host 与对应测试文件内，不改变配置表单、收件箱、Remote 或投递边界。

### 2026-12-09 — 已批准：为客户端标读请求声明 strict codec

- **原计划：** 通知客户端贡献使用纯 JSON 描述符，`markRead` 接收一个 `request` 参数。
- **新发现：** 真实 DSH `0.2.2-rc.5` 的 Client Gateway 在 `$mount` 调用 `requireStrictInputs`；`src-json` 请求使整个命名空间挂载失败，导致 `watch` 同样不可用。该检查不要求结果使用 strict，且 `watch` 无业务参数。
- **为什么需要调整：** 沿用本插件技能/图片批注的宿主 Zod 和 strict 参数描述符，保持 `{ sessionId, seq }` wire 形状、Host 签名、授权、返回类型和 UI 不变。
- **新增修改范围：** 无；只改白名单内 `src/notifications.js`、`scripts/test-client.mjs` 及重新生成的 `lib/client.js`。按用户要求继续实现并合入现有分支，安装版客户端和 Windows 横幅复验由用户完成；本次只运行自动化验证。

若再发现影响扩大、契约不符或须修改额外文件，先暂停，登记调整并等待批准。

## Execution Log

### Step 1 Completed

- **Changed:** `src/style.css`、`scripts/test-client.mjs`、`lib/client.js`。
- **Summary:** 仅覆盖完成点曲率，保留 8px 直径、右侧 9px 与行尾让位行为，不改变完成状态判定。
- **Verification:** ASAR CSS 浏览器 Red 读到 `superellipse(1.5)`；重建后定向 1/1；主题/最近会话 82/82，无跳过。

### Step 2 Completed

- **Changed:** `src/host.mjs`、`src/notifications-host.mjs`、`scripts/build.mjs`、两项 Host 测试、`lib/host.js`、`lib/notifications-host.js`。
- **Summary:** 仅从新提交的顶层成功事件追加 profile 收件箱，保留最近 100 条；仅 owner 能订阅和标读。
- **Verification:** Red 为模块缺失；Host 及签名 Green 9/9，构建和 `git diff --check` 退出 0。测试包含启动读写交错、重复键、普通 fork、子智能体排除、双 profile、存储失败和取消。

### Step 3 Completed

- **Changed:** `src/host.mjs`、`src/notifications-host.mjs`、`src/notifications/toast.ps1`、`src/client.js`、`src/notifications.js`、`scripts/build.mjs`、客户端/Host 测试及对应 `lib/` 产物。
- **Summary:** 默认开启、持久化且热更新的系统通知开关；禁用时只停止 Windows 投递。用匹配安装程序快捷方式的 AUMID 发送固定文案，投递失败不阻塞入箱。
- **Verification:** Red 为缺开关和未投递；设置浏览器 3/3、Host/签名 13/13，无跳过。独立 rc.5 profile 的 Gateway 验证了默认 `true`、同一 fiber 热更新为 `false`、关闭仍入箱、标读、重启后保持关闭和已读，以及再次热开启。未触碰日用 profile。

### Step 4 Completed

- **Changed:** `src/chrome.js`、`src/client.js`、`src/notifications.js`、`src/style.css`、`assets/icons.json`、客户端/图标回归、`lib/client.js`。
- **Summary:** 搜索左侧新增铃铛、蓝色未读点和可键盘操作的收件箱；打开面板不标读，归档/无权/已删除目标可标读但不导航。重连清除旧数据，面板关闭重开不允许重复发起在途操作。
- **Verification:** 缺铃铛的 Red 后，浏览器定向 7/7、侧栏/主题/图标 99/99。实装 rc.5 客户端试验发现 `src-json` 请求无法挂载；补 strict codec 红绿回归。只读审查后，核对 rc.5 的工作区基线和会话 `openState`：补两项失败复现，并验证目录均就绪且历史打开成功、目标仍为主会话之后才标读。覆盖保持在途按钮焦点、Escape、打开失败保留未读及重新打开面板防重。上述复核后通知定向 5/5，无跳过。

### Step 5 Completed — 分发与验收

- **Changed:** `scripts/install.mjs`、`scripts/test-install.mjs`、`package.json`、生成产物和本计划。
- **Summary:** 手工安装预检和复制共用同一清单；保留已有备份/回退，不改版本、exports、files、依赖、lock 或宿主补丁。
- **Verification:** Red 为缺件仍安装及安装未复制；Green 4/4，安装/退役 66/66。`npm run build`、`npm pack --dry-run --ignore-scripts --json`、`git diff --check`、JS/MJS `node --check`、图标及包 JSON 解析、源/分发 PowerShell `Parser.ParseFile` 均退出 0。包内包含 `lib/notifications-host.js` 和 `lib/notifications/toast.ps1`。
- **全量：** 使用安装版 ASAR 提供测试夹具、Playwright 无头 Chrome（`DSC_BROWSER_CHANNEL=chrome`），首次 432/432，完成 strict codec 和导航契约修复后 `npm test` 434/434，0 失败、0 跳过；基线曾间歇失败的正文展开动画在该轮通过。没有专用 lint/typecheck 命令。
- **Windows 实机边界：** 使用独立 rc.5 profile 在同一 fiber 重新开启并提交合成成功事件；Windows WinRT 通知中心匹配条目 0→1，未观察到横幅。首次真实浏览器挂载失败由自动回归覆盖修复，按用户要求不再打开本机 DSH 重测；最终安装版客户端、真实多窗口联动、同缩放图二/四人工对照及横幅交由用户确认。没有修改 Windows 通知权限或系统策略。

### 合并记录

目标为 `codex/codex-design-five-fixes`，以其 `c43fc45` 为合并基线。保留编辑器、模型选择和队列改动，同时合入通知模块与铃铛；图标清单合计 29 个，图标测试 13/13。`lib/client.js` 从合并后的源码重新构建。

- **集成候选验证：** `npm test` 453/453，0 失败、0 跳过；`npm run build`、包预览、语法检查、`git diff --check` 均退出 0；确认两项通知产物入包，并与对应源码逐字节一致。实机验收边界不变。
