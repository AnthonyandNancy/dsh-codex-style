# Codex Windows 会话完成通知 Implementation Plan

> **实施入口：** 执行获批后使用 `executing-plans` 按下列顺序实施；在隔离工作树开始前使用 `using-git-worktrees`。本文件只记录计划，不代表已开始 Coding。

**Goal:** Windows 原生完成通知以「会话已完成」为标题，以该会话完成时已提交的会话标题为正文；没有可用会话标题时，继续使用现有两行固定文案。

**Architecture:** 保留单一 Host 完成事件入口、收件箱去重和串行 Windows 投递。只在 Host 取得该事件的 Windows 投递资格后、等待入箱之前，同步读取 `title` 投影并捕获字符串；队列将该快照写入已有的 `ToastGeneric` 两个文本位。客户端、收件箱协议和原生脚本不变。

**Tech Stack:** DSH `0.2.2-rc.5`、Cordis 可选服务作用域、Node.js / `node:test`、Windows PowerShell / WinRT `ToastGeneric`。

## Global Constraints

- 调查基线：`codex/codex-design-five-fixes` / `a6aba44`；通知链路与合并提交 `8f9253b` 一致。执行开始前重新核对基线。当前已有发布和其他计划相关的未提交改动，不能纳入此任务或被构建覆盖。
- 本计划只补 Windows 成功完成通知的会话标题。执行时保留原开关、事件筛选、去重、串行队列、超时、卸载、不重放和失败隔离；不新增依赖、RPC、持久字段、主题样式、图标或平台。
- 本条需求**仅替代**[原通知实施计划](../../plans/2026-12-09-codex-session-notifications-implementation-plan.md#L184)中「不把会话标题写入系统通知」的限制。不传提示词或回复原文、工作区路径、会话 ID，也不添加点击回跳、注册表协议、浏览器兜底、执行策略绕过或勿扰例外。
- 不在计划阶段修改实现、重建产物、启动 DSH 或跑测试。正式执行也不安装到日用 profile；安装版实机验收由用户完成。提交、合并、推送和发布不属于本计划授权。

---

# 当前实现

1. rc.5 的 `dsh-agent-loop/src/agent.ts` 提交 `turn/end`；`dsh-session/src/index.ts` 将事件放入日志后才调用 `session/event` 观察者。`src/notifications-host.mjs` 的全局监听器只接收合法的成功完成事件，排除 `header.origin === 'subagent'`，不排除普通 fork。
2. Host 用同一活会话的高水位和已保留的 `(sessionId, seq)` 去重。收件箱记录只有 `sessionId / seq / time / read`。事件到达时捕获系统投递 generation；只有新记录被收件箱接受后，才把 generation 提交给现有 Windows 队列。
3. 队列固定写出 `DSH Codex Style` 和 `会话已完成`。`src/notifications/toast.ps1` 已可读取任意两段 UTF-8 文本，通过 XML 文本节点填入原生 `ToastGeneric`，以匹配已安装 DSH 快捷方式的 AUMID 发送。**会话标题未进入负载，而非进入后被 Windows 截断。**
4. rc.5 的 `dsh-session-title/src/index.ts` 把手动名称、宿主的确定性起名和标题提供器结果提交为 `session/title`。`title` 投影以最新已提交值为准，未命名时为 `null`；`dsh-session-projection/src/index.ts` 的 `snapshot(session, ['title'])` 同步读取该项并追到已提交的日志位置。不需要另订阅标题或调用会扫描会话日志的 `sessionTitle.get(session)`。
5. `src/client.js` 的侧栏和 `src/notifications.js` 的应用内收件箱消费客户端会话目录；收件箱已按「会话已完成 → 会话标题」展示。客户端 `displayTitle` 可回退到目录名或会话 ID，也会随之后的重命名更新，不能用作 Windows 历史通知的标题快照。

## 参考实现和已确认的呈现

- Claude 参考 `D:/code/ai/dsh-claude-style/code`（`fixbug_huihua_2`，`73b4be9a`）：`packages/client/src/shared/attention-feed.ts` 按事件会话取名，`packages/client/src/features/notifications/notifications.ts` 将状态放在标题位、会话名放在正文位，`packages/host/src/notify.ts` 与 `packages/host/src/notify/toast.ps1` 交给系统。只借鉴两层信息结构，不复制其前端探测与轮询、目录／ID 兜底、更多状态、协议注册、激活动作或音频策略。
- Codex 参考：[design.md](https://codex-design.beacon.host/design.md)、[样式](https://codex-design.beacon.host/codex-design.css)、[tokens](https://codex-design.beacon.host/tokens.json)、[原应用样式渲染](https://codex-design.beacon.host/real/)、[组件](https://codex-design.beacon.host/components/)、[截图对照](https://codex-design.beacon.host/audit/)、[markup 报告](https://codex-design.beacon.host/app-markup-report.md)、[SVG](https://codex-design.beacon.host/icons-real.json) 和 [Lottie](https://codex-design.beacon.host/lottie-icons.json)。调查盘点了 101 项可访问资源；另有 59 个 KaTeX 字体引用未能取得，不作为通知证据。`Toast` 是应用内底部反馈，`Notification card` 是 Web 示例；公开的实机对照基于 macOS，不是原版 Codex 的 Windows 完成横幅。这里按已确认的信息层级和现有收件箱文案做 Codex 化，不拿 Web CSS 或 SVG 模仿 Windows Shell。
- 已确认的两个内容槽，不包含 Windows 自己显示的应用名或图标：

| 场景 | 第一槽：通知标题 | 第二槽：通知正文 |
|---|---|---|
| 会话具有可用的已提交标题 | 会话已完成 | 修复侧栏搜索焦点（示例，实际为该会话标题） |
| 投影不可用、无有效标题或读取抛错 | DSH Codex Style | 会话已完成 |

# Impact Map

## 直接修改

| 文件 | 改动 | 为什么需要 |
|---|---|---|
| `src/notifications-host.mjs` | 可选接入 `sessionProjections`；清理并捕获完成时的标题；原队列项由纯 generation 变为 `{ ticket, sessionTitle }`，决定两个 UTF-8 文本槽。 | 内容在这里产生，现有 Windows 传输已经支持两槽。 |
| `scripts/test-notifications-host.mjs` | 用现有 Host fixture 的 `bind`/`emit` 和假子进程覆盖实际文件内容、读取时点、降级、持久记录不变。 | 避免仅测试纯函数而遗漏异步队列或文件槽对调。 |
| `lib/notifications-host.js` | 通过 `npm run build` 生成，不手改。 | 已部署的 `lib/host.js` 加载这个文件。 |

## 关联检查

- **标题来源与时序**：检查只读取完成事件对应的活会话、只选 `['title']`，不受前台切换影响。标题尚未提交、投影未注册、或服务暂时不可用，均不阻塞入箱与发送。
- **通知资格与生命周期**：检查 generation 仍在事件同步阶段获取；关闭或重开开关、子进程能力撤销时，旧等待项保持失效；卸载仍中止活动进程。投影服务挂载／卸载只影响随后事件的标题读取，不改写已捕获文字。
- **分发与消费**：复用安装测试确保原生脚本仍随包发布、相对定位；复用 Host 合约和客户端回归确认 `watch`/`markRead`、未读和导航不受影响。

## 确认无需修改

- `src/notifications/toast.ps1`、`lib/notifications/toast.ps1`、`scripts/build.mjs`、`scripts/install.mjs`、`src/host.mjs` 及其生成物：保持既有脚本、构建入口、安装清单和根注入不变。
- `src/notifications.js`、`src/client.js`、`src/chrome.js`、`src/style.css`、`assets/icons.json`：不改收件箱显示、设置页、铃铛、圆点、主题或图标。没有新 SVG 需求，无需访问 Firefox 或 ChatGPT 网页端。
- `v1.json` 的结构、权限、读状态、Remote 签名、版本及发布文件不变。也不修改旧实施记录或 Claude 仓库。

## 风险 / 注意点

- **信息出现在系统表面**：标题可能由宿主从首条提示词推得，系统通知中心或锁屏可能展示；只传宿主已接受的标题，不另取内容、不把标题写入插件日志、命令行或收件箱。UTF-8 临时文件正常路径由现有 `finally` 清理；Windows 仍按自己的历史保留策略保存已接收的通知。
- **通知是完成时的凭据，不是会话列表的实时副本**：队列等待或发送后重命名，不篡改这次通知；晚到的自动标题不补发。相比发送时查列表、监听标题更新或等待自动命名，快照避免并发串题、延迟和跨窗口依赖，也不增加缓存、轮询和落盘格式。
- **原生渲染边界**：[Windows 通知内容契约](https://learn.microsoft.com/en-us/windows/apps/develop/notifications/app-notifications/app-notifications-content)允许传两个文本槽，但横幅时机、系统应用名和图标、可视行数与长文本截断由 OS 控制。没有原版 Windows 同场景素材，不能仅依据现有 reference 判定一比一；不因此扩大改动到自绘或应用身份。

# Mini Plan

## 1. 写只覆盖 Windows 两槽内容的回归

**文件：** `scripts/test-notifications-host.mjs`。现有测试能从假子进程的 argv 取得 `TitleFile`/`BodyFile`，但只断言了固定文案。保留原用例；在 `waitUntil` 之后、既有 Windows 生命周期用例之前加入以下 helper 和用例。无需改现有 fixture。

- [ ] 添加代码：

```js
function captureToastPayloads(host, holdFirst) {
  const sent = [];
  host.bind('subprocess', { spawn(spec) {
    const textFile = key => spec.argv[spec.argv.indexOf(key) + 1];
    const done = (async () => {
      const pair = await Promise.all([
        readFile(textFile('-TitleFile'), 'utf8'),
        readFile(textFile('-BodyFile'), 'utf8')
      ]);
      sent.push(pair);
      if (holdFirst && sent.length === 1) await Promise.race([holdFirst, aborted(spec.signal)]);
      return { exitCode: 0 };
    })();
    return { done };
  } });
  return sent;
}

test('Windows completion Toast uses each session title committed at completion', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const firstSession = { id: 'first', header: {} };
  const fork = { id: 'fork', header: { parentSession: 'first' } };
  const titles = new Map([
    [firstSession, '修复侧栏 & <搜索> 🔍'],
    [fork, '\t第二条\r\n会话\u0000\uD800\uFFFE\uFFFF 🚀  ']
  ]);
  const reads = [];
  host.bind('sessionProjections', { snapshot(source, keys) {
    reads.push([source, keys]);
    return { values: { title: titles.get(source) } };
  } });
  let release;
  const holdFirst = new Promise(resolve => { release = resolve; });
  t.after(release);
  const sent = captureToastPayloads(host, holdFirst);

  const firstAppend = host.emit(firstSession, end(1));
  titles.set(firstSession, '入箱完成前另一个名称');
  await firstAppend;
  await waitUntil(() => sent.length === 1, 'first completion did not reach Toast');
  await host.emit(fork, end(2));
  assert.equal(sent.length, 1, 'the next completion waits behind the active Toast');
  titles.set(fork, '等待投递时的新名称');
  release();
  await waitUntil(() => sent.length === 2, 'queued fork did not reach Toast');

  assert.deepEqual(sent, [
    ['会话已完成', '修复侧栏 & <搜索> 🔍'],
    ['会话已完成', '第二条 会话 🚀']
  ]);
  assert.deepEqual(reads, [[firstSession, ['title']], [fork, ['title']]]);
  const items = [record(2, fork.id), record(1, firstSession.id)];
  assert.deepEqual(await snapshot(host.client('owner')), items);
  assert.deepEqual(JSON.parse(await readFile(inboxFile(host.profileDir), 'utf8')), { version: 1, items });
});

test('Windows completion Toast keeps its legacy copy without a usable title', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const sent = captureToastPayloads(host);
  const firstAppend = host.emit(session, end(1));
  let value = '投影挂载后的标题';
  let reads = 0;
  host.bind('sessionProjections', { snapshot() {
    reads++;
    if (value instanceof Error) throw value;
    return { values: { title: value } };
  } });
  await firstAppend;

  const invalidTitles = [null, undefined, 42, '\t\u0000\uD800\uFFFF \n', new Error('projection unavailable')];
  for (const [i, invalid] of invalidTitles.entries()) {
    value = invalid;
    await host.emit(session, end(i + 2));
  }
  const toastCount = invalidTitles.length + 1;
  await waitUntil(() => sent.length === toastCount, 'each accepted success should use fallback text');

  value = '后来才提交的标题';
  host.update(false);
  await host.emit(session, end(toastCount + 1));
  host.update(true);
  assert.equal(reads, invalidTitles.length, 'do not read while disabled or retrospectively');
  assert.deepEqual(sent, Array.from({ length: toastCount }, () => ['DSH Codex Style', '会话已完成']));
  assert.deepEqual(
    await snapshot(host.client('owner')),
    Array.from({ length: toastCount + 1 }, (_, i) => record(toastCount + 1 - i))
  );
});
```

- [ ] Red：运行 `node --test --test-name-pattern='Windows completion Toast' scripts/test-notifications-host.mjs`。预期原实现仍能送出固定文案，但无标题投影读取、具名事件的两槽断言不成立；环境／超时问题不算 Red。

## 2. 捕获已提交的标题并复用现有投递

**文件：** `src/notifications-host.mjs`。输入仍为现有 `(session, event)`；队列仍用事件到达时捕获的 generation 控制是否有效。只新增在符合资格时同步读取投影，以及把字符串加入已接受事件的临时队列项。

- [ ] 在 `createWindowsToastQueue` 前加入：

```js
const WINDOWS_COMPLETION_TEXT = '会话已完成';

function readWindowsSessionTitle(readTitle, session) {
  let value;
  try {
    value = readTitle?.(session);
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

这里仅去掉 XML 1.0 不接受的码点（包括孤立代理项）并折成单行；正常中文、emoji 和 `<>&` 保持原义，由已有 `CreateTextNode` 安全处理。复用宿主标题，不生成插件自定义名字或叠加长度截断。

- [ ] 在 `applyNotificationsHost` 中，`const toast = …` 之后、`settingsSupported` 判断之前加 `let readTitle;`。在原设置能力判断内部，把单独的 `if (toast) ctx.inject(['subprocess'], …)` 替换为：

```js
    if (toast) {
      ctx.inject(['subprocess'], scope => {
        if (typeof scope.subprocess.spawn === 'function') {
          scope.effect(() => toast.bind(scope.subprocess), 'codex-style: Windows notification delivery');
        }
      });
      ctx.inject(['sessionProjections'], scope => {
        const provider = scope.sessionProjections;
        if (typeof provider?.snapshot !== 'function') return;
        scope.effect(() => {
          const read = session => provider.snapshot(session, ['title'])?.values?.title;
          readTitle = read;
          return () => {
            if (readTitle === read) readTitle = undefined;
          };
        }, 'codex-style: Windows notification session title');
      });
    }
```

投影和子进程分别绑定；不能把二者合并成必需注入，否则缺失标题能力时会停止原有投递。清理只释放对应的读取函数，不触发重试或重放。

- [ ] 在现有事件监听中保留过滤与高水位逻辑，替换从 `const ticket` 开始的投递片段：

```js
      const ticket = toast?.capture();
      const sessionTitle = ticket === undefined ? '' : readWindowsSessionTitle(readTitle, session);
      return inbox.append(record).then(added => {
        if (added && ticket !== undefined) toast.enqueue(ticket, sessionTitle);
      }).catch(report);
```

- [ ] 队列 `drain()` 将 `const ticket = pending.shift();` 换成 `const { ticket, sessionTitle } = pending.shift();`。把两个固定 `writeFile` 调用换成下列代码；原 argv、前后 `current(ticket)` 检查、超时、清理不变：

```js
        await writeFile(titlePath, sessionTitle ? WINDOWS_COMPLETION_TEXT : 'DSH Codex Style', { encoding: 'utf8', flag: 'wx' });
        await writeFile(bodyPath, sessionTitle || WINDOWS_COMPLETION_TEXT, { encoding: 'utf8', flag: 'wx' });
```

将 `enqueue` 替换为：

```js
    enqueue(ticket, sessionTitle) {
      if (!current(ticket) || pending.length >= INBOX_LIMIT) return;
      pending.push({ ticket, sessionTitle });
      schedule();
    },
```

- [ ] Green：运行 `node --test scripts/test-notifications-host.mjs`；新用例通过，原开关、持久化、只增不重放、失败隔离、超时和队列容量回归继续通过。

## 3. 重建、检查分发并验收范围

**文件：** 仅让 `lib/notifications-host.js` 随源码更新。构建仍使用现有 `scripts/build.mjs`；该脚本也会重写客户端目录下的现有产物，因此只在经批准的干净执行工作树运行。

- [ ] 运行以下命令，检查 JS 语法、构建和通知产物复制。预期全部退出 0：

```bash
node --check src/notifications-host.mjs
npm run build
node --check lib/notifications-host.js
node --input-type=module -e "import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; for (const [source, deployed] of [['src/notifications-host.mjs', 'lib/notifications-host.js'], ['src/notifications/toast.ps1', 'lib/notifications/toast.ps1']]) assert.deepEqual(readFileSync(source), readFileSync(deployed));"
```

- [ ] 运行全量自动化与打包检查。以下为已调查的 Windows Git Bash 测试路径（只读已装 ASAR，浏览器运行无头测试，不打开日用 DSH）；同类环境可用等效路径：

```bash
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright' \
DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe' \
DSC_BROWSER_CHANNEL=chrome npm test

npm pack --dry-run --ignore-scripts --json
git diff --check HEAD
git status --short
git diff --name-only HEAD
```

预期现有安装、Host 签名和客户端通知回归通过；记录实际通过、失败和跳过数，不把环境跳过当成验证通过。打包输出应包含 `lib/notifications-host.js`、`lib/notifications/toast.ps1`，不含源码或测试副本。除独立计划文档外，预计只看到 Impact Map 的三个代码／测试／生成文件；若发现基线差异或确需额外文件，先说明影响再调整计划，不顺手改其它文件。仓库无独立的 lint 或 typecheck 命令。

# 验证方案

| 检查 | 预期 | 证据 |
|---|---|---|
| 两条具名会话，其中一条是普通 fork | 第一槽都为「会话已完成」；第二槽各自对应。第一条在写盘前改名、第二条在队列内改名，均保留完成时名称。 | 新 Host 文件内容用例。 |
| 标题缺失、空白、非字符串、XML 非法字符、读取异常和 Unicode | 不丢通知；无有效名称时维持旧两槽；有效中文、emoji、标点保留，换行收成一行。 | 两条新增用例；现有 PowerShell 文本节点不变。 |
| 设置关闭、写盘中切换、队列积压、卸载或无 Windows 能力 | 原 generation 防止旧等待项重放；关闭时不读标题但照常入箱；失败、超时及容量行为不变。 | 新增禁用断言和现有 Host 生命周期用例。 |
| 子代理、失败、取消、重复、历史记录 | 不发新的系统完成通知；不会增加订阅或把标题放入 JSON / Remote。 | 现有筛选、去重、鉴权用例及新增持久化记录断言。 |
| 应用内收件箱和分发 | 铃铛、未读、回跳、开关独立行为保持原样，脚本仍可相对定位。 | 现有客户端、签名、安装测试；构建字节及包清单检查。 |
| 安装版 Windows 手动验收（用户执行） | 给两个会话命名并分别完成，其中一条完成时切换到另一会话。核对系统通知中心「会话已完成 → 对应标题」。另看横幅是否出现；通知中心正确、横幅未出现时记录 Windows 横幅／勿扰状态，不把它混为缺标题。 | 同一安装版实测；如要求与原版 Windows Codex 像素对照，需要另有同版本、同缩放、同场景的原版截图。 |

## Plan Adjustment

- **原计划：** Step 3 使用项目默认并发运行全量测试，随后检查打包与最终变更范围。
- **新发现：** 原始分支基线 454/454 通过；实现后默认并发全量运行 454/456 通过，scripts/test-body-markdown.mjs:70 的渐进展开阈值和 scripts/test-body-smoothing.mjs:90 的空闲帧数断言失败。这两处正文逻辑、测试及客户端产物没有变更。
- **获批调整：** 用户确认先用相同 DSH ASAR 和无头 Chrome 定向复跑以上两项，再对 package.json 的同一份完整测试文件清单用 node --test --test-concurrency=1 执行。保留原失败记录，不把它计为通过；打包与范围检查照原计划执行。
- **新增修改范围：** 无。只调整验证调用及本计划的记录，不修改正文代码、测试、打包配置或通知实现。

### 第二次调整：保留全量失败记录，补定向复验与打包

- **原计划：** 针对初次失败的两条正文用例复验，再串行执行完整清单，随后完成打包检查。
- **新发现：** 两条原失败用例定向 2/2 通过，串行全量中也通过；串行全量为 455/456，另有 `scripts/test-body-work-steps.mjs:163` 的局部分组展开动画断言失败。该用例在基线通过，相关源码、测试和客户端产物未改动；原因未确认。
- **获批调整：** 用户确认仅定向复跑这条动画用例并独立执行打包检查，不再重跑全量。保留默认并发 454/456 和串行 455/456 的原始结果，定向通过也不计为全量通过。
- **新增修改范围：** 无。仅调整验证调用和计划记录，不改正文代码、测试或通知实现。

## Execution Log

- **工作树：** `worktrees/codex-windows-notification-session-title`，分支 `codex/windows-notification-session-title`，基于 `codex/codex-design-five-fixes` 的 `a6aba44`。只在该树中执行，不带入原工作树的未提交变更。
- **Step 1 Completed：** 复用 Host 夹具，新增两条会读取实际 UTF-8 投递文件的回归；原实现出现两项预期的断言失败。
- **Step 2 Completed：** 只读取对应会话的 `title` 投影，完成时取值。具名通知第一槽为「会话已完成」，第二槽为会话名；取不到时沿用原文案。通知 Host 测试 12/12 通过，收件箱格式、开关、队列失效规则不变。
- **Step 3 Completed（按获批范围执行，非全量通过）：** 构建、JS 语法、源码与分发文件字节比对、独立打包预览和 `git diff --check HEAD` 通过。串行全量仍留一项正文动画失败，定向复跑也未通过；按获批范围不再运行全量或修改正文。未运行安装版 Windows 实机检查。

## Changed Files Tracking

以独立工作树基线 `a6aba44` 为准，包含未跟踪的实施记录。

| File | Action | Change |
|---|---|---|
| `lib/notifications-host.js` | Modify | 由现有构建从 Host 源码生成；字节与源码一致。 |
| `scripts/test-notifications-host.mjs` | Modify | 新增两条回归，读取 Windows 投递实际使用的文本文件，覆盖完成时的标题、无标题回退及收件箱数据不变。 |
| `src/notifications-host.mjs` | Modify | 在可选标题投影中读取完成时的会话标题，将两槽文案交给原 Windows 通知队列；无有效标题时保留固定文案。 |
| `docs/superpowers/plans/2026-12-09-codex-windows-notification-session-title.md` | Add | 把批准的计划复制到独立工作树，补记两次获批验证调整、实施记录和实际变更表。 |

## Verification Results

| 验证 | 通过／总数 | 失败 | 日志 | 备注 |
|---|---:|---:|---|---|
| 隔离工作树基线全量 | 454/454 | 0 | `baseline.log` | 实现前基线。 |
| 新增回归 Red | 0/2 | 2 | `windows-toast-red.log` | 旧实现仍写固定文案且未读取标题投影；两项预期断言失败。 |
| 通知 Host Green | 12/12 | 0 | `windows-toast-green.log` | 完成时标题、普通 fork、Unicode、回退及既有生命周期用例均通过。 |
| 实现后默认并发全量 | 454/456 | 2 | `npm-test.log` | 正文 Markdown 揭示速度和空闲流帧数断言失败。 |
| 两项正文时序用例定向复跑 | 2/2 | 0 | `body-targeted-rerun.log` | 两项均通过；随后在串行全量也通过。 |
| 相同 21 文件清单串行全量 | 455/456 | 1 | `npm-test-serial.log` | 仅局部分组展开动画用例失败。 |
| 局部分组展开动画定向复跑 | 0/1 | 1 | `body-work-steps-targeted-rerun.log` | 同一断言再次失败，未改正文或用例。 |

各轮无跳过、无取消。串行记录另确认 Windows 通知两条新回归、通知设置、收件箱导航与已读、Host 签名和通知安装用例通过。

- **构建与分发：** `npm run build`、源码和生成 Host 的 `node --check` 均通过。Host 与原 PowerShell 脚本各自和分发副本的字节一致。`npm pack --dry-run --ignore-scripts --json` 预览 `xinxing1708-dsh-codex-style-0.5.5.tgz`，包含 `lib/notifications-host.js`、`lib/notifications/toast.ps1`，不含通知源码或测试副本。仓库无独立 lint / typecheck 命令。
- **剩余失败：** `scripts/test-body-work-steps.mjs:163` 在串行全量和定向复跑均未观测到局部分组打开时的高度／透明度动画。基线该用例通过，相关正文代码、测试和客户端产物均未改动；原因未确认，不能判定为已解决或把全量记为通过。
- **实机验收：** 未安装到日用 profile，未发真实 Windows 通知。用户在安装版分别检查通知中心中的两行内容和系统横幅。
- **证据目录：** `C:/Users/guojl/AppData/Local/Temp/dsc-windows-notification-title.RbqhIR`。
