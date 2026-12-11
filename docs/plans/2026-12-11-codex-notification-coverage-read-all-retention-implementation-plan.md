# Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Feature:** DSH 全量会话待处理通知、通知全部已读与通知保留期限

**Baseline:** `main @ 7cf165a`，版本 `0.5.11`，本机 DSH `0.2.2-rc.5`；计划生成时工作树干净。

**Goal:** 把 DSH 公开的完成和全部待处理交互接入插件通知收件箱与 Windows 系统通知，在通知窗口增加“全部标为已读”，并在插件设置页提供默认 3 天的通知保留期限清理。

**Architecture:** Host 收件箱升级为带稳定 `id` 和 `kind` 的 v2 记录，负责迁移、去重、保留期清理、owner-only RPC 和系统 Toast。Client 继续使用同一 Remote 流，并订阅公开的 `ctx.uiSession.sessionStatus` 捕获审批、提问、计划审阅及泛化待处理状态；UI 复用现有 Popover、设置卡、会话目录和 Windows Toast 队列。

**Tech Stack:** DSH `0.2.2-rc.5`、Cordis/Typert Remote、React + Portal、Node.js ≥20、Node `node:test`、Playwright/Chromium、Windows PowerShell WinRT Toast。不新增依赖。

## Global Constraints

- 执行前必须使用 `superpowers:using-git-worktrees` 从当前基线建立隔离执行工作树；若用户明确指定当前工作树，则以用户指令为准。
- 只修改本计划列出的范围；发现额外文件、接口不成立或范围扩大时，先追加 `Plan Adjustment` 并等待确认。
- 未获明确授权不得提交、推送、合并、发布或安装到日常 DSH profile。
- 保持现有架构与代码风格；不整包引入 Codex 设计站 CSS、图标库或新依赖。
- DSH 公开语义边界：完成事件来自 Host `session/event`；待处理通知来自 Client `ctx.uiSession.sessionStatus.pendingInteraction`。不读取 DSH 私有 Gateway 状态。
- `pendingInteraction` 在 DSH 中只发布同一 Session 最高优先级的一项；本计划不承诺枚举被遮蔽的并发低优先级请求。
- 保留期合法值固定为 `0 | 1 | 3 | 7 | 14 | 30`，默认 `3`；`0` 表示不按天数清理，现有 100 条硬上限仍保留。
- 所有新增 Remote 方法必须仅允许 profile owner 调用；客户端不得提交标题、正文、审批原因、问题正文、已读状态或任意系统命令。
- 所有行为改动遵循 Red → Green：先补失败测试，再改最小实现，再重新构建并运行验证。
- 当前 `package.json` 没有独立 `lint` 或 `typecheck` 脚本；不得新增工具链或声称运行了不存在的检查。

---

## 1. Goal

### 本次修改目标

1. 现有完成通知保持可用，并补齐 DSH 公开的待处理通知类型：
   - `approval`：等待审批；
   - `question`：等待回答；
   - `plan-review`：计划待审；
   - 未知第三方待处理类型：等待处理。
2. 通知窗口增加一键“全部标为已读”，只更新插件通知记录，不修改 DSH 会话行未读状态。
3. 插件设置页增加通知保留期限，默认 3 天；超期记录从持久化收件箱和 UI 中删除，避免长期累积。
4. 保持现有通知入口、搜索、视图菜单、浮动侧栏、打开会话、逐条标读、置顶、归档和 Undo 行为。

### 不包含

- 失败、取消、中断、阻塞或子智能体完成的额外通知。
- DSH 账户通知、桌面更新提醒、普通业务 Toast 的统一收件箱。
- 同一 Session 被 DSH 高优先级 `pendingInteraction` 遮蔽的其他并发请求枚举。
- DSH 全局设置页、插件市场、版本更新、安装器或发布流程改动。
- 通知删除、撤销、搜索、筛选、通知详情正文持久化或系统通知点击深链。
- Web Notification、非 Windows 系统通知、通知中心 URL 协议或 AUMID 注册表操作。
- 全局主题 token、通用菜单或 DSH 原生会话行状态重构。

### 成功标准

- [ ] 顶层成功完成、审批、普通提问、计划审阅和未知待处理状态各能在插件收件箱产生一条记录；同一事件不重复产生。
- [ ] 系统通知开启且 Windows Toast 能力可用时，每个新记录只尝试一次对应类型 Toast；关闭系统通知只停止 Toast，不阻止收件箱记录。
- [ ] 通知窗口头部有“全部标为已读”；无未读、快照未就绪或写入中时禁用；批量写失败显示错误且不伪造已读。
- [ ] `markAllRead` 之前已存在的通知可被标读；批量写之后到达的新通知仍为未读。
- [ ] 设置页可选择 `1/3/7/14/30/不清理`，默认 `3`；写入失败显示错误；在允许的宿主写入条件下重启后保留。
- [ ] 过期清理在装载、配置变更和下次收件箱变更时生效，并有一个按最早到期时间重排的单次定时器；不会以轮询方式常驻。
- [ ] 旧 v1 收件箱迁移到 v2 时保留有效记录的 `time/read/seq`，损坏行降级并告警，100 条硬上限不失效。
- [ ] 通知铃铛使用设计站 `icons-real.json` 的原版 20×20 `bell` 路径；未读点 6px；通知与设置 UI 在深/浅主题、窄窗、键盘和减少动效下可用。
- [ ] 现有完成预览、会话导航、置顶/归档、搜索/视图菜单互斥、归档设置和侧栏回归不新增失败。

### 已确认的语义边界

- “全量”按 DSH 公开 UI 状态解释，不按进程内通知总线解释。
- 当前完成通知仍只记录顶层成功完成；DSH `completionUnread` 可能包含失败/取消，本需求未要求改变该既有语义。
- “不清理”仅表示不按天数删除；现有最多 100 条记录的硬上限继续保留。
- 当前插件设置页指“自定义 → 插件 → DSH Codex Style → 设置”；不新增 DSH 全局设置分区。

---

## 2. Current Understanding

### 当前实现

| 环节 | 现有实现 | 本次影响 |
| --- | --- | --- |
| Host 触发 | `src/notifications-host.mjs::completionNoticeOf` 只接受顶层、非子智能体、`turn/end`、`reason.kind === 'completed'`。 | 保留完成触发；增加 Client 待处理触发 RPC。 |
| Host 收件箱 | `createNotificationInbox` 写入 `profile/codex-style-notifications/v1.json`，记录 `{ sessionId, seq, time, read }`，按 `(sessionId,seq)` 去重，最多 100 条。 | 升级为 v2 通用通知模型，增加迁移、保留期剪枝和批量已读。 |
| Host Remote | `applyNotificationsHost` 注册 `watch(signal)` 与 `markRead({sessionId,seq})`。 | 改为 `markRead({id})`，增加 `markAllRead()` 与 `recordInteraction({id,sessionId,kind})`。 |
| Windows Toast | `createWindowsToastQueue` 与 `src/notifications/toast.ps1` 已支持任意 UTF-8 标题/正文，当前只由完成事件调用。 | 扩展 Host 队列的 kind 文案，脚本不改。 |
| Client 来源 | `src/notifications.js::createNotificationSource` 验证旧帧、维护连接代次、逐条标读、按可见完成预览历史。 | 接受 v2 帧，增加批量已读、待处理 RPC 与待处理状态订阅。 |
| 通知入口/面板 | `src/chrome.js` 在搜索左侧渲染铃铛；`src/notifications.js::NotificationPanel` 打开时不自动标读，与搜索/视图菜单互斥。 | 入口位置和互斥语义保持；面板头部新增批量已读。 |
| 设置页 | `src/client.js::registerArchiveSettings` 注册唯一页面；`src/notifications.js::SystemNotificationsSetting` 只写 `notifications` 开关。 | 同一设置卡增加保留期限选择器；归档开关不变。 |
| DSH 状态 | `ctx.uiSession.sessionStatus` 提供 `running`、`pendingInteraction`、`completionUnread`；插件侧栏已消费，但通知 Host 未消费。 | 作为待处理通知的唯一公开数据源。 |
| 持久化配置 | Host `Config` 只投影 `.volatile()` 的 `notifications: boolean`；`configForms.set()` 写入 profile patch。 | 新增 `.volatile()` 的 `notificationRetentionDays`。 |
| 设计实现 | 当前铃铛为手绘近似 SVG，未读点 5px；面板只有标题；设置只有单个开关。 | 使用原版铃铛、6px 未读点、头部文字按钮、60px 设置行与 28px 胶囊选择器。 |

### 数据流 / 调用链

**当前完成链路**

`session/event(turn/end completed) → completionNoticeOf → v1 inbox append → Typert watch → NotificationPanel / unread dot → 用户打开会话后 markRead(sessionId, seq) → Windows Toast queue`

**目标链路**

```text
Host session/event(turn/end completed)
  → v2 completion record
  → inbox append(id 去重)
  → Typert watch

Client uiSession.sessionStatus.pendingInteraction
  → pendingNoticeId / normalize kind
  → recordInteraction({id, sessionId, kind})
  → Host v2 pending record + append
  → owner watch / unread dot / toast queue

NotificationPanel
  → markRead({id}) or markAllRead()
  → Host serialized mutation + watch snapshot

Settings configForms
  → notificationRetentionDays(0|1|3|7|14|30)
  → Host config getter + inbox setRetentionDays()
  → prune persisted records
```

### 现有可复用能力

- `src/client.js::Popover`、`Option`、`Icon`、`ErrorLine`、`Switch`。
- `src/notifications.js` 的连接代次、watch 全量快照、写操作防重和迟到结果保护。
- `src/notifications-host.mjs` 的原子保存、串行队列、watch 唤醒、owner-only 校验、标题投影清洗和 Toast 有界队列。
- `src/client.js` 的 `ctx.uiSession.sessionStatus` 读取方式；侧栏 completion tracker 已证明该数据源可用。
- `registerArchiveSettings` 的 `plugins.bundle.config` 注册和现有设置卡布局。

### 设计站点调查结论

- `design.md`：14px 基础字、12px 元信息、6px 未读点、蓝色只用于链接/焦点/未读/开启状态；按钮文案使用 “Mark all as read”。
- `codex-design.css` / `tokens.json`：设置组卡 16px 圆角、设置行约 60px、选择器为 28px 胶囊、设置卡内行分隔使用发丝线。
- `components/`、`real/`、`audit/`：选择器、Toggle、Settings group 和 Notification card 有对照证据；站内 Notification card 是系统通知样式，不是本插件的 Activity 式收件箱，不能作为逐像素 inbox 基准。
- `icons-real.json["bell"]` 提供原版 20×20 单路径铃铛 SVG；本次无需使用 Firefox 额外抓取图标。
- 页面截图确认设置行使用“左标题/说明，右控件”布局，主文案 14px，说明 12px，控件为胶囊或 28×16 开关。

### 关键不一致

- DSH 没有统一的“通知 API”。账户通知、更新提醒、业务 Toast 与 Session 待处理状态是不同机制；本计划只扩展 Session 通知。
- DSH `pendingInteraction` 只暴露每 Session 最高优先级一项；不能通过公开 API 获取被遮蔽的并发待处理项。
- DSH `completionUnread` 可能在失败/取消后也出现；现有 Host 通知只记录成功完成，本计划不擅自改变。
- 设计站没有与自定义通知收件箱一一对应的实机页面；只对已有证据的字体、表面、未读点、设置行和图标做对齐。

---

## 3. Implementation Steps

### Step 1 — 升级 Host 收件箱为 v2 并加入保留期清理

#### Target

- `src/host.mjs`
  - `notificationConfig`
  - `apply`
- `src/notifications-host.mjs`
  - 新增/修改：
    - `completionNoticeOf`
    - `makeCompletionNoticeId`
    - `createNotificationInbox`
    - 新增 `isSupportedRetentionDays`
- `scripts/test-notifications-host.mjs`

#### Current Behavior

- Host `Config` 只有 `notifications`。
- 收件箱固定 `version:1`，记录为 `{ sessionId, seq, time, read }`。
- 去重键为 `(sessionId,seq)`，没有通用通知 id 或类型。
- 装载、append、markRead 都不清理过期记录；只有 100 条上限。
- `completionNoticeOf` 返回旧记录形状。

#### Change

- [ ] 在 `src/host.mjs::notificationConfig` 中声明两个 volatile 字段：

```js
const DEFAULT_RETENTION_DAYS = 3
const RETENTION_DAYS = Object.freeze([0, 1, 3, 7, 14, 30])

const notifications = schema?.boolean?.().default(true)
const retention = schema?.union?.(
  RETENTION_DAYS.map(value => schema.const(value)),
)?.default(DEFAULT_RETENTION_DAYS)

if (typeof notifications?.volatile !== 'function'
  || typeof retention?.volatile !== 'function') return

return schema.object({
  notifications: notifications.volatile(),
  notificationRetentionDays: retention.volatile(),
})
```

- [ ] 在 `applyNotificationsHost` 中读取 live 配置，非法值回退 3：

```js
const retentionDays = () => {
  const value = config?.notificationRetentionDays?.get?.()
  return RETENTION_DAYS.includes(value) ? value : DEFAULT_RETENTION_DAYS
}

const inbox = createNotificationInbox({
  profileDir,
  onWriteError: report,
  retentionDays: retentionDays(),
})
```

- [ ] 将 v2 记录固定为：

```js
{
  id: string,
  sessionId: string,
  kind: 'completion' | 'approval' | 'question' | 'plan-review' | 'other',
  seq?: number,
  time: number,
  read: boolean,
}
```

- [ ] 稳定 id：

```js
const completionNoticeId = (sessionId, seq) =>
  `completion:${JSON.stringify([sessionId, seq])}`
```

- [ ] `completionNoticeOf` 改为返回：

```js
{
  id: completionNoticeId(sessionId, seq),
  sessionId,
  kind: 'completion',
  seq,
  time,
  read: false,
}
```

- [ ] 继续使用现有文件 `profileDir/codex-style-notifications/v1.json`，但文件内部 `version` 升为 `2`。装载时：
  - `version === 2`：校验 `id/sessionId/kind/time/read`；`completion` 额外要求合法 `seq`。
  - `version === 1`：将 `{sessionId,seq,time,read}` 迁移为上述 completion 记录；其中 `id` 使用 `completionNoticeId(sessionId,seq)`。
  - 按 `id` 去重；丢弃损坏行并调用 `onWriteError`。
  - 装载完成后按当前 `retentionDays` 剪枝，再应用 `INBOX_LIMIT = 100`。
  - 迁移或剪枝导致数组变化时，以 `{ version: 2, items }` 原子写回。

- [ ] 保留期语义：

```js
const DAY_MS = 86_400_000

function expired(row, days, at) {
  return days > 0 && at - row.time >= days * DAY_MS
}
```

- [ ] `createNotificationInbox` 增加：
  - `setRetentionDays(days): Promise<number>`：更新内存策略并串行剪枝，返回删除数量。
  - `prune(): Promise<number>`：按当前策略删除过期项；只有实际变化才保存和发布。
  - 在装载后、`setRetentionDays`、`append`、`markRead`、`markAllRead` 之前复用剪枝逻辑。
  - 每次 `publish` 后安排一个“最早到期”定时器：

```js
const oldest = items.at(-1)
const delay = Math.min(
  2_147_483_647,
  Math.max(0, oldest.time + retentionDays * DAY_MS - now()),
)
expiryTimer = setTimeout(() => {
  void prune().catch(report).finally(scheduleExpiry)
}, delay)
expiryTimer.unref?.()
```

  - `retentionDays === 0` 或空列表时取消定时器。
  - `dispose` 清除定时器，并保持现有 `closed/wakeAll/tail` 语义。

- [ ] 现有 `watch` 首帧必须是装载、迁移和剪枝后的最新快照；慢消费者仍只拿完整替换帧。

- [ ] 更新 Host 配置热更新监听：
  - `notifications` 路径只同步 Toast 开关。
  - `notificationRetentionDays` 路径调用 `inbox.setRetentionDays(retentionDays())`。
  - 两类事件都只订阅当前插件 fiber 的非全局 `loader/volatile-update`。

#### Reason

通用 `id/kind` 是表示审批、提问和第三方待处理的前提；保留期必须在 Host 持久层执行，不能只过滤 UI，否则磁盘记录仍会无限增长。

#### Risk

- 迁移错误会丢失旧通知或已读状态；必须以测试覆盖 v1 行、重复行、损坏行和时间边界。
- 完整文件重写与保留期定时器可能互相竞争；所有变更必须复用同一串行队列。
- 定时器不得阻止 Host 退出；必须 `unref()`，并在 dispose 清理。
- `v1.json` 文件名与内部 version 2 的差异是刻意兼容选择，不新增第二份路径迁移。

#### Verification

先运行：

```bash
node --test scripts/test-notifications-host.mjs
```

先确认新增用例因旧 v1 无 `id/kind`、无保留期 API 而失败。实现后至少覆盖：

- `completionNoticeOf` 返回 `kind:'completion'` 和稳定 id。
- v1 文件成功迁移到 version 2，已有 `read/time/seq` 不变。
- 非法行、重复 id、100 条上限和损坏 JSON 降级。
- `0/1/3/7/14/30` 保留值；`0` 不按年龄删除。
- 精确边界：恰好到达保留期即过期删除。
- 装载、`setRetentionDays` 和 append 前均会清理。
- 写盘失败时内存行为和告警与现有契约一致。
- `dispose` 后定时器和 watch 均结束。

预期通过后再运行：

```bash
node --test scripts/test-host-signatures.mjs
```

此时 Host 签名测试仍可能因 Remote 尚未扩展而在下一步更新。

---

### Step 2 — 扩展 Host Remote、批量已读与全类型 Windows Toast

#### Target

- `src/notifications-host.mjs`
  - `createWindowsToastQueue`
  - `applyNotificationsHost`
  - `CodexStyleNotifications.watch`
  - `CodexStyleNotifications.markRead`
  - 新增 `CodexStyleNotifications.markAllRead`
  - 新增 `CodexStyleNotifications.recordInteraction`
- `scripts/test-notifications-host.mjs`
- `scripts/test-host-signatures.mjs`

#### Current Behavior

- Remote 只有 `watch(signal)` 和 `markRead({sessionId,seq})`。
- 只有 `append` 返回 true 时才会投递完成 Toast。
- Toast 只有“会话已完成”。

#### Change

- [ ] `createNotificationInbox` 增加按 id 操作：

```js
markRead(id) {
  if (closed) return Promise.reject(new Error('通知收件箱已关闭'))
  return enqueue(async () => {
    const index = items.findIndex(row => row.id === id)
    if (index === -1 || items[index].read) return
    const next = items.slice()
    next[index] = { ...next[index], read: true }
    await save(next)
    publish(next)
  })
}

markAllRead() {
  if (closed) return Promise.reject(new Error('通知收件箱已关闭'))
  return enqueue(async () => {
    let count = 0
    const next = items.map(row => {
      if (row.read) return row
      count += 1
      return { ...row, read: true }
    })
    if (count === 0) return 0
    await save(next)
    publish(next)
    return count
  })
}
```

- [ ] `applyNotificationsHost` 中统一新增记录与 Toast：

```js
const appendRecord = async record => {
  const ticket = toast?.capture()
  const sessionTitle = ticket === undefined ? '' : readTitle?.(record.sessionId) ?? ''
  const added = await inbox.append(record)
  if (added && ticket !== undefined) toast.enqueue(ticket, sessionTitle, record.kind)
  return added
}
```

读取标题的投影必须同时注入 `sessions` 与 `sessionProjections`，由 Session id 反查 Session：

```js
ctx.inject(['sessions', 'sessionProjections'], scope => {
  const provider = scope.sessionProjections
  if (typeof provider?.snapshot !== 'function'
    || typeof scope.sessions.get !== 'function') return
  scope.effect(() => {
    const read = sessionId => readWindowsSessionTitle(
      session => provider.snapshot(session, ['title'])?.values?.title,
      scope.sessions.get(sessionId),
    )
    readTitle = read
    return () => {
      if (readTitle === read) readTitle = undefined
    }
  }, 'codex-style: Windows notification session title')
})
```

完成监听把 `session.id` 交给同一标题读取器；待处理 RPC 使用请求中的 `sessionId`。

- [ ] Windows Toast 文案固定映射：

```js
const WINDOWS_NOTIFICATION_TEXT = {
  completion: '会话已完成',
  approval: '等待审批',
  question: '等待回答',
  'plan-review': '计划待审',
  other: '等待处理',
}
```

- [ ] 队列方法改为：

```js
enqueue(ticket, sessionTitle, kind) {
  if (!current(ticket) || pending.length >= INBOX_LIMIT) return
  pending.push({ ticket, sessionTitle, kind })
  schedule()
}
```

- [ ] `drain()` 使用：

```js
const label = WINDOWS_NOTIFICATION_TEXT[kind] ?? WINDOWS_NOTIFICATION_TEXT.other
await writeFile(titlePath, sessionTitle ? label : 'DSH Codex Style', ...)
await writeFile(bodyPath, sessionTitle || label, ...)
```

- [ ] `recordInteraction` 只接受待处理元数据；Host 不引入 zod，使用现有本地校验风格：

```js
async recordInteraction(request) {
  if (this.ctx.invocation?.peer?.principal?.kind !== 'owner') {
    throw new Error('通知仅对当前 profile 所有者开放')
  }
  const id = request?.id
  const sessionId = request?.sessionId
  const kind = request?.kind
  if (typeof id !== 'string' || id.length === 0 || id.length > 1024
    || !id.startsWith('pending:')
    || typeof sessionId !== 'string' || sessionId.length === 0 || sessionId.length > 256
    || !['approval', 'question', 'plan-review', 'other'].includes(kind)) {
    throw new Error('无效的待处理通知')
  }
  const record = { id, sessionId, kind, time: Date.now(), read: false }
  const added = await appendRecord(record)
  return { added }
}
```

- Host 自行设置 `time: Date.now()`、`read: false`；不接受标题、正文、时间、read、环境路径。
- 返回 `{ added: boolean }`。

- [ ] owner-only 检查保持与现有 `watch/markRead` 一致；新增两个方法也必须在读取或写入前检查：

```js
if (this.ctx.invocation?.peer?.principal?.kind !== 'owner') {
  throw new Error('通知仅对当前 profile 所有者开放')
}
```

- [ ] `markRead` 请求改为：

```js
{ id: string }
```

- [ ] `markAllRead()` 无参数；成功后返回 `{ read: count }`。写盘失败必须 reject，并将状态保持未读。

- [ ] 注册四个 Remote：

```js
Remote({ mode: 'stream' })(CodexStyleNotifications.prototype.watch, mark('watch'))
Remote(CodexStyleNotifications.prototype.markRead, mark('markRead'))
Remote(CodexStyleNotifications.prototype.markAllRead, mark('markAllRead'))
Remote(CodexStyleNotifications.prototype.recordInteraction, mark('recordInteraction'))
```

- [ ] 现有完成监听改为构造 v2 记录并走同一 `appendRecord`/Toast 分支。
- [ ] 通知开关只控制 Toast；收件箱记录与保留期清理不受开关影响。

#### Reason

待处理状态由 Client 观测，但只有 Host 能可靠去重、持久化和决定是否发一次系统通知。批量已读必须由 Host 原子完成，避免客户端按行 N 次写入产生中间状态。

#### Risk

- 同一待处理请求可能被多个窗口看到；Host 以稳定 id 去重，只有第一次 append 发 Toast。
- 批量已读与并发 append 的排序决定新记录是否未读；必须由同一串行队列保证。
- 旧 Client 若与新 Host 混用会发送旧的 `markRead` 结构并失败；插件升级必须同时更新 Client/Host 构建产物。
- Toast 文案是固定常量，不能使用问题或审批正文，避免敏感内容进入系统通知。

#### Verification

更新 `scripts/test-host-signatures.mjs` 的预期为：

```js
assert.deepEqual(marked, [
  ['watch', 'stream', ['signal']],
  ['markRead', undefined, ['request']],
  ['markAllRead', undefined, []],
  ['recordInteraction', undefined, ['request']],
])
```

运行：

```bash
node --test scripts/test-notifications-host.mjs scripts/test-host-signatures.mjs
```

覆盖：

- `completion/approval/question/plan-review/other` 五种标题与回退文案。
- 同一 pending id 重复提交只入箱一次、只 Toast 一次。
- 多窗口模拟：两个 owner 提交同一 id，`added` 一次 true、一次 false。
- 批量已读：全部当前未读变为已读；无未读时幂等；写入失败保持未读。
- 批量已读与 append 交错时，后到记录仍为未读。
- 非 owner/无身份不能 watch、markRead、markAllRead 或 recordInteraction。
- 非法 id、非法 kind、缺字段、超长字段被拒绝。
- 保留期配置热更新会触发清理，但不重挂 Host 或重发历史 Toast。
- 系统通知开关关闭时，recordInteraction 仍入箱但不 spawn。

---

### Step 3 — 升级 Client Remote 协议并接入 DSH 待处理状态

#### Target

- `src/notifications.js`
  - `mountNotificationsRemote`
  - `createNotificationSource`
  - 新增 `normalizeNotificationKind`
  - 新增 `pendingNoticeId`
  - 新增 `pendingNoticeOf`
  - 新增 `startPendingNotifications`
  - `useNotificationPreviews`
  - `notificationKey` / `notificationConnections` 相关行键
- `src/client.js`
  - `apply` 中现有 `scope.inject(['remote', 'remote.codexStyleNotifications'], ...)`
- `scripts/test-client.mjs`

#### Current Behavior

- `$mount` 只有 `watch`、`markRead`。
- watch 只接受 `{sessionId,seq,time,read}`。
- `markRead(sessionId,seq)` 以 `sessionId+seq` 作为 key。
- 没有 `markAllRead` 状态或待处理状态订阅。
- 预览逻辑对每一可见行都可发起历史请求。

#### Change

- [ ] 在 `mountNotificationsRemote` 中把参数验证拆为：

```js
const idRequest = z.object({
  id: z.string().min(1).max(1024),
}).strict()

const interactionRequest = z.object({
  id: z.string().min(1).max(1024),
  sessionId: z.string().min(1).max(256),
  kind: z.enum(['approval', 'question', 'plan-review', 'other']),
}).strict()
```

并注册：

```js
{ ...descriptor('markRead'), parameters: [{ name: 'request', wire: 'request', source: 'json', codec: ... }] }
{ ...descriptor('markAllRead'), parameters: [] }
{ ...descriptor('recordInteraction'), parameters: [{ name: 'request', ... }] }
```

- [ ] watch 帧严格验证：
  - `id` 为非空字符串，最多 1024；
  - `sessionId` 非空，最多 256；
  - `kind` 属于五种固定值；
  - `time` 为有限非负整数；
  - `read` 为 boolean；
  - `kind === 'completion'` 时 `seq` 必须为安全非负整数；
  - 非 completion 行不得依赖 `seq`。

- [ ] `notificationKey` 改为 `item => item.id`；行 key 仍附带连接 generation：

```js
const notificationRowKey = item =>
  `${notificationConnections.get(item)}:${item.id}`
```

- [ ] `createNotificationSource` 增加：
  - `markRead(id): Promise<void>`，请求 `{ id }`；
  - `markAllRead(): Promise<void>`；
  - `allRead` snapshot，状态为 `{ pending: boolean, error: string }`；
  - `recordInteraction(record): Promise<void>`。
- [ ] 连接 reset 或 dispose 时：
  - 清空逐行 actions；
  - 清空 `allRead`；
  - 中止在途流；
  - 不保留旧连接结果。

- [ ] `markAllRead` 同一连接最多一个在途写；成功后仍以 Host watch 快照为权威，不本地伪造全部已读。

- [ ] 新增待处理跟踪：

```js
function normalizeNotificationKind(kind) {
  return ['approval', 'question', 'plan-review'].includes(kind)
    ? kind
    : 'other'
}

function pendingNoticeId(sessionId, pending) {
  const kind = normalizeNotificationKind(pending.kind)
  const identity = typeof pending.callId === 'string' && pending.callId.length > 0
    ? pending.callId
    : pending.key
  return `pending:${JSON.stringify([kind, sessionId, identity])}`
}
```

```js
function pendingNoticeOf(sessionId, pending) {
  if (!pending || typeof pending.key !== 'string' || pending.key.length === 0) return null
  return {
    id: pendingNoticeId(sessionId, pending),
    sessionId,
    kind: normalizeNotificationKind(pending.kind),
  }
}
```

- [ ] 跟踪器只订阅公开状态来源：

```js
const unsubscribe = scope.uiSession.sessionStatus.subscribe(sync)
const offReset = scope.on('connection/reset', sync)
sync()
```

`sync()` 规则：
  - 遍历 `sessionStatus.getSnapshot()`；
  - 无 `pendingInteraction`：删除该 Session 的本地 seen；
  - 有 pending 且 id 与本地 seen 不同：先写 seen，再 `recordInteraction(record)`；
  - 提交失败且 seen 仍指向该 id 时删除 seen，允许下一次同步重试；
  - 同一 id 不重复提交；
  - 仅提交 `{id,sessionId,kind}`，不提交题目、原因、标题或时间。

- [ ] 在 `src/client.js` 现有通知注入中启动：

```js
scope.inject(['remote', 'remote.codexStyleNotifications', 'uiSession'], inner => {
  inner.effect(() => notifications.start(inner), 'codex-style: notification inbox')
  inner.effect(() => notifications.startPending(inner), 'codex-style: pending notifications')
})
```

`startPending` 内部只在 Remote 服务可用后记录；连接 reset 时重新同步。

- [ ] 预览逻辑加硬条件：

```js
if (row.item.kind !== 'completion'
  || !Number.isSafeInteger(row.item.seq)) return
```

只对 completion 行发 `session/events`，待处理行显示静态状态，不发历史请求。

#### Reason

DSH 的待处理状态存在于 Client；Host durable 事件无法覆盖审批、提问和计划审阅。复用 `uiSession.sessionStatus` 是唯一公开且已被插件证明可用的数据源。

#### Risk

- `pendingInteraction` 的 approval `key` 可能按页面实例计数；有 `callId` 时使用 `callId`，无 `callId` 时跨窗口仍可能生成不同 id。
- 状态快照可能在 Remote 未就绪时出现；必须等 Remote 注入后再启动跟踪。
- 连接 reset 会重新发布待处理状态；Host id 去重必须吸收重复提交。
- `markAllRead` UI 不能在 Host 快照未到前把行改读；必须以 watch 快照为准。
- watch 严格校验会让旧 Host 帧失效；构建产物必须同步升级。

#### Verification

先扩展 `scripts/test-client.mjs` 夹具：
- `ctx.uiSession.sessionStatus` 暴露可变 store；
- fake Remote 增加 `recordInteraction`、`markAllRead`，记录请求参数；
- `notificationSnapshot` 包含 `notificationRetentionDays`；
- 行数据使用 v2 形状。

新增/更新测试：

- `pending notifications records each exposed interaction type once`
  - 依次推入 `approval`、`question`、`plan-review`、未知 kind；
  - 断言 `recordInteraction` 参数分别为对应 kind，未知为 `other`。
- `pending notifications deduplicates stable ids and retries after reset`
  - 同一 pending 连续发布两次只调用一次；
  - 失败后连接 reset 可重试。
- `notification mark-all-read uses one host mutation and waits for snapshot`
  - 点击前不乐观改读；
  - 调用一次 `markAllRead()`；
  - 失败显示错误，成功后才清未读。
- `notification rows use id for mark-read`
  - 断言 `markRead` 收到 `{id}`。
- `non-completion notifications never request message previews`
  - 推送待处理行并确认历史调用数为 0。
- 现有 completion preview、浮动侧栏、焦点、置顶/归档用例全部更新为新 key/id 并保持通过。

运行：

```bash
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
DSC_BROWSER_CHANNEL=chrome \
node --test --test-name-pattern='notifications settings|sidebar notifications' scripts/test-client.mjs
```

跳过不能视为通过。

---

### Step 4 — 通知面板一键已读、通知类型 UI、保留期限设置与图标对齐

#### Target

- `src/notifications.js`
  - `SystemNotificationsRow`
  - 新增 `RetentionSetting`
  - 新增 `RetentionSelect`
  - `NotificationRow`
  - `NotificationPanel`
- `src/style.css`
  - `.dsc-notification-*`
  - `.dsc-archive-settings*`
  - 新增 `.dsc-settings-select*`
- `assets/icons.json`
  - `notificationBell`
- `THIRD_PARTY_NOTICES.md`
- `scripts/test-client.mjs`
- `scripts/test-icon-assets.mjs`
- `scripts/test-theme.mjs`

#### Current Behavior

- 面板 h2 无操作按钮，所有行只有逐条已读。
- 完成行显示标题和正文预览；不可用行显示“会话已完成”。
- 设置卡只有“显示已归档对话”和“系统通知”一行开关。
- 未读点为 5px；铃铛是手绘近似路径。
- 设置选择器不存在。

#### Change

- [ ] 面板头部改为标题 + 文字按钮：

```js
h('div', { className: 'dsc-notification-panel__header' },
  h('h2', null, '通知'),
  h('button', {
    type: 'button',
    className: 'dsc-notification-read-all',
    disabled: snapshot.status !== 'ready' || unreadCount === 0 || allRead.pending,
    onClick: markAllRead,
  }, '全部标为已读'))
```

- [ ] 面板读取 `source.allRead`：
  - 在列表上方显示 `ErrorLine`；
  - 成功或失败都以状态快照/错误提示为准；
  - 打开、关闭、Escape 不自动标读；
  - 批量已读后不关闭面板。

- [ ] UI 通知类型文案固定：

```js
const NOTICE_KIND_TEXT = {
  completion: '会话已完成',
  approval: '等待审批',
  question: '等待回答',
  'plan-review': '计划待审',
  other: '等待处理',
}
```

- [ ] 正常行：
  - `completion`：标题 + 现有本轮正文预览；
  - 其他 kind：标题 + `NOTICE_KIND_TEXT[kind]` 静态说明；
  - 预览缺失仍显示“暂无消息预览”；
  - 不可用目标仍可显式标读。

- [ ] 系统通知说明改为：

```text
会话完成或等待你处理时显示系统通知。关闭后仍可在侧栏查看消息。
```

- [ ] 保留期限 UI 固定选项：

```js
const RETENTION_OPTIONS = [
  [1, '1 天'],
  [3, '3 天'],
  [7, '7 天'],
  [14, '14 天'],
  [30, '30 天'],
  [0, '不清理'],
]
```

- [ ] 设置行结构：
  - 标签“通知保留期限”；
  - 说明“超过所选期限的通知记录会被自动清理。默认 3 天。”；
  - 右侧胶囊按钮显示当前值；
  - 点击后使用现有 `Popover` + `Option`，`placement: 'bottom-end'`、`width: 160`、`localKeys: true`；
  - 每个 Option 为 `menuitemradio`，选中项带 check；
  - 选择值后关闭面板并 `binding.form.set('notificationRetentionDays', value)`；
  - 与系统通知共享 `pending`/替换表单保护，但错误文案区分“无法更改系统通知”和“无法更改通知保留期限”。

- [ ] 设置值渲染：
  - `snapshot.status === 'ready' && snapshot.writable` 才允许写；
  - `notifications` 必须为 boolean；
  - `notificationRetentionDays` 必须属于 `0/1/3/7/14/30`，否则控件禁用；
  - 默认缺失但 form 可用时显示 `3 天`，不擅自写入配置。

- [ ] 设置行 CSS：

```css
.dsc-archive-settings__row--divided {
  border-block-start: 1px solid var(--cx-border-l1);
}

.dsc-archive-settings__label small {
  display: block;
  margin-top: 2px;
  color: var(--cx-text-2);
  font-size: 12px;
  line-height: 16px;
}

.dsc-settings-select {
  box-sizing: border-box;
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 8px 0 10px;
  border: 0;
  border-radius: var(--cx-radius-full);
  background: var(--cx-window-secondary-fill);
  box-shadow: inset 0 0 0 .5px var(--cx-window-secondary-edge);
  color: var(--cx-text);
  font: 13px/20px var(--cx-font-sans);
}

.dsc-settings-select:is(:hover, :focus-visible) {
  background: var(--cx-window-secondary-hover);
}

.dsc-settings-select:focus-visible {
  outline: 2px solid var(--cx-focus);
  outline-offset: 2px;
}
```

- [ ] 通知面板 CSS：
  - 头部 `display:flex; align-items:center; justify-content:space-between; gap:8px;`；
  - 文字按钮使用 12px、secondary 色、24px 最小命中区、8px 内边距、6px 圆角；
  - 禁用态使用 tertiary 色且 `cursor: default`；
  - 未读点改为 `6px × 6px`，`background: var(--cx-accent-soft)`；删除现有 5px 与浅色 `#007acc` 覆盖；
  - 保留 `corner-shape: round`、焦点环、减少动效和文本溢出处理。

- [ ] 在 `assets/icons.json` 中替换 `notificationBell`：
  - 从 `https://codex-design.beacon.host/icons-real.json` 的 `bell.svg` 取原版 path；
  - 输出必须为单 path，保持 `viewBox="0 0 20 20"`、`width="20" height="20"`、`fill="currentColor"`、`aria-hidden="true"`；
  - 不保留手绘的 stroke 铃铛路径；
  - 不新增图标库或远程运行时依赖。

- [ ] 更新 `THIRD_PARTY_NOTICES.md`：
  - 当前“图标、组件及样式由本项目实现”的表述不能继续覆盖原版铃铛；
  - 增加 notificationBell 来自 Codex/ChatGPT 桌面 UI 字形的来源说明，并明确项目与 OpenAI 无隶属或授权关系。

- [ ] 测试：
  - `notifications settings` 扩展为两字段，验证默认 3 天、六个选项、`不清理` 写 0、写失败错误、旧 form 替换不接受迟到结果。
  - `sidebar notifications opens...` 验证“全部标为已读”只在 ready 且有未读时启用。
  - 批量已读后未读点消失；随后新推送保持未读。
  - 待处理行文案正确，completion 预览仍正确。
  - 触发器铃铛 20×20，未读点 6×6。
  - 设置卡行分隔、选择器高度 28px、胶囊圆角、说明 12px。
  - 浅/深主题、窄视口、键盘 Enter/Space/Escape、减少动效。

运行：

```bash
node --test scripts/test-icon-assets.mjs scripts/test-theme.mjs
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
DSC_BROWSER_CHANNEL=chrome \
node --test --test-name-pattern='notifications settings|sidebar notifications' scripts/test-client.mjs
```

#### Reason

这是用户直接要求的第二个和第三个功能入口；同时复用既有面板和设置卡，避免新增页面和重复状态源。

#### Risk

- 选择器 Popover 的 Portal 可能被设置弹窗视作外点；必须使用 `Popover` 的 existing root/escape 语义并测试。
- 批量已读按钮在无未读时禁用，不能造成键盘焦点丢失或布局跳动。
- 过期记录删除包括未读项；设置说明必须准确。
- 原版铃铛 SVG 涉及第三方 UI 资产来源，必须保留来源说明。
- 只改通知局部 CSS，避免 6px 蓝点或选择器规则影响其他菜单和开关。

#### Verification

- 视觉断言：铃铛 20×20；未读点 6×6 且颜色随主题；设置选择器 28px 高；设置行支持 12px 说明；面板头部按钮可被键盘聚焦。
- 功能断言：全部已读只发一次 Host 调用；失败保留未读；成功由 watch 快照清未读；新到通知未读。
- 边界：空列表、不可用快照、不可写、非法保留值、长标题、窄窗、减少动效、深浅主题。
- 运行图标/主题测试与通知浏览器测试，0 相关跳过。

---

### Step 5 — 构建、更新产物与全量验证

#### Target

- 运行 `npm run build`，生成：
  - `lib/client.js`
  - `lib/host.js`
  - `lib/notifications-host.js`
- 更新本计划中的 `## 4. Changed Files Tracking` 与 `## Execution Log`。
- 完成全量测试、包清单和差分检查。

#### Current Behavior

- `lib/` 是 DSH 实际加载的构建产物，必须由源码构建产生。
- 构建脚本已经拼接 `src/notifications.js`，并复制 `src/host.mjs`、`src/notifications-host.mjs`；本需求不新增文件，预计无需改 `scripts/build.mjs` 或安装器。
- `lib/notifications/toast.ps1` 无需修改。

#### Change

- [ ] 在运行 `npm run build` 前确认目标工作树只含本计划范围内的修改。
- [ ] 构建后核对仅允许的生成产物发生变化。
- [ ] 按实际修改逐项更新 Changed Files Tracking；不得事后猜测。
- [ ] 为每个完成的 Step 填写 Execution Log。
- [ ] 不更新版本号、README、CHANGELOG、依赖、lockfile、`cordis.patch.yml`、安装器或发布包；除非用户另行要求。

#### Reason

Host/Client 协议和收件箱版本必须同时进入实际 bundle；只改源码没有交付意义。

#### Risk

- 构建可能刷新版本标记或已存在的无关差异；必须逐文件核对。
- 浏览器测试依赖本机 ASAR/Chromium；跳过项不能写成通过。
- 真实 Windows Toast 和实机桌面外观不能由 headless 测试完全证明。

#### Verification

完整执行第 5 节命令并记录：

- 实际通过的测试数；
- 失败、取消、跳过数量；
- 浏览器和 ASAR 路径；
- 构建文件列表；
- `git diff --check`；
- 未覆盖的真实桌面验证项。

---

## 4. Changed Files Tracking

> 以下为最终实际修改记录，依据 `git diff --stat main...HEAD` 与执行结果填写。

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-11-codex-notification-coverage-read-all-retention-implementation-plan.md` | Add | 保存正式执行计划、实际文件清单和执行记录。 |
| `src/host.mjs` | Modify | 增加 `notificationRetentionDays` volatile 配置和保留期常量。 |
| `src/notifications-host.mjs` | Modify | 升级 v2 收件箱、v1 迁移、保留期剪枝/定时器、四种 Remote、批量已读和全类型 Toast。 |
| `src/notifications.js` | Modify | 接入 v2 Remote 协议、待处理状态订阅、全部已读、类型文案、保留期选择器和设置行。 |
| `src/client.js` | Modify | 在通知 Remote 就绪作用域内启动待处理通知跟踪。 |
| `src/style.css` | Modify | 增加通知头、全部已读按钮、6px 未读点、分栏设置行和 28px 选择器样式。 |
| `assets/icons.json` | Modify | 将 `notificationBell` 替换为设计站原版 20×20 Codex 铃铛路径。 |
| `THIRD_PARTY_NOTICES.md` | Modify | 记录通知铃铛字形的来源与权属边界。 |
| `scripts/test-notifications-host.mjs` | Modify | 覆盖 v2 迁移、全部保留期、定时器、批量已读、四类待处理与 Toast。 |
| `scripts/test-host-signatures.mjs` | Modify | 覆盖四个 gateway-valid Remote 方法签名。 |
| `scripts/test-client.mjs` | Modify | 覆盖 Remote codec、待处理订阅、全部已读、类型文案、选择器、v2 行和导航回归。 |
| `scripts/test-icon-assets.mjs` | Modify | 校验原版铃铛网格、填充与来源约束。 |
| `scripts/test-theme.mjs` | Modify | 校验通知/设置局部 CSS 的几何与排版。 |
| `lib/client.js` | Modify | 由最终源码构建生成。 |
| `lib/host.js` | Modify | 由最终源码构建生成。 |
| `lib/notifications-host.js` | Modify | 由最终源码构建生成。 |

**计划明确不修改：**

- `package.json`、`package-lock.json`
- `scripts/build.mjs`
- `scripts/install.mjs`
- `src/notifications/toast.ps1`
- `src/chrome.js`
- `src/host-windows.css`
- `assets/tokens.css`
- `cordis.patch.yml`
- `README.md`、`CHANGELOG.md`
- `dist/` 及任何已发布归档

---

## 5. Verification Checklist

### 主流程验证

- [ ] 顶层成功完成产生 1 条 completion 通知；同一事件不重复。
- [ ] approval、question、plan-review、未知 pending kind 分别产生对应类型记录。
- [ ] 系统通知开启时，五种记录使用正确 Toast 标题；关闭后仍入收件箱但不 spawn Toast。
- [ ] 铃铛未读点统计全部未读；打开面板不自动标读。
- [ ] 单条成功导航后只标该条；不可用目标可显式标读。
- [ ] “全部标为已读”一次清空当前全部未读；之后到达的新通知仍未读。
- [ ] 设置页六个保留选项可用，默认 3 天；`不清理` 可持久化。
- [ ] 修改保留期后过期记录立即从 Host 快照和 UI 移除。

### 关联流程验证

- [ ] completion 正文预览仍只读取对应完成序号，待处理通知不请求正文历史。
- [ ] 通知面板与搜索、视图菜单、设置弹窗互斥；Escape 回到铃铛。
- [ ] 停靠/浮动侧栏、窗口失焦、外点、Tab/Enter/Escape 焦点行为保持。
- [ ] 置顶、取消置顶、归档确认、Undo 和不可用行显式标读保持。
- [ ] 归档设置开关、系统通知开关、保留期限选择器互不覆盖。
- [ ] DSH 会话行完成圆点、`completionUnread`、最近列表、项目排序和搜索不被通知已读状态改写。
- [ ] 浅色和深色主题下通知、设置卡、选择器和 Popover 表面、边框、焦点可见。

### 边界情况验证

- [ ] v1→v2 迁移保留有效 `time/read/seq`；损坏/重复行降级。
- [ ] 100 条硬上限在迁移、清理和 append 时都有效。
- [ ] `0/1/3/7/14/30` 全部可读写；非法值回退 3；精确到期边界删除。
- [ ] 定时器按最早过期记录重排、`0` 关闭、空列表关闭、dispose 清理、不阻塞进程退出。
- [ ] 同一 pending id 重复状态、连接 reset、多窗口提交只保留一条并最多 Toast 一次。
- [ ] `markAllRead` 与 append 并发时，新记录保持未读；写盘失败全部保持未读并显示错误。
- [ ] 未知 kind 归一为 `other`，不把任意字符串传给 Host 或 Toast。
- [ ] 超长 Session/call/id、Unicode 标题、无标题、已归档或已删除会话。
- [ ] Windows 无 AUMID、PowerShell 失败/超时、系统勿扰、系统通知关闭/重新开启。
- [ ] 窄视口、1.5 DPR、长中文/英文标题、无空格文本、减少动效。

### Test

- [ ] 先确认新增测试在旧实现上按预期失败，记录失败原因。
- [ ] 定向 Host：
  ```bash
  DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
    node --test scripts/test-notifications-host.mjs scripts/test-host-signatures.mjs
  ```
- [ ] 定向 Client：
  ```bash
  DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
  DSC_BROWSER_CHANNEL=chrome \
    node --test --test-name-pattern='notifications settings|sidebar notifications' scripts/test-client.mjs
  ```
- [ ] 关联测试：
  ```bash
  node --test scripts/test-icon-assets.mjs scripts/test-theme.mjs \
    scripts/test-sidebar-recents.mjs scripts/test-sidebar-pins.mjs
  ```
- [ ] 全量：
  ```bash
  npm test
  ```
- [ ] 所有相关测试实际运行，0 个因缺 ASAR/浏览器而跳过；若环境缺失，记具体未验证项，不宣称通过。

### Build

- [ ] `npm run build` 退出码 0。
- [ ] `lib/client.js` 通过构建期 `new Script(...)` 解析。
- [ ] `lib/host.js`、`lib/notifications-host.js` 与源码一致。
- [ ] `npm pack --dry-run --ignore-scripts --json` 成功，包中包含现有通知产物且无意外新增依赖/文件。
- [ ] `git diff --check` 无输出。

### Lint

- [ ] 基线没有独立 lint 脚本；记录“未配置”，不新增工具链。
- [ ] 对修改的 JS/MJS 执行：
  ```bash
  node --check src/notifications.js
  node --check src/notifications-host.mjs
  node --check src/client.js
  node --check lib/client.js
  node --check lib/host.js
  node --check lib/notifications-host.js
  ```
- [ ] 对修改的 JSON 执行 JSON parse（由现有测试覆盖）。

### Typecheck

- [ ] 基线没有独立 typecheck 脚本；记录“未配置”，不新增工具链。
- [ ] 运行 Host Remote 签名测试，确认四个方法参数表合法。
- [ ] 构建期 bundle 解析通过。
- [ ] 不把 `node --check` 或签名测试冒充完整 TypeScript typecheck。

### 真实桌面验收

- [ ] 在独立 Windows DSH 测试 profile 中确认插件设置可写入并在重启后保留。
- [ ] 分别触发审批、普通提问和计划审阅；确认应用内记录与 Windows Toast。
- [ ] 确认“全部标为已读”只影响插件收件箱，不改变 DSH 会话行。
- [ ] 通知过期清理用合成 profile 文件验证时间边界；不等待真实 3 天。
- [ ] 同缩放对照设计站设置组和选择器；通知收件箱没有官方逐像素基准，按现有 Activity 行和 token 记录实际差异。
- [ ] 不使用日常 profile，不读取或改写真实会话内容。

---

## Plan Adjustment

无。执行期间未新增计划外文件，也未扩大需求范围。

## Execution Log

### Step 1 Completed

**Changed:**

- `src/host.mjs`
- `src/notifications-host.mjs`
- `scripts/test-notifications-host.mjs`

**Summary:** 将收件箱升级为内部 version 2，增加 v1 迁移、稳定 `id/kind`、0/1/3/7/14/30 保留期、100 条硬上限、装载/写入时剪枝和最早到期单次定时器。记录仍写入原有 `codex-style-notifications/v1.json` 路径。

**Reason:** 通用待处理通知需要跨完成/审批/提问的稳定标识，且清理必须发生在 Host 持久层。

**Verification:** v1→v2 迁移、duplicate id、100 条上限、损坏行、全部保留值、精确边界、配置热更新和定时器重排测试通过；Host 定向最终为 29 pass、0 fail、0 skip（使用已安装 `DSH_ASAR`）。

### Step 2 Completed

**Changed:**

- `src/notifications-host.mjs`
- `scripts/test-notifications-host.mjs`
- `scripts/test-host-signatures.mjs`

**Summary:** 注册 owner-only `watch`、`markRead({id})`、`markAllRead()`、`recordInteraction({id,sessionId,kind})`；完成与待处理记录共用串行 append/去重路径。Toast 文案扩展为完成、等待审批、等待回答、计划待审、等待处理；先有新记录才投递。

**Reason:** 只有 Host 能原子处理批量已读、跨窗口去重和系统通知投递；Client 只能提供公开待处理元数据。

**Verification:** 四种 Remote 签名、owner 拒绝、五类 Toast、重复 pending、批量已读与后续 append、通知开关、写盘失败、超时与卸载取消均通过；Host 定向最终为 29 pass、0 fail、0 skip。

### Step 3 Completed

**Changed:**

- `src/notifications.js`
- `src/client.js`
- `scripts/test-client.mjs`

**Summary:** 更新 Remote codec 和 watch v2 校验；按 `id` 标读；增加 `allRead`、`markAllRead`、`recordInteraction`。订阅公开 `uiSession.sessionStatus.pendingInteraction`，对 approval/question/plan-review/未知 kind 生成稳定 pending id，仅提交 `{id,sessionId,kind}` 且同一状态只提交一次。待处理行跳过正文历史请求。

**Reason:** DSH 待处理状态是 Client 进程内状态；复用公开状态面是覆盖审批、提问和计划审阅的最小可靠路径。

**Verification:** 四个严格 codec、pending 三类及 unknown→other、去重、清空后重新出现、全部已读确认前不伪造未读、逐条标读新请求和 pending 不读历史测试通过。

### Step 4 Completed

**Changed:**

- `src/notifications.js`
- `src/style.css`
- `assets/icons.json`
- `THIRD_PARTY_NOTICES.md`
- `scripts/test-client.mjs`
- `scripts/test-icon-assets.mjs`
- `scripts/test-theme.mjs`

**Summary:** 通知面板新增 Host 确认后的“全部标为已读”；按 kind 显示等待文案；设置卡新增 28px 胶囊保留期选择器、分栏与 12px 说明；未读点改为 6px 强调色；铃铛替换为设计站原版 20×20 单路径。

**Reason:** 完成用户要求的批量已读、保留期设置和 Codex 视觉对齐；复用现有 Popover/Option/Switch/设置卡，不新增页面。

**Verification:** 通知相关浏览器测试 21 pass、0 fail、0 skip；图标与主题测试 36 pass、0 fail；覆盖 0/1/3/7/14/30 展示、写失败、不可用值、键盘焦点、浅色未读点、选择器几何与 canonical bell。

### Step 5 Completed

**Changed:**

- `lib/client.js`
- `lib/host.js`
- `lib/notifications-host.js`
- 本计划文档的实际文件清单与执行记录

**Summary:** 重新构建最终 bundle；未修改版本号、依赖、lockfile、安装器、Toast 脚本或日常 profile。使用真实宿主 ASAR 和 Playwright 完成全量回归与包清单检查。

**Reason:** 确保源码、Host 与生成产物一致，并确认发布包包含实际消费的通知文件。

**Verification:**

- `npm run build`：exit 0；client `1004503` bytes，navigation `260` bytes。
- Host 定向：`scripts/test-notifications-host.mjs scripts/test-host-signatures.mjs`，最终 29 pass、0 fail、0 skip。
- 通知浏览器定向：21 pass、0 fail、0 skip。
- 图标/主题：36 pass、0 fail、0 skip。
- 全量 `npm test`（`DSH_ASAR` + `DSC_PLAYWRIGHT_PATH` + Chrome）：**655 pass、0 fail、0 cancelled、0 skipped、0 todo**，exit 0，duration `444899.8643 ms`。
- 使用已安装 `@deepseek-ai/schemastery` 验证：默认值 `3`；`0/1/3/7/14/30` 接受；`2` 拒绝；两个字段均 volatile。
- `npm pack --dry-run --ignore-scripts --json`：exit 0；40 files，包大小 `330463` bytes，包含 `lib/client.js`、`lib/host.js`、`lib/notifications-host.js` 与 `lib/notifications/toast.ps1`。
- `node --check` 覆盖修改的源码、测试与三个生成产物，全部通过。
- `git diff --check` 无输出。
- 项目没有独立 lint/typecheck 脚本；未新增工具链，也未声称运行了不存在的检查。

### Review Follow-up

独立代码审查提出并已修复以下 Important 问题：

- 保留期定时器在写盘失败时从 `0ms` 自旋改为至少 `60s` 的节流重试；新增失败退避测试。
- 定时器从“数组最后一项”改为全量最小 `time`；新增未排序收件箱测试。
- 连接 reset 时清除 pending 本地去重并重提当前可见交互；旧连接 RPC 失败不再被吞掉；新增 in-flight reset 重提测试。
- 补充 `markAllRead` 与并发 append 的顺序测试，以及 `markAllRead` 写失败保持全部未读的测试。
- 缺失但可写的 retention 字段显示默认 `3 天`；disabled 控件不再响应 hover；补充相关浏览器/CSS 断言。
- 标题查找异常被隔离，不再阻止收件箱写入或 Toast 回退；新增对应 Host 测试。

修复后重新构建并重跑全量：655 pass、0 fail、0 skip。

### 未完成的实机项

- 未在独立 Windows DSH 测试 profile 中人工触发真实审批/提问/计划审阅并观察 Windows 通知中心横幅；自动化已覆盖 Host 入队、文案、失败隔离与卸载，但不能替代系统勿扰/横幅行为。
- 未进行人工浅/深主题与设计站截图的逐像素对照；已用浏览器几何、颜色、焦点和窄窗断言覆盖可自动验证部分。
- 未安装到用户日常 profile，未发布、推送或修改版本号。
