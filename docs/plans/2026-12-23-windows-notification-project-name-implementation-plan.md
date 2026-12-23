# Implementation Plan

> **执行入口：** 获批后使用 `superpowers:executing-plans` 按本计划逐项执行。步骤使用复选框记录；每完成一个 Step，同步更新 Changed Files Tracking 和 Execution Log。未经明确授权不提交、不推送。

**Goal:** 在不新增常驻状态或监听的前提下，让 Windows 系统通知在会话标题之外显示该会话所属项目的名称，并保持现有投递、去重、降级和生命周期语义。

**Architecture:** 继续使用现有 Host 通知链路。仅在系统通知能够投递时，通过可选的 `workspaceRegistry` 按 `session.header.cwd === workspace.path` 读取一次当前项目显示名；在首次 `await` 前把项目名与会话标题一起捕获进现有有界队列。按用户追加要求，WinRT `ToastGeneric` 使用三个独立文本节点：状态、项目名、会话标题；Host 分别写临时文件，PowerShell 只排列已提供的上下文，入箱协议不变。

**Tech Stack:** Node.js 20+、ES modules、Cordis 可选服务注入、Node `node:test`、现有 Windows PowerShell/WinRT `ToastGeneric` 传输。

## Global Constraints

- 用户已确认的范围是**系统通知弹窗**增加项目名称；应用内通知收件箱和侧栏不在范围内。
- 只使用项目显示名 `Workspace.title`；不使用工作目录最后一段、完整路径或会话标题充当项目名，不做路径前缀猜测。
- 按用户追加的布局要求：有项目和会话名时使用独立文本行，**项目名在上，会话标题在下**；首行仍是既有状态文案。仅项目可用时为状态 + 项目名；仅标题可用时保持状态 + 会话标题；两者都没有时保持 `DSH Codex Style` / 对应状态文案。
- 保留现有事件筛选、子智能体排除、去重、入箱快照、只增不重放、队列上限 100、超时、generation 失效和卸载清理。
- 不新增持久字段、收件箱版本、Remote 方法、配置项、依赖、定时器、事件订阅、缓存或插件内项目索引。
- 不修改已安装 DSH、`app.asar`、`src/notifications.js`、`src/client.js`、`src/host.mjs`、安装清单或版本号。PowerShell 仅按 Plan Adjustment 增加第三个文本节点的排列，不改 AUMID、发送身份或通知行为。
- 不顺手重构现有标题读取器、客户端通知或其它并行任务。当前工作树中其它未提交改动不属于本计划。
- 执行 Coding 前从已核对的干净基线建立隔离工作树；当前工作树有并行改动，不能在其中直接运行会重写整个客户端产物的 `npm run build`。若实际基线或影响范围变化，先记录 Plan Adjustment 并等待确认。
- 未经用户明确要求不执行 Git commit、push、安装到日用 profile 或发送真实系统通知。

---

## 1. Goal

### 本次修改目标

1. Windows 系统通知对所有现有类型（完成、等待审批、等待回答、计划待审、等待处理）携带项目显示名与会话标题。
2. 项目名由宿主权威 Workspace 注册表在通知事件处理时按需读取，捕获为普通字符串；项目改名后，新通知使用新名称，已经进入处理流程的通知不被追溯改写。
3. 项目读取是可选增强：注册表缺失、卸载、抛错，会话无 `cwd`、没有对应 Workspace、名称空白或含非法字符时只省略项目部分。标题和项目任一方可用，都不应被另一方失败连带清空。

### 不包含的内容

- 不改变三行文字之外的系统通知视觉样式、AUMID、Windows 通知中心行为、点击回跳、音频或勿扰策略。
- 不把项目名加入应用内通知列表、预览、日志、Remote 数据或 `v1.json`。
- 不新增第三方配置、关闭项目名的开关、英文或其它语言本地化、非 Windows 系统通知。
- 不修改 DSH Workspace 归属算法，不为历史通知补项目名，不在项目改名时更新或关闭已显示的系统通知。

### 成功标准

- 项目与会话均有效时，实际交给 PowerShell 的状态、项目名、会话标题为三个独立字符串，并分别写入 `ToastGeneric` 的三个文本节点；项目名在上、会话标题在下，Unicode 和普通标点保持原义。
- 项目在触发后被重命名，但首个通知仍在写盘或排队时，该通知保留触发时项目名；之后的新通知读取新名称。
- 仅项目可用时显示状态 + 项目名；仅标题可用时精确保持旧的两槽；两者都不可用时精确保持旧回退。
- 禁止系统通知、非 Windows、缺少投递能力或事件不满足完成条件时，不读取 Workspace 注册表，也不增加真实系统投递次数。
- 源码、生成 Host、测试与现有通知产物范围一致；PowerShell、客户端、持久格式和安装清单无意外差异。

---

## 2. Current Understanding

### 当前实现

- **入口与配置：** `src/host.mjs` 的 `apply` 调用 `applyNotificationsHost(ctx, …, { config, settingsSupported })`。`notifications` 开关通过现有 volatile 配置和 `loader/volatile-update` 热更新。
- **两条触发：** 完成事件由 `src/notifications-host.mjs` 的全局 `session/event` 监听取得，经 `completionNoticeOf` 只接受合法、成功、非子智能体的 `turn/end`；待处理事件由 `src/notifications.js` 的 `startPending` 观察 `uiSession.sessionStatus.pendingInteraction`，将 `{ id, sessionId, kind }` 发给 Host 的 `recordInteraction`。两者最终调用同一个 `appendRecord(record)`。
- **当前名称来源：** `applyNotificationsHost` 在满足设置与 Windows 投递条件时，可选注入 `sessions` 与 `sessionProjections`。登记的读取器通过 `scope.sessions.get(sessionId)` 取得活会话，再以 `provider.snapshot(session, ['title'])?.values?.title` 获取已提交标题。`readWindowsSessionTitle` 统一过滤 XML 1.0 不接受的控制码点及孤立代理项、折叠空白并裁剪。
- **当前队列：** `createWindowsToastQueue` 串行处理 `pending`，每项为 `{ ticket, sessionTitle, kind }`。`drain` 固定读取 `WINDOWS_NOTIFICATION_TEXT[kind]`，把状态文案和会话标题/回退文案写入两个临时 UTF-8 文件，再启动 PowerShell。`ticket` 与 generation 负责关闭、撤销能力和卸载后的失效。
- **当前持久化与消费：** `appendRecord` 先捕获 `ticket` 和标题，再 `await inbox.append(record)`；只有记录新入箱且 `ticket` 仍有效才入系统队列。记录只含通知标识、会话 ID、类型、时间、完成序号及已读。客户端 `watch` 消费收件箱；系统通知字符串不入库，也不回传客户端。
- **项目权威源：** 本机 DSH `0.3.0-rc.3` 的 `SessionHeader` 只固定保存规范 `cwd`；可重命名项目是 Workspace 记录，具有稳定的 `path` 和当前 `title`。Workspace 注册表文档保证 `list()` 为同步内存投影、不做持久化读取；实体 `path` / `title` 是普通 getter。注册表没有按 session ID 同步取标题的公开方法，逐个访问 `sessionIds` 则会分配并过滤候选数组，因此只扫描 Workspace 的 `path`/`title`。
- **生成关系：** `scripts/build.mjs` 把 `src/notifications-host.mjs` 原样复制为 `lib/notifications-host.js`，把 PowerShell 脚本复制到 `lib/notifications/toast.ps1`。`package.json` 的运行时主入口经 `lib/host.js` 加载生成的通知 Host。构建也会重写客户端文件，所以必须在隔离工作树运行。
- **已有类似实现：** 标题读取已经证明“可选服务注入 → 同步按需读取 → 在入箱等待前捕获字符串 → 进入现有队列”的模式适合该路径。侧栏的 `createSidebarProjectionCache` 是为持续渲染建立的客户端索引，不复用到低频 Host 通知。

### 数据流 / 调用链

```text
完成：Host session/event ─┐
待处理：Client pending ───┴─> appendRecord(record)
                               │
                               ├─ toast.capture()：仅投递可用时得到 ticket
                               ├─ 同步读取并清洗 sessionTitle（现有）
                               ├─ 同步读取并清洗 projectName（新增，可选）
                               ├─ await inbox.append(record)（格式与行为不变）
                               └─ added && ticket 有效 → toast.enqueue(ticket, projectName, sessionTitle, kind)
                                                            │
                                                            ▼
                                     有界串行队列：捕获的普通字符串
                                                            │
                                     状态文案 / [项目名 · 会话标题]
                                                            │
                                     PowerShell ToastGeneric 两个文本节点（不改）
```

### 已确认的影响范围

- **直接修改：** `src/notifications-host.mjs`、`scripts/test-notifications-host.mjs`，以及由构建更新的 `lib/notifications-host.js`。
- **仅随验证检查：** `scripts/build.mjs`、`scripts/install.mjs`、`scripts/test-install.mjs`、`scripts/test-host-signatures.mjs` 与现有 PowerShell 脚本。
- **明确不改：** 所有客户端源码及样式、DSH 宿主、设置、收件箱存储、Remote 描述符、安装与打包配置。计划文档本身作为 Phase 1 的新增交付物记录在案。

---

## 3. Implementation Steps

### Step 1

#### Target

- **文件：** `scripts/test-notifications-host.mjs`
- **函数 / fixture：** `hostFixture`、`bindSessionTitles` 周边测试辅助，以及 Windows Toast 的现有与新增 `node:test` 用例。
- **目的：** 先建立能观察项目名缺失的失败测试，同时让测试夹具支持两个可选作用域共享 `sessions`。

#### Current Behavior

- `hostFixture` 的 `scopes` 是 `Map<serviceName, entry>`。新增独立 `ctx.inject(['sessions', …])` 后，后注册的 scope 会覆盖前一 scope 的索引，`bind('sessions', provider)` 只会唤醒其中一个，导致标题或项目读取器没有真正挂载。
- `bindSessionTitles` 只绑定 `sessions` 与 `sessionProjections`。现有 Toast 用例全部假定或只验证标题，不提供 `workspaceRegistry`，所以不能观察项目名是否进入临时文件、是否按时捕获或读取次数。

#### Change

1. 将 `hostFixture` 对每个服务的单个订阅者改为集合，使每个需要该服务的可选 scope 都收到绑定；不改变 `bind` 的既有调用方式。

```js
// hostFixture 内；条目改为在登记服务前完整建立
const scopes = new Map();
// ctx.inject(names, mount) 内保留原 scope/entry 构造，再把登记逻辑替换为：
for (const name of list) {
  const entries = scopes.get(name) ?? new Set();
  entries.add(entry);
  scopes.set(name, entries);
}

// 返回对象的 bind(name, provider) 替换为：
bind(name, provider) {
  for (const entry of scopes.get(name) ?? []) {
    entry.values[name] = provider;
    entry.maybe();
  }
},
```

2. 在 `bindSessionTitles` 后增加一个最小 Workspace 注册表读取夹具。它只提供生产代码允许访问的 `list()` 和实体 `path` / `title`，并保留可变对象以检验快照时机。

```js
function bindWorkspaceProjects(host, workspaces, reads = []) {
  host.bind('workspaceRegistry', {
    list() {
      reads.push(workspaces.map(workspace => [workspace.path, workspace.title]));
      return workspaces;
    },
  });
}
```

3. 新增完成与待处理共用的项目上下文用例，覆盖两个项目、快照和所有通知类型。使用独立会话对象，避免修改现有共享 `session`。

```js
test('Windows Toast uses captured project and session names for every notification kind', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const completed = { id: 'alpha-complete', header: { cwd: 'C:\\work\\alpha' } };
  const waiting = { id: 'alpha-waiting', header: { cwd: 'C:\\work\\alpha' } };
  const other = { id: 'beta-complete', header: { parentSession: completed.id, cwd: 'C:\\work\\beta' } };
  const titles = new Map([
    [completed, '修复侧栏 & <搜索> 🔍'],
    [waiting, '核对发布清单'],
    [other, '修复侧栏 & <搜索> 🔍'],
  ]);
  const workspaces = [
    { path: 'C:\\work\\alpha', title: '阿尔法 & 核心' },
    { path: 'C:\\work\\beta', title: '贝塔计划' },
  ];
  bindSessionTitles(host, [completed, waiting, other], titles);
  bindWorkspaceProjects(host, workspaces);
  let release;
  const held = new Promise(resolve => { release = resolve; });
  t.after(release);
  const sent = captureToastPayloads(host, held);

  const first = host.emit(completed, end(1));
  titles.set(completed, '入箱前改名');
  workspaces[0].title = '阿尔法新名称';
  await first;
  await waitUntil(() => sent.length === 1, 'first project Toast did not send');
  await host.emit(other, end(2));
  titles.set(other, '排队时改名');
  workspaces[1].title = '排队时项目改名';
  release();
  await waitUntil(() => sent.length === 2, 'queued project Toast did not send');

  const owner = host.client('owner');
  const requests = [
    pending('approval-1', 'approval', waiting.id),
    pending('question-1', 'question', waiting.id),
    pending('plan-1', 'plan-review', waiting.id),
    pending('other-1', 'other', waiting.id),
  ];
  for (const request of requests) await owner.recordInteraction(request);
  await owner.recordInteraction(requests[0]);
  await waitUntil(() => sent.length === 6, 'all project-aware pending kinds should send');

  assert.deepEqual(sent, [
    ['会话已完成', '阿尔法 & 核心 · 修复侧栏 & <搜索> 🔍'],
    ['会话已完成', '贝塔计划 · 修复侧栏 & <搜索> 🔍'],
    ['等待审批', '阿尔法新名称 · 核对发布清单'],
    ['等待回答', '阿尔法新名称 · 核对发布清单'],
    ['计划待审', '阿尔法新名称 · 核对发布清单'],
    ['等待处理', '阿尔法新名称 · 核对发布清单'],
  ]);
});
```

4. 新增独立降级用例。用可变注册表实体与标题投影依次验证：正常组合、项目只有非法字符、读取项目抛错、标题缺失但项目可用、两者均不可用。每次事件使用新序号；项目可用时首行仍为状态而不是 `DSH Codex Style`。

```js
test('Windows Toast combines project and session names independently and reuses sanitization', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const target = { id: 'partial', header: { cwd: 'C:\\work\\alpha' } };
  const titles = new Map([[target, '可用标题']]);
  let projectValue = '项目 <A> & B 🚀';
  bindSessionTitles(host, [target], titles);
  host.bind('workspaceRegistry', { list() {
    if (projectValue instanceof Error) throw projectValue;
    return [{ path: 'C:\\work\\alpha', title: projectValue }];
  } });
  const sent = captureToastPayloads(host);

  await host.emit(target, end(1));
  projectValue = '\t\u0000\uD800\uFFFE\uFFFF \n';
  await host.emit(target, end(2));
  projectValue = new Error('workspace lookup failed');
  await host.emit(target, end(3));
  projectValue = '可用项目';
  titles.set(target, null);
  await host.emit(target, end(4));
  titles.set(target, undefined);
  projectValue = '\u0000 ';
  await host.emit(target, end(5));
  await waitUntil(() => sent.length === 5, 'degraded project Toasts did not send');

  assert.deepEqual(sent, [
    ['会话已完成', '项目 <A> & B 🚀 · 可用标题'],
    ['会话已完成', '可用标题'],
    ['会话已完成', '可用标题'],
    ['会话已完成', '可用项目'],
    ['DSH Codex Style', '会话已完成'],
  ]);
});
```

5. 新增读取门禁用例。复用 `hostFixture`、`bindSessionTitles`、`bindWorkspaceProjects` 和假子进程，只计数，不依赖运行时间。验证关闭开关、无对应投递能力的 runtime、被过滤的事件均不调用 `list()`；一个正常完成触发恰有一次读取；同一完成事件重复到达被既有 `seen` 过滤，不再读取或发送。

```js
test('Windows Toast reads project names only for enabled Windows completion candidates', async t => {
  for (const options of [
    toastOptions({ enabled: false }),
    toastOptions({ runtime: { ...desktopRuntime, platform: 'linux' } }),
    toastOptions({ runtime: { ...desktopRuntime, env: { SystemRoot: 'C:\\Windows' } } }),
  ]) {
    const host = await hostFixture(t, options);
    bindSettings(host);
    const target = { id: 'gated', header: { cwd: 'C:\\work\\alpha' } };
    const reads = [];
    bindSessionTitles(host, [target], new Map([[target, '不应投递']]));
    bindWorkspaceProjects(host, [{ path: 'C:\\work\\alpha', title: '项目' }], reads);
    await host.emit(target, end(1));
    assert.equal(reads.length, 0);
    await host.dispose();
  }

  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const target = { id: 'eligible', header: { cwd: 'C:\\work\\alpha' } };
  const reads = [];
  bindSessionTitles(host, [target], new Map([[target, '合法会话']]));
  bindWorkspaceProjects(host, [{ path: 'C:\\work\\alpha', title: '合法项目' }], reads);
  const sent = captureToastPayloads(host);
  await host.emit({ id: 'subagent', header: { origin: 'subagent' } }, end(2));
  await host.emit(target, end(3, 'aborted'));
  assert.equal(reads.length, 0);
  await host.emit(target, end(4));
  await host.emit(target, end(4));
  await waitUntil(() => sent.length === 1, 'eligible project Toast should send once');
  assert.deepEqual(sent, [['会话已完成', '合法项目 · 合法会话']]);
  assert.equal(reads.length, 1);
});
```

6. 新增项目能力晚挂载与精确目录匹配用例。先绑定标题、投递能力和队列，再发出第一条完成事件，此时没有 `workspaceRegistry`，应保持仅会话标题；随后才绑定注册表，同一会话的下一条通知应出现项目名。另验证无 `cwd` 的文件型会话和位于已登记项目子目录的会话都不猜测项目，后者证明没有实现父路径继承。

```js
test('project names appear after late registry mount and only match the exact session cwd', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const alpha = { id: 'alpha', header: { cwd: 'C:\\work\\alpha' } };
  const noCwd = { id: 'no-cwd', header: {} };
  const nested = { id: 'nested', header: { cwd: 'C:\\work\\alpha\\packages\\web' } };
  const titles = new Map([
    [alpha, '挂载前标题'],
    [noCwd, '没有目录的标题'],
    [nested, '子目录中的会话'],
  ]);
  bindSessionTitles(host, [alpha, noCwd, nested], titles);
  const sent = captureToastPayloads(host);

  await host.emit(alpha, end(1));
  await waitUntil(() => sent.length === 1, 'title-only Toast should work before registry mount');
  bindWorkspaceProjects(host, [{ path: 'C:\\work\\alpha', title: '阿尔法项目' }]);
  titles.set(alpha, '挂载后标题');
  await host.emit(alpha, end(2));
  await host.emit(noCwd, end(3));
  await host.emit(nested, end(4));
  await waitUntil(() => sent.length === 4, 'late-mounted project Toasts did not send');

  assert.deepEqual(sent, [
    ['会话已完成', '挂载前标题'],
    ['会话已完成', '阿尔法项目 · 挂载后标题'],
    ['会话已完成', '没有目录的标题'],
    ['会话已完成', '子目录中的会话'],
  ]);
});
```

7. 保留未绑定 `workspaceRegistry` 的既有测试作为“旧宿主/能力缺失时维持原标题文案”的回归；不重写它们的期望来制造通过。

#### Reason

先在真实 Host fixture 上观察实际交给子进程的文件内容，才能证明项目名确实进入系统通知而不只存在于辅助函数。多作用域夹具是独立可选标题/项目能力可被真实测试的前提；快照、分类型、晚挂载、精确目录匹配和独立降级用例共同锁定需求与二阶语义。

#### Risk

- 扩展 fixture 时若改变 `bind()` 对旧调用的语义，可能掩盖真实挂载失败。新测试必须使用真实 `ctx.inject` 注册的 scope，不能直接注入 `readTitle` / `readProjectName`。
- 用例依赖异步队列和 `waitUntil`，不要用固定睡眠；新增读取计数须在每次有效完成只读一次，不把重复待处理 RPC 假装成零读取：现有实现会在入箱去重前捕获名称，本计划保持该时点，不为此扩张收件箱接口。
- 不要改共享常量 `session`、`desktopRuntime` 或已有测试的预期来适配新实现。

#### Verification

- 在实现 Step 2 前运行 `node --test --test-name-pattern='project|project names' scripts/test-notifications-host.mjs`。预期新增用例因旧实现不调用 `workspaceRegistry.list()`、实际正文仍只有会话标题或旧回退而失败；测试夹具自身报错不算 Red。
- 修改测试后、实现前核查既有用例仍能运行到目标断言，避免先改坏旧回归。

### Step 2

#### Target

- **文件：** `src/notifications-host.mjs`
- **函数：** `readWindowsSessionTitle`（泛化为共享文本清洗）、`createWindowsToastQueue`、`applyNotificationsHost` 内的可选服务注入、`appendRecord`。
- **接口变化仅限模块内部：** 队列 `enqueue` 增加项目名参数；捕获项增加 `projectName`。Remote、收件箱和 PowerShell 接口不变。

#### Current Behavior

- 只有 `let readTitle`；它读取 `sessionProjections.snapshot(session, ['title'])`。清洗函数只由会话标题使用。
- `appendRecord` 只读标题；队列项没有项目名；`drain` 只判断 `sessionTitle` 是否存在，并把会话标题直接写到第二槽。

#### Change

1. 将现有 `readWindowsSessionTitle` 泛化为接受任意同步 getter 的共享文本读取/清洗函数，正则和行为保持原样；标题与项目共用它，不增加第二套转义规则。

```js
function readWindowsText(readValue, subject) {
  let value;
  try {
    value = readValue?.(subject);
  } catch {
    return '';
  }
  if (typeof value !== 'string') return '';
  return value
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();
}
```

2. 在 `applyNotificationsHost` 的原 `let readTitle;` 处增加独立的 `let readProjectName;`。现有标题注入继续要求 `sessions` + `sessionProjections`，只把调用改为泛化后的 `readWindowsText`，不改变读取键、错误降级或清理语义。

```js
ctx.inject(['sessions', 'sessionProjections'], scope => {
  const provider = scope.sessionProjections;
  if (typeof provider?.snapshot !== 'function' || typeof scope.sessions.get !== 'function') return;
  scope.effect(() => {
    const read = sessionId => readWindowsText(
      session => provider.snapshot(session, ['title'])?.values?.title,
      scope.sessions.get(sessionId),
    );
    readTitle = read;
    return () => {
      if (readTitle === read) readTitle = undefined;
    };
  }, 'codex-style: Windows notification session title');
});
```

3. 在同一 `if (toast)` 中增加独立的项目读取注入。只在 `workspaceRegistry.list` 和 `sessions.get` 均具备时启用；只读会话不可变 `header.cwd`，只查一次当前内存列表的 `path`/`title`，不访问 `sessionIds`、不访问文件或目录、不缓存返回数组。回调内的注册表/实体异常由 `readWindowsText` 隔离；`sessions.get` 本身抛错仍由 `appendRecord` 隔离。注册表挂载、卸载、重建只影响之后的事件。

```js
ctx.inject(['sessions', 'workspaceRegistry'], scope => {
  const registry = scope.workspaceRegistry;
  if (typeof registry?.list !== 'function' || typeof scope.sessions.get !== 'function') return;
  scope.effect(() => {
    const read = sessionId => readWindowsText(session => {
      const cwd = session?.header?.cwd;
      if (typeof cwd !== 'string' || cwd.length === 0) return '';
      return registry.list().find(workspace => workspace.path === cwd)?.title;
    }, scope.sessions.get(sessionId));
    readProjectName = read;
    return () => {
      if (readProjectName === read) readProjectName = undefined;
    };
  }, 'codex-style: Windows notification project name');
});
```

4. 扩展 `appendRecord`：只在 `ticket !== undefined` 时读取名称，项目读取失败独立降级，且在与现有标题相同的同步快照时点、`await inbox.append(record)` 之前完成。随后把两个已捕获字符串传给队列，不改变记录或去重。

```js
const appendRecord = async record => {
  const ticket = toast?.capture();
  let sessionTitle = '';
  let projectName = '';
  if (ticket !== undefined) {
    try { sessionTitle = readTitle?.(record.sessionId) ?? ''; }
    catch { sessionTitle = ''; }
    try { projectName = readProjectName?.(record.sessionId) ?? ''; }
    catch { projectName = ''; }
  }
  const added = await inbox.append(record);
  if (added && ticket !== undefined) toast.enqueue(ticket, projectName, sessionTitle, record.kind);
  return added;
};
```

5. 队列项仅增加一个字符串字段，继续沿用既有上限、调度与失效点。`drain` 用同一条纯字符串规则决定两个槽；有任意上下文时首槽保持类型状态，无上下文时保持旧品牌回退。`enqueue` 将参数与 `kind` 一起保存；不改变任何等待、时长、错误处理或临时文件生命周期。

```js
// drain()
const { ticket, projectName, sessionTitle, kind } = pending.shift();
// …保留现有 ticket 检查、计时器、临时目录及 label 计算…
const context = [projectName, sessionTitle].filter(Boolean).join(' · ');
await writeFile(titlePath, context ? label : 'DSH Codex Style', { encoding: 'utf8', flag: 'wx' });
await writeFile(bodyPath, context || label, { encoding: 'utf8', flag: 'wx' });
// …后续 argv、spawn、超时、清理、report 不变…

// 返回对象的方法签名改为：
enqueue(ticket, projectName, sessionTitle, kind) {
  if (!current(ticket) || pending.length >= INBOX_LIMIT) return;
  pending.push({ ticket, projectName, sessionTitle, kind });
  schedule();
},
```

#### Reason

项目名属于通知事件的上下文，不属于 UI 标题。放在 Host 形成系统负载的边界，可同时服务完成与待处理路径，且客户端不需要拿到或提交项目名。触发时从权威注册表同步读取一次，避免复制状态和失效维护；已捕获字符串进入原队列，避免发送时重新查询造成串题或延迟。

#### Risk

- 两个可选注入共享 `sessions`，必须通过 Step 1 的集合式 fixture 与实际 Cordis 生命周期验证；不能把一个读取器作为另一个的前置依赖，否则缺失项目支持会回退掉已有标题通知。
- 只做规范 `cwd` 与 `Workspace.path` 的精确相等比较。宿主对成员的校验基于同一规范目录，不能加目录名、大小写猜测或父路径继承；无匹配就省略项目名。
- 快照在入箱等待前取得；排队期间改名不改写已捕获值。重复的待处理 RPC 仍可能在既有入箱去重前读取一次名称，这与当前标题读取时点一致，不应为本需求改变去重或收件箱接口。
- 只更新 `src` 不改生成物不足以影响运行时，因此 Step 3 必须构建；同时不能在含并行改动的当前工作树直接构建。

#### Verification

- 运行 `node --test scripts/test-notifications-host.mjs`，预期新增的完成、全部待处理类型、快照、独立降级、字符清洗与读取门禁全部通过，原有收件箱/保留期/开关/队列/超时用例也全部通过。
- 在测试中确认每个有效且未被完成高水位过滤的触发调用 `workspaceRegistry.list()` 一次；关闭、非 Windows、无投递能力、不成功/子智能体事件为零。不要声称已测得具体耗时；复杂度是单次 `O(工作区数量)` 的内存扫描。
- 检查真实传给假子进程的两个文件，而非只断言内部队列字段。

### Step 3

#### Target

- **文件：** `lib/notifications-host.js`（生成物），以及本计划文档中的 Changed Files Tracking 与 Execution Log。
- **构建入口：** 现有 `scripts/build.mjs`；不修改该脚本。

#### Current Behavior

- `lib/notifications-host.js` 是 `src/notifications-host.mjs` 的逐字副本，部署入口实际加载它。当前两者哈希相同，尚无项目名逻辑。
- 构建还重写 `lib/client.js` 等产物，当前工作树这些文件有并行改动。

#### Change

- 获批后在隔离工作树运行一次现有构建，仅接受 `lib/notifications-host.js` 为本需求的生成差异；不手改生成文件，不提交构建带来的无关客户端差异。
- 记录 Step 1、Step 2、Step 3 的实际修改、原因和验证；若真实差异或测试结果要求调整计划，先追加 Plan Adjustment 并等待确认。

#### Reason

只改源码不会改变插件实际运行的 Host。生成物同步是交付的一部分，但不需要改构建、安装或打包逻辑。

#### Verification

- 运行 `npm run build` 前在隔离工作树确认 `lib/client.js` 无待保护改动；构建退出码为 0。
- `node --check src/notifications-host.mjs`、`node --check lib/notifications-host.js` 均退出 0。
- 核对 `src/notifications-host.mjs` 与 `lib/notifications-host.js` 字节一致，`src/notifications/toast.ps1` 与 `lib/notifications/toast.ps1` 字节仍一致且相对基线未改。
- `git diff --name-only` 和 `git status --short` 对照 Changed Files Tracking；出现计划外文件先停下记录差异，不覆盖或清理它。

---

## 4. Changed Files Tracking

| File | Action | Reason |
| ---- | ------ | ------ |
| `docs/plans/2026-12-23-windows-notification-project-name-implementation-plan.md` | Add | 新增正式执行文档，记录自检、实际变更追踪与日志，并追加用户要求的上下两行布局调整。 |
| `scripts/test-notifications-host.mjs` | Modify | 将 Host fixture 改为多作用域订阅；新增 4 项项目上下文回归及 1 项 PowerShell 三节点排列契约；读取并断言状态、项目、会话三个独立载荷，覆盖全部通知类型、跨项目同名与 fork、快照、独立降级、清洗、读取门禁、晚挂载和精确 `cwd` 匹配。 |
| `src/notifications-host.mjs` | Modify | 泛化既有文本清洗；可选读取当前 `Workspace.title` 并与会话标题在入箱前快照；分别写状态、项目、会话临时文件并把项目文件传给 PowerShell，不再用分隔符拼接上下文。 |
| `src/notifications/toast.ps1` | Modify | 仅按用户追加布局增加可选 `ProjectFile` 和三节点 `ToastGeneric`：状态首行，项目第二行，会话第三行；缺失项目时回退会话到第二行，AUMID、发送身份和 WinRT 发送调用不变。 |
| `lib/notifications-host.js` | Modify | 由 `npm run build` 从更新后的通知 Host 生成，验证与源文件逐字一致。 |
| `lib/notifications/toast.ps1` | Modify | 由 `npm run build` 复制更新后的 PowerShell 脚本，验证与源文件逐字一致。 |

实际仅修改以上文件。未新增产品源码文件，未修改客户端、构建/安装脚本、配置、包版本或锁文件；当前并行改动留在主工作树，未带入本隔离工作树。

---

## 5. Verification Checklist

### 主流程验证

- [x] 项目 A 的会话成功完成：Host 分别写出状态 `会话已完成`、项目 `项目A`、会话 `会话标题`，PowerShell 的三节点契约将它们依次放入三个独立文本节点；名称来自用户可编辑的 Workspace 标题，不来自目录名。
- [x] 审批、提问、计划待审、其他等待状态均通过现有 `recordInteraction` 路径显示对应项目名与会话标题，首槽仍为各自状态文案。
- [x] 两个不同项目下同名会话，正文能区分项目；同一会话后续新通知使用最新已提交会话标题与项目标题。

### 关联流程验证

- [x] 首次通知仍在收件箱保存或占用投递队列时改名，已捕获通知保留旧名称；改名之后触发的新通知采用新名称。普通 fork 按其工作目录显示项目，子代理仍不产生完成通知。
- [x] 入箱记录与旧版完全同形，项目不写入 `v1.json`、日志或 Remote；应用内铃铛、未读、预览、打开会话、置顶、归档、保留期限与客户端构建无行为变化。
- [x] 同一待处理 ID 不额外发送；现有 generation 使关闭、撤销能力和卸载淘汰旧等待项；重启或重新启用不补发历史项目通知。
- [x] `scripts/test-host-signatures.mjs` 仍断言四个 owner-only Remote 方法及参数不变；`scripts/test-install.mjs` 仍找到未移动的 PowerShell 相对路径与通知产物。

### 边界情况验证

- [x] 注册表未挂载或卸载、`list()`/实体 getter 抛错、会话不存在、无 `header.cwd`、没有路径匹配：只省略项目，不阻止标题 Toast、入箱或后续事件。
- [x] 项目名可用但会话标题为 `null`、未定义、非字符串、空白或读取抛错：仍发送状态 + 项目名，不退成无信息的品牌回退。
- [x] 两者均不可用：精确回退 `DSH Codex Style` / 对应状态文案。项目名中的 XML 非法码点、孤立代理项被清除，中文、emoji、`& < >` 原义写入；PowerShell 用 XML DOM 文本节点处理，不拼字符串 XML。仅项目可用时写状态、项目两行，仅标题可用时写状态、会话两行。
- [x] 系统通知关闭、非 Windows、缺少 `subprocess`/设置能力、失败或取消的 `turn/end`、子代理：不读取 Workspace 注册表，不产生系统投递。正常合格事件每次捕获阶段最多调用一次 `list()`；待处理重试沿用既有入箱前捕获时点。

### Test

- [x] 先运行新增用例取得因功能缺失导致的预期 Red，再运行 `node --test scripts/test-notifications-host.mjs` 取得 Green；记录实际通过/失败数量，环境或夹具错误不算有效 Red。
- [x] 运行与分发、签名相关的现有测试：`node --test scripts/test-host-signatures.mjs scripts/test-install.mjs`，需要浏览器的用例按仓库说明提供环境；跳过项不能计为通过。
- [x] 条件允许时运行完整 `npm test`。并行改动已隔离时，它验证构建后的客户端与当前分支的集成；若为环境原因跳过，最终报告如实列明。

### Build

- [x] 在确认无并行产物需要保护的隔离工作树执行 `npm run build`，预期退出 0；随后重新运行通知测试，避免只验证旧生成物。
- [x] 核对生成 Host 与源文件字节一致、PowerShell 源与分发副本字节一致、包清单仍包含两份通知产物且不含源码/测试副本。

### Lint

- [x] 仓库无独立 lint 脚本；不改用外部格式化或顺便重排。以 `node --check`、定向测试、`git diff --check HEAD` 和人工 diff 范围检查代替，确认无空白错误或无关格式修改。

### Typecheck

- [x] 项目生产源码为 JavaScript/ES modules，无独立 typecheck 脚本或类型构建步骤；以 `node --check src/notifications-host.mjs`、`node --check lib/notifications-host.js` 与测试夹具的可加载/可运行性为语法验证，不声称已做静态类型检查。

### 实机验收（用户执行或另行明确授权）

- [ ] 自动化覆盖 Host 写出的三个独立 UTF-8 文件及 PowerShell 三节点排列契约，不执行真实通知。获批安装到目标 Windows DSH 后，完成两个项目下的具名会话并触发一个待处理，查看系统横幅或通知中心：状态为首行，项目名在上、会话标题在下，各占独立行；仅项目或仅标题的情况不出现错位或多余占位行。另看长名称/系统勿扰状态，记录实际可见结果，不把系统截断归为插件丢数据。

---

## Plan Self-Review

本节记录 Coding 前的计划自检；不表示任何实现或自动化已经执行。

### 需求覆盖

| 已确认要求 | 计划落点 | 验证依据 |
| --- | --- | --- |
| 系统通知同时显示项目名，不再只有会话标题 | Step 2 在 Host 捕获 `projectName`，队列把 `项目名 · 会话标题` 写入第二文本槽，第一槽保留状态 | Step 1 第 3 项检查假子进程实际读到的两个文件；实机验收只检查系统呈现 |
| 项目名应是项目显示名，不是路径末段 | 只读当前 `Workspace.title`；`header.cwd` 仅用于身份匹配，不输出 | 第 4 项验证清洗和独立降级；第 6 项验证无目录与子目录不猜测 |
| 不能产生性能问题 | 不新增订阅、定时器、索引或缓存；仅可投递通知触发一次内存注册表扫描，入箱和客户端不增加字段 | 第 5 项读取门禁；Step 2 Verification 明确 `O(工作区数量)` 与不声称实测耗时 |
| 不破坏现有通知行为 | 完成与待处理仍共用 `appendRecord`；标题和项目在首次 `await` 前独立捕获；队列、收件箱、Remote、PowerShell 不变 | 第 3 项快照与所有类型；既有 Host、签名、安装、客户端回归与最终范围检查 |
| 仅在系统通知范围增加信息 | 项目名不入库、不写日志、不回传客户端，不修改配置文案、样式或点击行为 | 确认无需修改列表、Changed Files Tracking 与最终 diff |

### 对现有实现的核对

- 复核本机 DSH `0.3.0-rc.3` 的 `dsh-workspace/src/index.ts`：`WorkspaceRegistry.list()` 按持久注册顺序返回现有实体数组，是不做持久化读取的同步投影；`src/entity.ts` 的 `path`、`title` 是普通 getter。方案不依赖任何私有存储或新增宿主投影。
- 复核 `WorkspaceEntity.attachSession`：成员路径先规范化 `header.cwd`，再与持久 `Workspace.path` 精确比较。计划采用相同的规范字符串相等规则；不扫描会分配新数组的 `sessionIds`，也不添加未经宿主确认的路径推断。
- 复核 `src/notifications-host.mjs`：标题读取器必须依赖 `sessions` 与 `sessionProjections`，项目读取器必须依赖 `sessions` 与 `workspaceRegistry`，所以确实是两个共享 `sessions` 的独立可选 scope。测试夹具原先是每个服务名只保存一个入口，若不改为集合，测试会错误地让其中一个读取器不挂载。
- 复核 `appendRecord` 与收件箱：标题在 `await inbox.append` 前捕获，只有入箱接受且票据有效才入系统队列。项目读取放在同一同步窗口才能保持快照一致；复用新列表查询无法提前知道重复记录，因此不承诺重复待处理 RPC 零读取。本次只记录该既有边界，不扩展收件箱 API。

### 自检修正记录

1. **补充晚挂载与精确匹配验证。** 原 Step 1 只用已绑定注册表验证正常和降级，未直接证明注册表晚于 Host 就绪时仍能工作，也未证明子目录不会自动归到父项目。已在 Step 1 新增第 6 项的可执行用例；这只增加计划内的测试，不扩大产品修改范围。
2. **校正读取次数表述。** 性能结论限定为符合投递条件且未被完成高水位过滤的完成触发，以及实际进入 `appendRecord` 的待处理 RPC；重复待处理重试可能在既有入箱去重前读取一次名称。不把计划描述成“重复 RPC 零项目读取”，也不为此改变入箱语义。
3. **确认实现切口与正式需求一致。** 保留正文第二槽的方案，保持 PowerShell 和持久协议不变；没有把应用内收件箱、目录名兜底、缓存或新配置混入执行范围。

结论：在以上修正落入 Step 1 后，计划覆盖已确认需求，当前无需要变更产品影响范围的 Plan Adjustment。

---

## Plan Adjustment

### 原计划

首轮 Coding 为保持 PowerShell 不变，把项目名与会话标题用 ` · ` 合并到同一个正文文本节点，系统通知只有状态和正文两槽。原计划明确不修改 `src/notifications/toast.ps1` 或 `lib/notifications/toast.ps1`。

### 新发现（用户追加要求）

用户在首轮完成后明确要求：**项目名在上，会话标题在下**。同一个文本节点中的分隔符或换行不能可靠表达 Windows Toast 的独立行；`ToastGeneric` 本身支持最多三个文本元素，因此应分别输出状态、项目、会话三个文本节点。

### 为什么需要调整

- 仅把 Host 的分隔符改成换行仍依赖系统对单节点换行的处理，无法保证上下两行；独立节点才能表达明确的三行层级并分别由系统截断长项目名或长会话标题。
- Host 需要把项目和会话写为独立文件，PowerShell 需要读取可选项目文件并调整三节点布局；其安装路径、AUMID 查找、Win32 发送入口与异常行为均可保持原样。
- 首轮“不修改 PowerShell”的最小范围被新的呈现要求替代；不涉及客户端、收件箱、Remote、设置或依赖。

### 调整范围

- `src/notifications-host.mjs`：不再拼 ` · `；写独立的 `project.txt`，正文文件只承载会话标题（项目存在而标题缺失时为空）；继续在入箱前捕获并清洗，新增 `-ProjectFile` 参数，保留原参数及超时清理。
- `src/notifications/toast.ps1`、`lib/notifications/toast.ps1`：保留原参数并增加可选 `ProjectFile`；使用三节点 `ToastGeneric`。项目存在时写第二节点项目、第三节点会话；项目缺失时把会话放第二节点；无项目无标题时仍用原回退文案，不留下中间空行。
- `scripts/test-notifications-host.mjs`：读取状态、项目、会话三个文件；断言两者都有、仅项目、仅标题、都缺失及全部通知类型；增加 PowerShell 三节点与项目在上、会话在下的源码契约回归。
- `lib/notifications-host.js`：由构建重新生成，与 Host 源同步。
- 未新增其它文件；计划内原定的客户端和协议不改结论保持。

---

## Execution Log

Coding 已在干净基线 `4361744` 的隔离工作树 `.agents/worktrees/windows-notification-project-name`（分支 `codex/windows-notification-project-name`）完成。主工作树中的并行改动未带入、未修改；未提交、未推送、未安装到日用 profile、未发送真实 Windows 通知。

### Plan Self-Review Completed

Modified:

- `docs/plans/2026-12-23-windows-notification-project-name-implementation-plan.md`

Changes:

- 新增晚挂载、缺 `cwd` 与子目录不继承的测试设计。
- 增加需求追踪、宿主源码复核、读取次数边界说明和本节日志。
- 更新 Changed Files Tracking 中计划文档的用途说明。

Reason:

- 让每个已确认要求都有明确落点和可观察验证，避免把共享 `sessions` 的测试夹具限制、重复 RPC 的既有捕获时点或路径推导误写为已保证行为。

Verification:

- 只读核对本机 DSH 的 Workspace 列表、实体 getter 与路径匹配实现，并对照通知 Host 与测试夹具；产品源码、测试、生成物和 PowerShell 均未改动，未运行测试或构建。

### Baseline

- 工作树创建后运行 `node --test scripts/test-notifications-host.mjs`：24 tests / 24 pass / 0 fail / 0 skipped，作为实施前基线。
- 目标源码、生成 Host、PowerShell 源/分发副本及测试文件与计划核对时一致；未发现 Plan Conflict。

### Step 1 Completed

Modified:

- `scripts/test-notifications-host.mjs`

Changes:

- `hostFixture` 的 `scopes` 从每个服务单个入口改为 `Set`，`bind` 通知所有等待该服务的可选 scope。
- 新增 `bindWorkspaceProjects` 最小读取夹具。
- 新增 4 项项目上下文用例：完成与全部待处理类型；独立降级与字符清洗；读取门禁；注册表晚挂载与精确 `cwd` 匹配。
- 验证阶段在同一用例内把第二个会话加强为复用同一标题的普通 fork，实际覆盖跨项目同名与 fork 沿用项目；没有新增产品改动。

Reason:

- 先以真实临时文件内容证明缺失的项目上下文，并保证标题/项目两个独立可选 scope 都能在 fixture 中真实挂载。

Verification:

- 写测试后运行 `node --test --test-name-pattern='project|project names' scripts/test-notifications-host.mjs`：4 tests / 0 pass / 4 fail，四项均到达实际正文断言并因缺少项目名失败，不是夹具错误。
- 同一阶段完整运行 `node --test scripts/test-notifications-host.mjs`：24 pass / 4 fail；旧用例未因集合式 fixture 回归。

### Step 2 Completed

Modified:

- `src/notifications-host.mjs`

Changes:

- 将 `readWindowsSessionTitle` 泛化为 `readWindowsText`，保留原有非法字符过滤、空白折叠和 trim。
- 在仅 Windows Toast 可用的现有作用域中增加独立 `workspaceRegistry` 可选读取器：读取活会话的 `header.cwd`，按 `Workspace.path` 精确匹配后取当前 `title`。
- `appendRecord` 在 `inbox.append` 前独立捕获项目名和标题；队列项新增一个 `projectName` 字符串。
- `drain` 将两者以 ` · ` 合成第二槽上下文并保持原队列、超时、失效和清理。

Reason:

- 在系统负载形成边界补齐权威项目上下文，同时保持入箱协议、Remote、客户端和 PowerShell 不变；快照避免排队期间改名串题，按需读取避免常驻副本。

Verification:

- `node --check src/notifications-host.mjs`：退出 0。
- `node --test scripts/test-notifications-host.mjs`：28 tests / 28 pass / 0 fail / 0 skipped；原 24 项与新增 4 项全部通过。

### Step 3 Completed

Modified:

- `lib/notifications-host.js`
- `docs/plans/2026-12-23-windows-notification-project-name-implementation-plan.md`

Changes:

- 在隔离工作树执行现有构建，生成 Host 与源文件同步；构建没有产生客户端、PowerShell、构建脚本或安装脚本差异。
- 根据实际文件更新 Changed Files Tracking、勾选验证项并记录本日志；实机验收保持未执行。

Reason:

- 确保部署入口加载更新后的 Host，并依据实际结果而非计划初始化状态交付。

Verification:

- `npm.cmd run build`：退出 0；仅有 npm 对既有用户配置项的未知键警告，无构建错误。
- `node --check src/notifications-host.mjs`、`node --check lib/notifications-host.js`：均退出 0。
- `src/notifications-host.mjs` 与 `lib/notifications-host.js` SHA-256 均为 `f8d7c4c4443a0d3157bec14c7fbf95f4cb9696b4fe6675d9f52f8ed1187ce779`；PowerShell 源/分发副本仍均为 `f0c8385eb09c5cfe61e6040120c35e2e44b6c7defe599523f57d82a63782c518`，无差异。
- 构建后复跑 `node --test scripts/test-notifications-host.mjs`，并在加强同名/fork 断言后再次复跑：最终 28 pass / 0 fail / 0 skipped。
- `node --test scripts/test-host-signatures.mjs scripts/test-install.mjs`：未设置 `DSH_ASAR` 时 76 pass / 0 fail / 7 skipped；跳过项均报告缺少 `DSH_ASAR`。通知安装、相对 PowerShell 路径和 npm 打包断言通过。
- 另以本机 `DSH_ASAR=0.3.0-rc.3` 复跑同两项：82 pass / 1 fail / 0 skipped。唯一失败是既有安装宿主版本门禁期望 `0.3.0-rc.2`、实际 `0.3.0-rc.3`，属基线环境版本差异，与本修改及通知断言无关；未改测试或宿主。
- 最终完整 `npm test`：退出 0，742 tests / 480 pass / 0 fail / 262 skipped。跳过原因为未设置 `DSH_ASAR`（227+3+3+1 项）、未提供 Playwright 安装（28 项）；未把跳过项计为通过。
- `git diff --check HEAD`：无输出；人工复核 diff 仅计划内测试、Host 源码和生成物。计划文档为本任务新增未跟踪文件。
- 未执行：安装插件、打开日用 DSH、发送真实系统通知或核对 Windows 实际横幅/通知中心版式；这些仍需用户实机验收。

### Presentation Adjustment Completed

Modified:

- `scripts/test-notifications-host.mjs`
- `src/notifications-host.mjs`
- `src/notifications/toast.ps1`
- `lib/notifications-host.js`
- `lib/notifications/toast.ps1`
- `docs/plans/2026-12-23-windows-notification-project-name-implementation-plan.md`

Changes:

- 测试先改为读取状态、项目、会话三个独立临时文件，并新增 PowerShell 三文本节点且项目节点在会话节点之前的静态契约。
- Host 不再用分隔符拼接名称：写独立 `project.txt`，正文文件只放会话标题（项目存在而标题缺失时为空），向脚本追加 `-ProjectFile`；仍保留原参数顺序、临时目录清理、超时与队列。
- PowerShell 模板由两节点改为三节点，保留可选 `ProjectFile` 以兼容旧 Host。两者均有值时依次填状态、项目、会话；仅项目时只填前两行并移除空的第三节点；仅标题时状态填首行、会话填第二行并移除空的第三节点；均无值时沿用原品牌/状态回退且不留空节点。Host、脚本和生成副本同步更新。
- 执行计划按用户追加要求更新为上下两行，并记录本 Plan Adjustment。

Reason:

- 用户明确要求项目名在上、会话标题在下。Windows 原生三文本节点让两者各自成行，避免依赖单节点换行或使用不表达层级的同线分隔符。

Verification:

- 实现调整前运行 `node --test scripts/test-notifications-host.mjs`：29 tests / 24 pass / 5 fail；4 项项目载荷测试因项目仍混在正文而未进入独立项目节点失败，PowerShell 三节点契约因仍为两节点失败，属预期 Red。
- 调整 Host 与 PowerShell 后运行 `node --check src/notifications-host.mjs`、PowerShell 只读 AST 语法解析：均成功。`node --test scripts/test-notifications-host.mjs`：29 tests / 29 pass / 0 fail / 0 skipped。
- 为不依赖 Windows 对尾部空节点的隐式处理，又先增加“未同时提供项目与会话时移除未使用第三节点”的契约断言并确认它失败，再补上条件移除。重建后运行 `node --test scripts/test-notifications-host.mjs`：29 pass / 0 fail / 0 skipped；PowerShell 源和生成副本分别经过只读 AST 语法解析成功。
- 最终 `src/notifications-host.mjs` 与 `lib/notifications-host.js` SHA-256 均为 `a053bda58826bf6a17631df154ec91bd45a6bc776d8849ae7e2b54569c0535c2`；`src/notifications/toast.ps1` 与 `lib/notifications/toast.ps1` 均为 `8b8786970e7e2d9b0c0414a266314905d91b54a5407a5784951fec313792687e`，均与源码一致。`node --check lib/notifications-host.js` 与 `git diff --check HEAD` 均通过。
- 最终完整 `npm test`：退出 0，743 tests / 481 pass / 0 fail / 262 skipped。跳过项为未配置的宿主 ASAR/Playwright 环境；未把跳过项计为通过。
- 自动化验证了三文件载荷、PowerShell 节点排列代码及未使用第三节点移除契约；没有执行 WinRT `Show` 或真实系统通知，最终横幅/通知中心外观仍待用户实机验收。上一条 `Step 3 Completed` 中旧的两槽哈希、28 项测试与 dot 分隔符记录是追加调整前的历史结果，由本节最终结果取代。
