# Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在不改变宿主会话行为与现有插件架构的前提下，让侧栏“最近”只展示最近七天内更新的会话、顶部品牌改用指定内联 SVG、激活会话字重改为 500，并补齐子智能体主会话专属控件的插件样式。

**Architecture:** 继续采用“宿主维护状态与行为，插件只读公开状态、增加可释放 DOM 标记和限定作用域的 CSS”架构。最近列表只在现有 `makeWorkspaceTree` 的渲染输入上增加滚动时间窗口和一个可清理的到期定时器；品牌 SVG 作为构建输入内联进客户端；子智能体仍使用原生页面与交互，只增加主会话作用域标记和专用样式。

**Tech Stack:** Node.js 20+、ES modules、构建期单文件注入、React 19 运行时（源码直接使用 `React.createElement` 别名 `h`）、原生 CSS、Node `node:test`、Playwright/Chromium。

## Global Constraints

- 只修改本计划列出的范围；不顺手重构，不为未来功能增加抽象。
- 不修改已安装 DSH 或 `app.asar`，不增加 Host RPC、数据库、持久化字段、依赖或版本号。
- 宿主继续拥有会话、归档、置顶、项目排序、子智能体目录、续接和停止行为。
- “最近”采用滚动窗口：恰好 168 小时仍显示，超过 1ms 才移除；不按本地自然日计算。
- 不引入逐行定时器、高频轮询、全局 `:has()` 热点或新的无界缓存；所有定时器与监听器必须可释放。
- 遵守 `docs/performance-addendum-2026-12-17-css-invalidation-and-sodium.md` 与 `docs/performance-solution-2026-12-17-first-principles.md`：不新增任何 `:has()`，不扩大 body 级失效域，不把高频会话快照直接订阅到无关 React 外壳；由状态所有者写最小标记，继续使用现有有界投影和按需订阅。
- 活跃子智能体页面指从 Session Panel 或面包屑打开的主视图子会话；右侧栏 `embedded` 会话不在本次直接范围。
- 未经用户明确要求不提交 Git commit；执行期间更新本文件的 Changed Files Tracking 和 Execution Log。

---

## 1. Goal

### 本次修改目标

1. 侧栏“最近”分区只显示 `updatedAt` 落在当前时间之前七天内的非空白、非子智能体、符合现有归档与搜索过滤的会话；页面保持打开时，行也会在到期后自动退出，不产生额外性能问题或内存泄漏。
2. 插件启用后，侧栏顶部只使用需求提供的 `187×24` 内联 SVG 品牌图，不再使用旧 PNG、独立 wordmark 和 HARNESS 徽章。
3. 激活会话标题（包括项目下和“最近”中的同一激活会话）计算字重为 `500`，保持现有背景、圆角、阴影、字号和布局。
4. 子智能体主会话的标题切换器、目录浮层和只读 composer 提示呈现与插件一致的深浅主题外观，不改变原生导航、菜单、只读、续接、排队或停止行为。

### 不包含的内容

- 不把七天过滤应用到项目列表、置顶区、全部对话、搜索结果、搜索窗口的“聊天 / 最近项目”或通知保留期。
- 不把子智能体加入侧栏树、项目成员、搜索或通知；不替换原生只读 composer；不恢复子智能体的插件模型选择器。
- 不新增右侧栏 `embedded` 子会话专属皮肤，不处理子智能体外部任务执行逻辑。
- 不扩展 DSH 版本支持范围，不修改宿主签名白名单，不更新发布归档或版本号。

### 成功标准

- “最近”中不存在超过七天的会话；等待到期时间后无需宿主推送即可自动消失。
- 最多只有一个归属该树实例的到期 timeout；隐藏、折叠、搜索、平铺、卸载后归零，恢复可见时立即按新时间校准。
- 生成客户端包含且仅使用新的内联 SVG 品牌；旧 PNG 不再被读取、嵌入或显示，明暗主题可读。
- 静态 CSS 和真实 Chromium 计算样式均确认激活行是 `500`，已有 `550` 断言全部更新。
- 子智能体主会话的原生专属控件被稳定锚点命中；普通会话、可续接子会话及宿主功能无回归。

---

## 2. Current Understanding

### 当前实现

- 生产入口是 `src/client.js` 的 `apply(ctx)`；`scripts/build.mjs` 把 `src/chrome.js`、`src/client.js`、其它模块及 CSS 合并到生成的 `lib/client.js`。测试默认读取生成产物，因此每个实现步骤后都需要重新构建再验证。
- **最近列表：** `makeWorkspaceTree` 使用 `useActiveSource` 订阅宿主 `sessions.list`、`workspaces.list`、完成状态与布局面板。`projectionCache.row()` 复用 row 对象并保存 `updatedAtNumber`；`ordered()` 排除 `origin === 'subagent'` 和空白会话后按更新时间倒序缓存；`visible` 应用归档和搜索过滤；`groups` 从同一 `visible` 派生置顶与项目；“最近”直接渲染 `visible.slice(0, recentLimit)`。当前没有时间谓词、时间状态或到期定时器。
- **当前性能设施与方案约束：** `useActiveSource` 在不活跃时不订阅；已有 `useDerivedSource` / `useActiveDerivedSource` 可把快照投影为原始值，仅投影结果变化才通知消费者；缓存仅随组件实例存在；行状态按实际挂载行订阅；`ProjectFold` 在折叠过渡后卸载行。性能方案明确把 `:has()`、body 级失效放大、全局定时器和无关重渲染列为风险，并要求由状态所有者写最小标记。本次复用这些边界，不把时间逻辑放进全局 body `MutationObserver` 或逐行组件，也不在根外壳直接订阅整份会话快照。
- **搜索窗口：** `searchWindowProjection()` 独立生成搜索会话和最近项目，不渲染侧栏“最近”分区，本次不修改。
- **品牌：** 可见侧栏是 `src/chrome.js` 的 `SidebarChrome` 通过 portal 绘制的 `.dsc-sidebar-shell`。其 header 直接写死旧 PNG `<img>`、`deepseek` 文本和 `HARNESS` 徽章。`scripts/build.mjs` 读取 `assets/dsh-mark.png` 并生成 base64 `BRAND_MARK`。`src/style.css` 和 `assets/chrome.css` 中的旧 mark/wordmark/badge 规则服务这套 DOM。`src/client.js` 另外用旧 PNG 和文字覆盖原生 `sidebar.brand.mark/name`，而原生侧栏在插件壳下整体隐藏。
- **激活字重：** `src/style.css` 共用规则 `.dsc-thread.is-active .dsc-thread-title, .dsc-thread.is-active .dsc-thread-title-text { font-weight: 550; }`。项目行、“最近”行和置顶行共用 `.dsc-thread`，当前测试明确断言 550。
- **子智能体页面：** 已安装的 `dsh-client-ui-subagent`（`0.3.0-rc.3`）通过 `uiWorkspace.openSession(address)` 把 child retain 到 `retainedBy.mainView`；`AppFrame` 仍渲染同一个 `main.conversation`，插件主题、正文和普通 composer 规则已在该文档生效。子会话独有的是：`conversation.session.header.lineage` 的原生切换器（`data-subagent-action`、`data-subagent-panel`）；以及 `one-shot` 或未知模式下 `conversation.composer` chain 返回的 `role="status"` 只读提示。插件 `createConversationHeaderPresenter()` 已能标记通用页头，但 CSS 只覆盖当前标题的直接首 span，没有稳定锚点覆盖切换器、其浮层或只读提示。
- **既有子智能体例外：** `makeModelPicker` 在 `ctx.sessions.subagentAddress(sessionId) !== undefined` 时退出；侧栏 `ordered()` 与 `projectMembers` 过滤子会话；`queue.js` 依据子智能体模式判断可变状态。这些是既有产品行为，不调整。

### 数据流 / 调用链

```text
ctx.sessions.list / ctx.workspaces.list / sessionStatus
  -> useActiveSource(active)
  -> projectionCache.memberships / ordered / row
  -> visible（归档 + 搜索）
  -> groups.pins / activeProjectOrders（项目）
  -> 本次新增 recentRows（仅七天窗口 + 单一到期时钟）
  -> “最近”分页 SESSION_PAGE_SIZE=20 -> SessionRowStatus

ctx.sessions.list -> currentMainSessionId -> ctx.sessions.subagentAddress(id)
  -> data-dsc-frame[data-dsc-subagent-page]（本次新增，可释放）
  -> 原生主会话页头 / composer / 正文继续由 DSH 渲染
```

### 已确认的影响范围

- 生产源码只涉及 `src/client.js`、`src/chrome.js`、`src/style.css`、`src/header.css`、`assets/chrome.css`、构建脚本和品牌资源。
- 生成物 `lib/client.js` 由构建更新，不手动编辑。
- 测试重点是现有 `test-sidebar-recents.mjs`、`test-theme.mjs`、`test-client.mjs`；`test-header-tabs.mjs`、`test-sidebar-pins.mjs` 等作为关联回归。
- 当前没有独立 lint、typecheck、format 脚本；构建中的 `new Script(output)` 是现有语法校验，`npm test` 是完整回归入口。

---

## 3. Implementation Steps

### Step 1

#### Target

- 文件：`scripts/test-sidebar-recents.mjs`。
- 模块：`fixture()` 的 React 假实现、时钟/timer/document/window 注入，以及“最近”相关测试。

#### Current Behavior

- `fixture()` 的 `useEffect/useLayoutEffect` 直接调用函数并丢弃 cleanup，不能验证 timeout、监听器释放或恢复可见。
- 默认会话时间戳是 `100/200/300` 等相对排序值，按真实 `Date.now()` 都早于七天；如果直接加过滤，几乎所有“最近”旧断言都会失败。
- 已有用例覆盖最近去重、排序、归档、分页、缓存复用和隐藏时退订，但没有时间窗口、自动到期或定时器数量断言。

#### Change

- 为 fixture 增加可注入的 `clock.now`，VM 中使用受控 `Date.now`、`setTimeout`、`clearTimeout`，保留 `Date.parse`、`new Date(...)` 与其余正常日期能力；提供 `document.visibilityState`、`add/removeEventListener` 与 `window.addEventListener/removeEventListener` 的内存实现。记录活动 timer 与 listener 数量，支持 `advance(ms)` 触发到期、切换 `hidden/visible`、`unmount()` 执行 cleanup；timer 回调只更新假状态，测试需要再次 `render()` 才把结果映射为 UI。
- 让假 `useEffect/useLayoutEffect` 在依赖变化或卸载时执行上一轮 cleanup，而不是丢弃返回值；不影响 `useCallback/useMemo/useRef` 的既有测试语义。
- 默认夹具改用 `base = fixture clock now` 及相对偏移构造，保持原有相对顺序和所有既有行为断言；同文件内只验证排序、与“最近”无关的 fixture 可以继续使用独立数值时间。
- 先加入以下失败用例，再进入 Step 2：
  1. 默认“最近”包含七天内且未归档的普通会话、包含同属项目的置顶会话；排除恰好在 `now - 168h` 之前 1ms、无效/缺失时间戳、归档、空白、子智能体。
  2. 恰好 `now - 168h` 仍显示；把时钟推进到该行 `updatedAt + 168h + 1ms` 后，无需更改宿主 catalog，该行自动从“最近”消失；置顶区和项目区仍存在该行。
  3. 新近时间戳、宿主更新、重命名、删除继续沿用现有断言；超期行不计入“最近”的 20 条分页和“展开显示/收起”边界。
  4. `active=false`、`recentOpen=false`、输入搜索词、`groupBy='flat'` 或 `document.visibilityState='hidden'` 时没有活动 timer；恢复可见或重新启用后立即按当前时钟重算，不保留旧的到期状态。
  5. 多行同刻或不同刻到期始终只有一个活动 timeout；在可见状态重复收到 `focus`、以及 `hidden → visible` 切换都不积累 timer；unmount 后 timer 和 listener 数均为 0，且不能依赖插件新增对象缓存清理（只验证不新增）。
- 更新旧测试名称中“全部可见会话”等已不再准确的表述，不删除归档、去重、打开会话、拖拽顺序等有效断言。

#### Reason

先固定行为和生命周期，避免实现出一个只在渲染时碰巧过滤、静置后仍泄漏过期行或测试定时器的假通过方案。

#### Risk

- 假 hooks 比真实 React 简化；若修改过大可能影响无关用例。只扩展 cleanup、时钟、事件和 timer，不重写整套夹具。
- 测试推进真实长 delay 不可行，必须使用受控时钟；fake timer 回调需要捕获并隔离异常，避免 unhandled rejection 污染其它用例。

#### Verification

```powershell
node --test scripts/test-sidebar-recents.mjs
```

预期：新加入的时间窗口、自动到期、生命周期用例在旧实现上失败（旧代码仍显示全部 `visible`，且没有到期行为）；其余未改行为基线可解释。记录失败原因后再改生产代码。

---

### Step 2

#### Target

- 文件：`src/client.js`。
- 模块：`RECENT_WINDOW_MS`、`isRecentSession`、`nextRecentExpiry`、组件内 `useRecentSessions`（放在 `makeWorkspaceTree` 邻近的通用纯函数区），以及 `WorkspaceTree` 中“最近”渲染。
- 生成物：随后由构建更新 `lib/client.js`。

#### Current Behavior

- “最近”从 `visible` 直接切片，不感知时间；`recentLimit` 状态属于组件，折叠保留分页。
- 组件渲染期间没有时间状态或 timer 注册。

#### Change

1. 在 `SESSION_PAGE_SIZE` 等常量附近新增：

```js
const RECENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const RECENT_TIMER_MAX_DELAY = 0x7fffffff;

function isRecentSession(session, now) {
  const updatedAt = session?.updatedAtNumber;
  return Number.isFinite(updatedAt) && updatedAt > 0
    && now - updatedAt <= RECENT_WINDOW_MS;
}

function nextRecentExpiry(sessions, now) {
  let expiry = Infinity;
  for (const session of sessions) {
    if (!isRecentSession(session, now)) continue;
    const expiresAt = session.updatedAtNumber + RECENT_WINDOW_MS + 1;
    if (expiresAt > now && expiresAt < expiry) expiry = expiresAt;
  }
  return expiry;
}
```

2. 在 `makeWorkspaceTree` 之前或相邻处增加一个小型 hook，只依赖 row 的 `updatedAtNumber`：

```js
function useRecentSessions(rows, enabled) {
  const [now, setNow] = useState(() => Date.now());
  useLayoutEffect(() => {
    if (!enabled) return undefined;
    let timer;
    const arm = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      const current = Date.now();
      setNow(current);
      const expiry = nextRecentExpiry(rows, current);
      if (Number.isFinite(expiry)) {
        timer = setTimeout(arm, Math.max(1, Math.min(expiry - current, RECENT_TIMER_MAX_DELAY)));
      }
    };
    const resume = () => {
      if (document.visibilityState === 'hidden') {
        if (timer !== undefined) {
          clearTimeout(timer);
          timer = undefined;
        }
        return;
      }
      arm();
    };
    arm();
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('focus', resume);
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('focus', resume);
    };
  }, [rows, enabled]);
  return useMemo(
    () => rows.filter(row => isRecentSession(row, now)),
    [rows, now]
  );
}
```

说明：初始 `now` 直接由 `Date.now()` 取得，比较式仅做数值运算；不把 `now` 当渲染副作用反复写入。只保存最近一次 timer，`arm` 先清理旧 timer 并清空引用，再按最早 `updatedAt + RECENT_WINDOW_MS + 1` 设一个 timeout；超过 32 位 delay 上限时分段重算。未来时钟戳因 `now - updatedAt` 为负仍按同一上界判断，不额外增加缓存。文档隐藏时主动清 timer，恢复可见才重新 `arm`；侧栏不活跃时整个 effect 不订阅事件、不设定时器。

3. 在 `visible` 之后派生：

```js
const recentEnabled = active && recentOpen && !query && !flatGrouping;
const recentRows = useRecentSessions(visible, recentEnabled);
```

`visible`、`ordered`、`groups`、`activeProjectOrders`、`onActiveOrders` 和 `projectMembers` 不变。只把“最近”渲染块内的 `visible.slice(...)`、`visible.length`、`moreButton` 的边界改为 `recentRows`；`row(s, active && recentOpen)`、`SESSION_PAGE_SIZE`、保留 `recentLimit` 的折叠语义和 `ProjectFold` 延迟卸载保持原样。底部“没有任何会话”的空态仍基于原 `visible` 和 `catalog.phase`，不为七天过滤另造全局空态。

4. 不新增 context、store、模块级 Map、Resize/MutationObserver 或后台常驻轮询。时间状态和 timer 属于 `WorkspaceTree` 实例；现有投影缓存继续负责行对象复用。

#### Reason

直接改 `visible` 会误伤项目、置顶、全部对话和搜索。单独派生可在不复制数据的前提下缩小渲染集合；单一到期 timer 保证静止时正确且 O(1) 存活资源，隐藏时零 timer。

#### Risk

- `visible` 引用在 catalog/workspace/view 相关依赖变化时更新，hook 会重新计时；`setNow` 同值由 React 跳过，不会因每次渲染重设 timer。
- 定时器触发时间受浏览器节流和系统休眠影响；`arm` 用实时 `Date.now()` 重新计算而非累加 delay，`visibilitychange` 和 `focus` 负责恢复时校准。
- 恰好在边界时刻保留行，+1ms 到期；测试必须使用相同常量含义，避免 1ms 飘移。
- 新 hook 增加两个全局事件监听（一份组件实例各一个），必须在 cleanup 移除；不允许每次 `arm` 新绑监听。

#### Verification

- 重新运行 Step 1 的定向测试，预期全部通过，包括无宿主更新时到期、显隐恢复、timer/listener 归零。
- 先执行 `npm run build` 再用同一测试验证生成的 `lib/client.js`；可设置现有 `DSH_RECENTS_BUNDLE` 指向不同构建做对照。
- 现有缓存复用、手动排序、归档、置顶、分页、打开会话和拖拽用例无改动通过。

---

### Step 3

#### Target

- 新增：`assets/harness-logo.svg`。
- 修改：`scripts/build.mjs`、`src/chrome.js`、`src/client.js`（仅品牌槽注册）、`src/style.css`、`assets/chrome.css`、`THIRD_PARTY_NOTICES.md`。
- 测试：`scripts/test-theme.mjs`、`scripts/test-client.mjs`。
- 删除：`assets/dsh-mark.png`。

#### Current Behavior

- 构建读取二进制 PNG 并生成 `BRAND_MARK` 常量；`SidebarChrome` 和原生槽都消费该常量。
- 可见品牌由 `<img>`、文字和徽章三个节点组合；浅色用 `filter: brightness(0)` 反色。
- 测试用手写拼接 bundle 时直接重读 PNG 并定义 `BRAND_MARK`。

#### Change

1. 创建 `assets/harness-logo.svg`，原样保存需求提供的整段 `<svg width="187" height="24" viewBox="0 0 187 24" ...>`，包括所有 `fill="var(--harness-logo-foreground, #F9FAFB)"`、芯片字色变量、`harness-logo-whale` / `harness-logo-chip` 裁剪路径和 `aria-hidden="true"`。不改路径、添加 xmlns 以外的新包装标签或引入外部资源。
2. `scripts/build.mjs` 的 `Promise.all` 把 `readFile(assets/dsh-mark.png)` 换成 `readFile(resolve(root, 'assets/harness-logo.svg'), 'utf8')`，输出常量由 base64 改为：

```js
const BRAND_LOGO_SVG = ${JSON.stringify(brandLogoSvg)};
```

不再输出 `BRAND_MARK`。移除旧 PNG 文件和所有源码、测试中的读取引用。
3. `src/chrome.js` 用本地固定组件渲染内联内容，复用现有 `dangerouslySetInnerHTML` 路径，但输入只能来自构建期嵌入的仓库文件：

```js
function BrandLogo() {
  return h('span', {
    className: 'dsc-brand-logo',
    'aria-hidden': true,
    dangerouslySetInnerHTML: { __html: BRAND_LOGO_SVG }
  });
}
```

侧栏 header 的 `.dsc-sidebar__header` 内只保留 `h('div', { className: 'dsc-brand' }, h(BrandLogo))`，其后的通知、搜索按钮容器和事件完全保持。`src/client.js` 删除 `components` 中旧的 `sidebar.brand.mark`、`sidebar.brand.name` 两个覆盖，保留 `settings.trigger` 与其它注册；原生官方品牌即使仍在隐藏的原生树内，也不会再被插件复制成第二份可见或隐藏的内联 Logo。
4. `src/style.css` 删除/替换旧品牌规则：
   - `.dsc-sidebar .dsc-brand` 保留 `min-width:0` 的布局职责，去掉旧 gap；新增 `.dsc-brand-logo` 为 `display:inline-flex; flex:none; align-items:center; color:var(--cx-sidebar-text); --harness-logo-foreground:#F9FAFB; --harness-logo-chip-text:#353638;`。
   - `.dsc-brand-logo > svg { display:block; height:24px; width:auto; }`；这是 SVG 自带 `h-6 w-auto` 在无 Tailwind 环境中的实际实现，不改 `width="187"` 属性。
   - 删除旧 `.dsc-brand__mark`、`.dsc-brand__wordmark`、`.dsc-brand__badge`、`.dsc-brand strong/small`、`.dsc-brand-mark` 及其浅色过滤/徽章规则。
   - 浅色只覆盖变量：`--harness-logo-foreground:#303030; --harness-logo-chip-text:#fff;`，保留 SVG 内部路径变量不变。
   - `assets/chrome.css` 删除不再有消费者的 `.brand__mark`、`.brand__wordmark`、`.brand__badge`；通用 `.brand` 布局由 `src/style.css` 的 `.dsc-brand` 承担。
5. 更新 `scripts/test-client.mjs` 现有手写 bundle 构造（当前为 `readFile(new URL('../assets/dsh-mark.png', ...))` 及 `const BRAND_MARK=...` 一处）使用的资源路径与常量名，确保 `BRAND_LOGO_SVG` 与真实构建同源。更新 `THIRD_PARTY_NOTICES.md`：删除“旧 PNG 仍被编入 lib/client.js”和其固定来源声明，记录当前为需求提供的官方品牌 SVG、仍仅用于已安装 DSH 内识别且保留原权利人声明。
6. 测试先行/同步修改：
   - `test-theme.mjs` 从生成 bundle 解析 `BRAND_LOGO_SVG`，断言开头为指定 `<svg width="187" height="24" viewBox="0 0 187 24" fill="none"`，包含全部路径变量、两个 clipPath、`aria-hidden="true"`；解析后的 CSS 含新容器暗/亮变量，不再包含旧 PNG 反色与旧品牌选择器；生成的 `lib/client.js` 不再含 `BRAND_MARK` 或旧 PNG 数据 URI。
   - `test-client.mjs` 可通过其浏览器夹具检查 `.dsc-brand-logo > svg` 是唯一可见品牌、无 `<img>`/旧文字徽章，计算高度 24px、宽度约 187px；至少用静态/VM 断言确认 `SidebarChrome` 与两个测试 bundle 都消费新常量。真实窗口截图在最终验证补做。

#### Reason

需求指定的是带 CSS 变量和原始路径的内联 SVG，不是可替换成任意图片的图标；同时移除 PNG 与原生槽覆盖可避免旧品牌残留、无效资源和重复 SVG ID。

#### Risk

- `dangerouslySetInnerHTML` 只可接收构建期可信的固定仓库文本，禁止拼接运行时会话数据。
- 移除原生槽覆盖后，极短的加载阶段可能由宿主原生品牌填充隐藏区域；可见插件壳仍由 `.dsc-brand-logo` 独占。不得把完整宽 Logo 塞进宿主 24px 的 mark 容器作为替代。
- 通知与搜索按钮依赖 `margin-left:auto`，Logo 变宽后要测正常和最小展开宽度，不能通过隐藏宿主按钮解决。
- 颜色变量必须分别设置前景和芯片字色，浅色只改 foreground 会把深字叠在深芯片上。

#### Verification

```powershell
npm run build
node --test scripts/test-theme.mjs scripts/test-client.mjs
```

并检查 `rg -n "BRAND_MARK|dsh-mark\\.png|dsc-brand__mark|dsc-brand__badge" src scripts assets lib THIRD_PARTY_NOTICES.md` 不再有实现或测试引用（历史 `docs/plans` 与旧 `CHANGELOG` 不改）。

---

### Step 4

#### Target

- 修改：`src/style.css` 约 768–769 行的激活标题规则。
- 测试：`scripts/test-theme.mjs`、`scripts/test-client.mjs`。

#### Current Behavior

- 两条激活标题选择器均设置 `font-weight: 550`；静态测试正则匹配 `550`，Chromium 用例读取 `getComputedStyle(node).fontWeight` 并断言 `'550'`。
- 非激活项目行测为 `'400'`，选中背景、阴影和圆角由独立规则控制。

#### Change

- 把规则改为 `.dsc-thread.is-active .dsc-thread-title, .dsc-thread.is-active .dsc-thread-title-text { font-weight: 500; }`，并更新注释为实际字重。
- 不动行高、字号、颜色、背景、阴影、overflow、描边或 hover 动画，不限制只在项目区域生效；共享规则使项目内和最近内的激活会话保持相同字重。
- `test-theme.mjs` 的两条正则从 `550` 改成 `500`，增加 `doesNotMatch(...font-weight:\s*550)`；`test-client.mjs` 的浏览器断言、测试名称和说明从 550 改 500，其余非激活、无描边、平台无关、切到插件面板后去激活等断言保持。

#### Reason

需求明确指定图二中项目下激活会话字重为 500；当前实现偏高 50。只改共享视觉令牌即可，无需 JS、DOM 或状态变化。

#### Risk

- 系统字体可能把 500 映射到常规字形；验收以计算值为准并保留视觉截图记录，不在本次增加描边模拟粗体。
- 最近区域激活行会同步从 550 变为 500，这是现有共享选择器的预期一致性；若只改项目反而会不一致。

#### Verification

```powershell
npm run build
node --test scripts/test-theme.mjs scripts/test-client.mjs
```

浏览器用例有 Playwright/Chromium 环境时应实际运行且不跳过；计算值 `fontWeight === '500'`，没有 `webkitTextStrokeWidth`、尺寸或布局回退。

---

### Step 5

#### Target

- 修改：`src/chrome.js` 的 `makeShellChrome` / `ShellChrome`。
- 测试：`scripts/test-client.mjs`（标记安装、切换、清理）；可复用 `scripts/test-header-tabs.mjs` 夹具结构但不必修改其生产逻辑。

#### Current Behavior

- `ShellChrome` 只通过 mount 时的 `useLayoutEffect` 给 frame 和列添加静态 `data-dsc-*` 标记，不订阅会话状态。
- 已有 `currentMainSessionId(sessions)` 只在唯一 `retainedBy.mainView > 0` 时返回 ID；`makeModelPicker` 已有 `ctx.sessions.subagentAddress(sessionId) !== undefined` 的子会话判断。
- 主视图可切换到子会话，原全局样式仍生效，但没有能限定“当前这是子会话页面”的插件属性。

#### Change

1. 在 `ShellChrome` 内复用现有 `useDerivedSource` 把整份 `ctx.sessions.list` 投影为一个布尔值，不把完整会话快照直接放进根组件的订阅渲染路径。选择器用稳定 `useCallback` 包装：先用现有 `currentMainSessionId(snapshot)` 唯一确定 `retainedBy.mainView > 0` 的当前主会话，再以既有 `ctx.sessions.subagentAddress(id) !== undefined` 判断。只有这个布尔结果变化时派生源才通知 React；流式更新、时间变化或其它会话更新仍会执行 O(会话数) 的轻量选择，但不重渲染外壳、不写 DOM。不解析 URL、不读打包 CSS Module 哈希、不扫描整个 DOM 推断子类型。
2. 增加独立 `useLayoutEffect`：通过现有 marker 找同一个 frame（`marker.current?.closest('[data-shell-overlay]')?.parentElement`），布尔值为真时设置 `data-dsc-subagent-page=""`，否则移除；effect 只依赖该布尔值，cleanup 移除属性。该属性与挂载期 frame 标记分开保存/恢复，不影响原 cleanup 对其它属性的还原。禁止在每次会话快照变化时执行 `setAttribute` 或重设无关状态。
3. 保持 `shell.overlay`、`sidebar.workspaces` 的挂载位置不变，不在 `WorkspaceTree` 行中写 frame，不把 marker 放到 body，不新增 DOM 节点或对外 API。
4. 在现有浏览器夹具中增加四类用例：普通主会话没有属性；将唯一 `mainView` 摘要切为子会话且 `subagentAddress` 返回地址时同一 frame 获得属性；同一页面持续替换不改变子会话身份的会话快照时不触发外壳重渲染/属性重写且订阅仍只有一个；切回普通会话、进入插件面板后返回、卸载插件时属性按预期移除/恢复。断言只有一个 `data-dsc-subagent-page`，无新增 timer、长期 listener 或重复订阅。

#### Reason

子会话独有样式需要稳定作用域且不能误伤普通会话、可续接普通 composer 或右侧栏嵌入会话。官方会话目录和 address 判断已是插件采用的公开契约；用派生布尔值而非整份快照渲染，符合性能方案“失效与更新粒度只跟真实依赖一致”的要求。

#### Risk

- `currentMainSessionId` 在过渡瞬间多于一个 mainView 时会返回 null，属性可能短暂清除后重设；这是保守行为，不得改为随意取第一个导致错误页面加标记。
- `ctx.sessions.subagentAddress` 的服务存在性由已注入的 `sessions` 保证；仍需处理目录尚未 ready、无当前会话和插件卸载。
- 派生源仍会在每个底层会话通知上运行一次小选择器，这是必要的最新状态判断；不得再叠加 MutationObserver、轮询或多个独立订阅。`useCallback` 依赖必须稳定，避免每次渲染重建派生源。

#### Verification

```powershell
npm run build
node --test scripts/test-client.mjs scripts/test-header-tabs.mjs
```

Node/VM 或现有 Chromium 夹具均需验证普通、子会话、同身份快照更新不重渲染、切回、卸载；记录底层订阅在挂载/卸载后的数量，确认只有一份并随组件释放。

---

### Step 6

#### Target

- 修改：`src/header.css`、`src/style.css`。
- 依赖：Step 5 的 `data-dsc-subagent-page`。
- 测试：`scripts/test-theme.mjs` 的生成 CSS 断言、`scripts/test-client.mjs` 的子会话 DOM/计算样式断言。

#### Current Behavior

- 插件页头会把 `nav`、其最后一个 crumb 标成 `[data-dsc-header-navigation]` 与 `[data-dsc-header-title]`；普通标题用外层和 `> span:first-child` 改深浅颜色与 600 字重。
- 子会话当前标题是嵌套的 `<div data-subagent-action><button aria-haspopup="dialog"><span>标题</span><svg/></button></div>`，因此现有直接 span 规则命不中实际标题。
- 原生目录 `data-subagent-panel` portal 到 body，插件没有针对它的覆盖。已安装 rc.3 renderer 的 `SlotOutlet` 会把 chain 结果包在既有 `[data-slot="conversation.composer"]`（`display:contents`）中；只读提示不是 `data-composer-seat` 的直接子级，实际稳定路径为 `data-composer-seat > [data-slot="conversation.composer"] > [role="status"]`，同层还可能有隐藏的 `[data-chain-overlay-fallback]`。插件普通卡片规则依赖 `data-composer-card`，因此不命中该提示。

#### Change

1. `src/header.css` 针对插件已标记的 `[data-dsc-header-navigation]` 内所有 `data-subagent-action > button` 增加统一切换器外观：保留原生透明背景、边框、padding、`min-height:28px`、最大宽度、`aria-haspopup/expanded`、点击、箭头旋转和 14px/20px 排布，只增加插件圆角与颜色过渡；悬停使用 `var(--cx-hover)` 轻底，`focus-visible` 使用 `var(--cx-focus)` 轮廓。祖先切换器继续使用宿主给祖先文字的次要色，不提升为当前标题。对当前 `[data-dsc-header-title] [data-subagent-action] > button` 明确设置深色 `#dfdfdf`／浅色 `#303030` 与 `font-weight:600`，因为原生 trigger 有显式字体声明，必须落在按钮本身才能覆盖；文本 span 与箭头继续继承。不要把祖先 crumb button 或普通标题纳入当前标题规则，不改原生日历、菜单开关逻辑或隐藏箭头。
2. `src/style.css` 新增子页面/专属浮层区段，全部以 `body[data-dsh-codex-style]` 开头，不使用 `:has()`：
   - 对 `[data-subagent-panel]` 设置 `background:var(--cx-popover-fill)`、`color:var(--cx-text)`、`border-radius:var(--cx-radius-2xl)`、`box-shadow:var(--cx-elevation-menu)`；在 `@supports (corner-shape: superellipse(1.5))` 内与其它插件浮层一致设置 `border-radius:calc(var(--cx-radius-2xl)*1.25); corner-shape:superellipse(1.5)`。覆盖宿主变量 `--dsw-alias-label-primary/secondary/tertiary`、`--dsw-alias-interactive-bg-hover` 为对应插件令牌，使行状态随主题。只通过 `[data-subagent-panel] [role="treeitem"]`、语义 `button` 和 `:focus-visible` 设置行半径、hover/focus 外观，绝不引用形如 `_abc123_row` 的构建哈希类名。不改变原生 fixed 定位、宽高上限、层级、滚动、指针/键盘处理和菜单内容。
   - 只读提示使用精确稳定路径 `body[data-dsh-codex-style][data-dsh-codex-chrome] [data-dsc-frame][data-dsc-subagent-page] [data-composer-seat][data-conversation-region="composer"] > [data-slot="conversation.composer"] > [role="status"]`。设置 `background:var(--cx-dock-surface)`、`color:var(--cx-text-2)`、`border:0.5px solid var(--cx-border-l1)`、`border-radius:var(--cx-radius-2xl)`、`box-shadow:none`；其直接 `strong` 使用 `var(--cx-text)` 与 500 字重。保留宿主 display、居中、间距、最小高度、inset/margin、字号和文案；不要隐藏或替换原生节点。必须保留外层 slot 包装作为路径，不命中可续接子会话 fallback 的 `[data-composer-card]` 或其中的其它状态节点。
   - 复用现有 `--cx-*` 令牌实现明暗双主题，不新增颜色系统、不复制普通 composer 的发送/停止伪元素，不向只读提示加动画。属性选择器特异性已高于单个原生 CSS Module 类；若实测被宿主更高特异性覆盖，只在该稳定路径上重复自身属性补足特异性，不使用全局 `!important`、祖先类型通配或哈希类名。
3. 测试：
   - `test-theme.mjs` 从生成 CSS 断言稳定路径与新令牌规则存在，特别断言只读规则包含 `> [data-slot="conversation.composer"] > [role="status"]`，不是错误的 `data-composer-seat > [role="status"]`；无哈希选择器、新增规则无 `:has()`、明暗变量均有覆盖，普通 `[data-composer-card]` 规则未被替换。
   - `test-client.mjs` 构造/加载与 rc.3 `SlotOutlet` 同形的 DOM：`data-composer-seat > [data-slot="conversation.composer"]` 下同时含隐藏 fallback 标记与直接 `[role="status"]`，以及普通/可续接会话的 fallback `[data-composer-card]` 对照；页头同时包含普通祖先 crumb button、祖先 `data-subagent-action`、当前 `[data-dsc-header-title]` 内的 `data-subagent-action` 和 portal 到 body 的 `[data-subagent-panel]`（含 treeitem/button）。分别在 light/dark 读取计算色、背景、圆角、字重、边框；用 `page.hover/focus` 验证切换器和菜单行为。断言当前标题命中、祖先保持次要颜色且不被加 600、普通会话和 fallback 输入卡不被只读规则命中。没有 Playwright 环境时明确跳过并保留静态断言，不伪报真实浏览器通过。
4. 实机核对若发现标题、目录、只读 composer 之外仍有子会话专属且未被现有插件通用规则覆盖的控件，先停止并在 `Plan Adjustment` 记录稳定锚点、影响域和测试，再获批准后追加；不得把右侧栏 `embedded` 或模型选择器行为自动扩入本步骤。

#### Reason

补的是原生子会话专属组件的视觉覆盖，不是重新实现组件。稳定 `data-*` 与 ARIA 语义跨 native CSS Module 哈希稳定；只改视觉并保留宿主控制。普通正文、作者 tokens 和普通输入卡已由全局插件规则覆盖，新增规则只命中确实遗漏的三类原生控件。

#### Risk

- DSH 版本变化可能改掉原生 `role="status"` 结构；当前已核对安装版 `0.3.0-rc.3` 的 `SubagentReadOnlyComposer.tsx`、`ConversationContent.tsx` 与 renderer `scoped-slots.tsx`：存在 `[data-slot="conversation.composer"]` outlet。验收失败应停下更新计划，不能改为扫描所有 `.frame`、依赖直接子级假设或硬编码哈希。
- 只读规则必须保留 `data-slot` 包装层，避免漏样式；同时用精确路径避免命中可续接子会话正常输入卡、审批/问题状态或侧栏嵌入内容。若未来宿主取消该 outlet，属于计划偏差需重新调查。
- 浮层是 body portal，不能限定在 frame 后代内；只有加 body 全局主题前缀。菜单高度/定位可能随字体和圆角变化，不覆写其原生 `max-height`、`position-area` 或交互属性。
- 新增 CSS 只允许普通属性/后代选择器，不加入 `:has()` 或 body 级动态关系；测试扫描新增行确认性能方案的自钠约束未回退。
- 视觉参数不改变按钮或菜单语义；不将焦点陷阱、打开关闭状态复制进插件。

#### Verification

```powershell
npm run build
node --test scripts/test-theme.mjs scripts/test-header-tabs.mjs scripts/test-client.mjs
```

在真实 DSH 窗口补做 light/dark、普通/可续接/只读子会话、键盘打开/切换/关闭、卸载清理检查。当前阶段未取得认证后的截图，以上实机验收必须在编码后执行并如实记录。

---

### Step 7

#### Target

- 修改：构建产物 `lib/client.js`、本计划文档的 Changed Files Tracking / Verification Checklist / Execution Log。
- 回归范围：全部现有测试，尤其是 recents、theme、client、header tabs、pins、host signatures、CSS invalidation。

#### Current Behavior

- `lib/client.js` 是测试默认输入，不构建则新源码测试仍跑旧产物。
- `package.json` 只有 `build` 与整包 `test`；完整 `test` 包含安装器、host、浏览器、性能相关脚本，需要现有依赖和环境变量。
- 工作区可能有用户或前面步骤留下的未提交改动，不能使用破坏性 Git 命令清理。

#### Change

- 每完成前述源码步骤就运行 `npm run build` 更新生成文件，不手改 bundle；最后再执行一次构建与定向/全量测试，记录真实通过、失败、跳过。
- 每完成一个 Step，在本文件 `Execution Log` 添加 `### Step N Completed`、Modified、Changes、Reason、Verification，并更新 Changed Files Tracking 的实际 Action 和原因。
- 若验证失败且修复需要计划外文件、改变“最近”语义、改变宿主交互或扩大到嵌入式子会话，立即停止 Coding，在文档追加 `## Plan Adjustment`，说明原计划、新发现、原因和新增范围，等待用户确认。
- 不顺手清理历史 docs、旧 CHANGELOG、dist 归档或无关测试；不更新版本号，不提交 Git。

#### Reason

保证生成物与源码一致、范围可控，并让每条完成声明建立在本次实际命令结果上。

#### Risk

- 全量浏览器测试可能需要 Playwright/Chromium/`DSH_ASAR`；环境缺失会跳过或失败，必须区分，不得把跳过写成通过。
- 现有历史计划文档含旧 PNG/550 等过期描述，属于历史记录，不在修改范围。

#### Verification

```powershell
npm run build
npm run test
git status --short
git diff --check
git diff --stat
```

预期：构建成功并打印新 client 字节数；全量测试的通过/失败/跳过数量如实报告，与改动有关的测试不得失败或跳过；diff 仅含本计划范围及本计划文档/生成物。无独立 lint/typecheck/format 脚本，不新增它们；构建的 `new Script` 作为语法门禁。

---

## 4. Changed Files Tracking

以下为 Coding 完成后的实际修改结果，不包含仓库中其它未跟踪文档。

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-23-sidebar-recents-brand-typography-and-subagent-styling-implementation-plan.md` | Add | 建立正式执行计划，记录自检修订、实际文件追踪、验证结果与执行日志 |
| `src/client.js` | Modify | 增加七天滚动窗口、单一定时器、最近行派生；移除旧原生品牌槽覆盖 |
| `src/chrome.js` | Modify | 渲染内联 SVG 品牌；以派生布尔源和可释放属性标记当前主视图为子智能体 |
| `src/style.css` | Modify | 替换品牌规则；激活标题字重 550→500；新增子智能体目录浮层与只读 composer 主题样式 |
| `src/header.css` | Modify | 为子智能体祖先及当前标题切换器补充插件交互、焦点和明暗颜色，当前标题字重 600 |
| `assets/chrome.css` | Modify | 删除旧 PNG 字标和徽章规则 |
| `assets/harness-logo.svg` | Add | 加入需求提供的 `187×24` 品牌 SVG 资产 |
| `assets/dsh-mark.png` | Delete | 旧光栅品牌已无引用，不再嵌入客户端 |
| `scripts/build.mjs` | Modify | 构建期读取 SVG 文本并注入 `BRAND_LOGO_SVG`，移除旧 PNG/base64 |
| `lib/client.js` | Modify | 由 `npm run build` 重新生成的客户端，包含新逻辑、SVG 与样式 |
| `scripts/test-sidebar-recents.mjs` | Modify | 增加受控时钟、timer、事件与 effect 清理夹具；增加窗口边界、自动到期、隐藏和卸载回归 |
| `scripts/test-theme.mjs` | Modify | 更新字重为 500；验证新 SVG、品牌 CSS、子智能体稳定锚点且无新增 `:has()` |
| `scripts/test-client.mjs` | Modify | 更新字重和 Logo 手写 bundle；让浏览器夹具时间戳处于七天窗口；增加派生订阅及真实 Chromium 计算样式回归 |
| `THIRD_PARTY_NOTICES.md` | Modify | 将旧 PNG 来源说明更新为需求提供的新 SVG 及对应许可声明 |

---

## 5. Verification Checklist

### 主流程验证

- [ ] “最近”仅包含 `updatedAtNumber > 0 && now - updatedAtNumber <= 168h` 且符合现有归档/搜索过滤的普通主会话，按原排序显示，项目内与置顶会话只出现一次。
- [ ] 恰好七天保留，超过 1ms 移除；不触发宿主更新时到达边界后自动消失。
- [ ] 超期行仍在置顶/项目区；普通会话和“最近”的激活标题均为 500。
- [ ] 侧栏顶部显示唯一指定内联 SVG，暗色浅字、浅色深字，宽约 187px、高 24px，旧 PNG/wordmark/badge 不再显示或打包。
- [ ] 子智能体主页面切换器、目录浮层、只读 composer 在深浅主题均被覆盖，视觉与相邻插件控件一致。

### 关联流程验证

- [ ] 归档/取消归档、重命名、运行状态、未读、打开/拖拽/手动排序/自动排序行为未变；搜索窗口和项目分页不按七天截断。
- [ ] 原生 Session Panel 子智能体行、右侧栏 embedded 会话仅做回归检查，不因新标记被误改；插件卸载后全局和新属性均清理。
- [ ] 可续接子会话的普通输入卡、发送/排队/插话/停止和原有原生模型选择不因 CSS 或标记改变；只读子会话原文和 ARIA 保持。
- [ ] 通知按钮和搜索按钮位置、点击与提示在 Logo 宽度变化后仍正常；窄展开宽度不重叠或溢出。

### 边界情况验证

- [ ] 缺失、0、非数字或无法解析的更新时间不进入“最近”；未来时间戳按滚动上界处理，不报错、不产生无限循环。
- [ ] 空目录、加载中、全部超期、超过 20 条但七天内不足一页、到期后从多页缩回、折叠后重开、搜索清空、切回平铺/分组都正确。
- [ ] 多行同一到期时间只触发一个 timer；不同到期时间按最早重新计时；系统休眠/改时钟后 `visibility`/`focus` 恢复校准；timer ID 截断到 32 位上限。
- [ ] `active=false`（侧栏收起）、`recentOpen=false`、`query` 非空、`groupBy='flat'`、文档 `hidden` 或组件卸载时 timeout/listener 全部清理；重新可见或恢复启用后不保留旧时间状态。
- [ ] 子会话→普通→子会话、多 mainView 过渡、目录未 ready、非会话面板、插件卸载都不误标或残留 `data-dsc-subagent-page`；只改变标题、消息或时间但不改变主视图子会话身份的快照更新不触发外壳重渲染或属性重写；底层派生订阅只有一份且卸载归零。
- [ ] 祖先切换器保持次要色，只有当前 `[data-dsc-header-title]` 内 trigger 提升为主文字色与 600；两层都可悬停、键盘聚焦、点击，无新增 `:has()` 或对普通 crumb 的覆盖。
- [ ] 只读样式只命中 `data-composer-seat > [data-slot="conversation.composer"] > [role="status"]`；fallback 输入卡、可续接子会话和普通会话计算样式不变。
- [ ] 明暗主题切换时 Logo 两个变量、浮层和只读提示同步变化；减少动效/无 Tailwind 环境不依赖外部类。

### Test

- [ ] `node --test scripts/test-sidebar-recents.mjs`：新增窗口/自动到期/生命周期用例通过，旧行为用例保留。
- [ ] `node --test scripts/test-theme.mjs scripts/test-header-tabs.mjs scripts/test-client.mjs`：静态与浏览器用例通过，依赖缺失项明确记录。
- [ ] `npm run test`：记录完整通过/失败/跳过数；本计划相关用例 0 失败，不将环境跳过计为通过。
- [ ] 真实 DSH 窗口补做明暗主题、窄宽、键盘焦点、三类子会话和卸载验证并记录证据。

### Build

- [ ] `npm run build` 成功，重新生成 `lib/client.js`；其中存在 `BRAND_LOGO_SVG`、新 CSS 与逻辑，不再存在 `BRAND_MARK` 或旧 PNG base64。
- [ ] `git diff --check` 无空白错误；`git diff --stat` 只包含计划内文件及生成物/计划文档。

### Lint

- [ ] 仓库没有独立 lint 脚本；不新增配置。以现有代码风格、构建语法校验和 diff 检查代替，并在最终报告明确未运行独立 lint。

### Typecheck

- [ ] 仓库没有独立 typecheck 脚本；源码为无类型标注的 `.js/.mjs`，不新增 TypeScript 配置。以 `npm run build` 的 `vm.Script` 解析和 Node 测试实际加载为验证，并在最终报告明确未运行独立 typecheck。

---

## Plan Review

自检对照原需求、Mini Plan、当前源码、已安装 DSH `0.3.0-rc.3` slot renderer 与仓库性能方案后，修正了以下计划偏差：

1. **只读 composer DOM 路径错误：** 原稿使用 `[data-composer-seat] > [role="status"]`，但 rc.3 `SlotOutlet` 用 `[data-slot="conversation.composer"]`（`display:contents`）承载 chain 结果，因此改为保留该稳定包装层的精确路径，并在测试中要求同形 wrapper 与 fallback 对照。
2. **根外壳订阅粒度过粗：** 原稿在 `ShellChrome` 直接 `useSource(ctx.sessions.list)`，会让无关会话更新重渲染外壳。改为复用 `useDerivedSource` 投影单一布尔值，仅在当前主会话确为子智能体时通知组件并在 layout effect 写属性，符合性能方案的最小失效域原则。
3. **文档隐藏生命周期不完整：** 原 timer 在 `visibilityState='hidden'` 时只跳过重新计时，已有 timeout 仍保留。改为隐藏即清理 timer，恢复可见重新读取 `Date.now()` 并重新计算；测试同时覆盖侧栏不活跃、最近折叠、搜索、平铺、文档隐藏和卸载。
4. **页头覆盖层次不足：** 原稿只写当前标题，未说明原生祖先切换器同样使用 `data-subagent-action`。明确祖先只获得按钮圆角、hover/focus 与次要文字色，当前标题在其稳定作用域内覆盖显式 trigger 字重/主文字色，二者分开验证。
5. **测试与资源事实校正：** 当前仅有一处 `test-client.mjs` 手写 bundle 直接读取旧 PNG，计划按实际位置修改；日期假时钟保留 `parse` 与构造能力，避免破坏现有字符串时间解析。
6. **性能方案一致性：** 明确新增 CSS 不包含 `:has()`，不新增全局观察器/轮询或无界缓存，不修改现有原生组件行为和测量基线。

以上为计划文档自检修订，尚未开始 Coding；实现和测试均未执行。

---

## Execution Log

### Step 1 Completed

Modified: `scripts/test-sidebar-recents.mjs`

Changes: dummy React 现在执行依赖变化/卸载 cleanup；夹具注入受控 `Date.now`、timer、可见性和焦点事件及计数。增加七天包含边界、+1ms 自动到期、置顶/项目保留、隐藏暂停、恢复校准、资源归零用例。

Verification: 旧生成物下 70 项现有测试通过、两项新增窗口/生命周期测试按预期失败。

### Step 2 Completed

Modified: `src/client.js`、`lib/client.js`

Changes: 增加 `RECENT_WINDOW_MS`、`isRecentSession`、`nextRecentExpiry`、`useRecentSessions`；只从 `visible` 派生 `recentRows` 用于“最近”分页，单一 timeout 指向最早到期，隐藏、折叠、搜索、平铺和卸载不保留资源。

Verification: `npm run build` 成功；`node --test scripts/test-sidebar-recents.mjs` 72/72 通过。

### Step 3 Completed

Modified/Add/Delete: `assets/harness-logo.svg`、`scripts/build.mjs`、`src/chrome.js`、`src/client.js`、`src/style.css`、`assets/chrome.css`、`lib/client.js`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`、`THIRD_PARTY_NOTICES.md`、`assets/dsh-mark.png`（删除）

Changes: 构建改用 SVG 源文本嵌入 `BRAND_LOGO_SVG`；可见侧栏只渲染一个内联品牌，移除隐藏原生树的旧 PNG/文字槽覆盖和旧光栅；通过 SVG 变量处理深浅主题。

Verification: 新品牌静态测试通过；真实 Chromium 测得高 24px、宽 187px、深色变量 `#F9FAFB/#353638`、浅色 `#303030/#fff`，无旧 `<img>`，生成 bundle 无 `BRAND_MARK` 或 PNG data URI。

### Step 4 Completed

Modified: `src/style.css`、`scripts/test-theme.mjs`、`scripts/test-client.mjs`

Changes: 共享激活规则 `.dsc-thread.is-active` 的标题与文本字重从 550 调为 500，保留其它选中样式。

Verification: 静态 CSS/生成 bundle 断言通过；带安装版 ASAR 的真实 Chromium 用例 `Windows selected project session title uses weight 500 without stroke` 通过，计算字重 500 且无描边、无尺寸变化。

### Step 5 Completed

Modified: `src/chrome.js`、`lib/client.js`、`scripts/test-client.mjs`

Changes: 新增 `isSubagentMainSession` 纯判断；`ShellChrome` 用现有 `useDerivedSource` 将唯一主视图是否子智能体投影为布尔值，仅值改变才在 layout effect 写/清 `data-dsc-subagent-page`，cleanup 移除。

Verification: `subagent page projection notifies only when the unique main session changes identity` 通过：普通快照更新不通知、切入/切出各通知一次、上游订阅始终一份且退订归零。

### Step 6 Completed

Modified: `src/header.css`、`src/style.css`、`lib/client.js`、`scripts/test-theme.mjs`、`scripts/test-client.mjs`

Changes: 祖先切换器增加插件圆角、hover/focus；当前标题通过稳定 `data-subagent-action` 锚点设主文字色、600 字重与浅色值。body portal 的 `data-subagent-panel` 使用插件表面/圆角/阴影与语义行状态；只读提示通过带 `[data-slot="conversation.composer"]` 的精确路径应用 Codex 卡片表面。

Verification: 生成 CSS 稳定锚点/无哈希/无 `:has()`/无 `!important` 断言通过；真实 Chromium 测得深色当前标题 `rgb(223,223,223)`/600、祖先保持 400、只读提示背景 `rgb(38,38,38)`/圆角 16px/边框渲染 1px、目录背景 `rgb(45,45,45)`/支持 corner-shape 时圆角 20px、fallback 不受影响；切浅色且减少动效后当前标题为 `rgb(48,48,48)`，品牌变量正确。重新查询失败原因为测试在 120ms 颜色过渡中途取值，改用减少动效环境验证终值，生产过渡未改。

### Step 7 Completed

Modified: 本计划文档；生成物由构建统一刷新。

Changes: 将浏览器夹具中的历史数值时间戳改为相对 `Date.now()` 的最近时间，仅修正测试输入；实际修改清单与日志按结果更新。无计划外生产文件，无 Plan Adjustment。

Verification: `npm run build` 成功（client 1085914 bytes）；`scripts/test-sidebar-recents.mjs` 72/72；`scripts/test-theme.mjs` 43/43；针对性 test-client 新用例及原先受七天过滤影响的 7 个浏览器用例均通过。带 `DSH_ASAR=D:\Program Files\DeepSeekHarness\resources\app.asar` 执行完整 `npm test`：756 tests、701 pass、24 fail、31 skipped。24 项失败为安装版 `0.3.0-rc.3` 与仓库 `rc.2` 窗口签名/几何及既有 composer 等基线差异（详见最终报告）；本次相关新增/修改用例及相关浏览器回归 0 失败。`git diff --check` 通过。仓库无独立 lint/typecheck 脚本。
