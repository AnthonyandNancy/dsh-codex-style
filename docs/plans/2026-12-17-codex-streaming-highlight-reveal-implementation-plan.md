# Implementation Plan

**Feature:** Codex Style 已确认性能方案总实施计划（`codex-performance-governance`）  
**主题：** 在保留已有界面和交互的前提下，统一落地流式正文纯高亮揭示与开关、共享帧调度/增量几何/降级、聊天行 CSS 跳过与高度缓存、左侧树增量数据与 CSS 跳过、图片视口懒加载与有界租约缓存、右侧会话级缓存与单飞刷新。

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` (or `superpowers:subagent-driven-development`) to execute this plan after approval. Steps use checkbox (`- [ ]`) syntax for tracking. Do not start Coding before the user approves this file.

**日期：** 2026-12-17（Asia/Singapore）  
**状态：** Draft — Waiting for approval（尚未获得 Coding 授权）  
**依据规格：** [`docs/performance-solution-2026-12-17-first-principles.md`](../performance-solution-2026-12-17-first-principles.md) §3、§4、§7、§8；并行/前置补充：[`docs/performance-addendum-2026-12-17-css-invalidation-and-sodium.md`](../performance-addendum-2026-12-17-css-invalidation-and-sodium.md) P0–P4（不改变本计划的六项范围，详见 §2.4 与 §3 前置说明）

**Goal：** 按已确认的性能方案，把六项相互关联但所有权清晰的优化纳入同一总计划并分阶段执行：流式揭示默认纯高亮且由设置页开关控制；OFF 保留裁剪兼容并结合共享帧调度、增量几何与慢帧降级；宿主聊天行使用 CSS 跳过与精确高度缓存（不卸载宿主 DOM）；左侧树使用增量投影与 CSS 跳过；图片使用视口懒加载与有界租约缓存；右侧面板使用会话级缓存与单飞刷新。每个阶段都必须同时证明功能行为正确和性能路径真实发生。

**Architecture：** 保持既有模块边界和宿主所有权：`mountCodexBody` 只创建一个 Body MutationBus 与一个 `createBodyFrameScheduler()`；揭示模式由 `createStreamingRevealModeSource(ctx)` 从 DSH `configForms.get('ui-skin-codex-style')` 读取，`mountStreamingRevealController` 在同一帧管线内互斥切换 `mountBodyHighlightReveal`（默认 ON）与 `mountBodySmoothing`（OFF 兼容）；`mountChatRowSkip` 复用同一 bus/scheduler，只对宿主聊天行加 CSS 跳过与高度缓存而不卸载 React 节点；左侧树在 `makeWorkspaceTree` 中使用增量投影缓存并加 CSS `content-visibility`；图片在 `image-annotations-integration.js` 中进行视口门控、加载去重、租约与 LRU；右侧摘要在 `session-summary.js` 中对 `refreshProjections` 使用按绑定/会话的 TTL 缓存与单飞。无新增运行时依赖，不改变构建体系。

**Tech Stack：** JavaScript、DSH/Cordis 客户端服务、`configForms`、`@deepseek-ai/schemastery` volatile `Config`、React `h()`、CSS Custom Highlight API（`CSS.highlights` / `Highlight` / `StaticRange`）、`node:test`、Playwright/Chromium、现有 `scripts/build.mjs`；不新增运行时依赖。

## Global Constraints

- 当前文档阶段只允许创建和审查本 Implementation Plan；在 Plan Review 获得用户批准前，不修改产品源码、测试源码、`lib/`、CSS、package metadata 或 profile。
- 本总计划覆盖六项已确认方案：纯高亮揭示与设置开关；共享帧调度/增量几何/降级；聊天行 CSS 跳过 + 高度缓存；左侧树增量数据 + CSS 跳过；图片视口懒加载 + 有界租约缓存；右侧会话级缓存 + 单飞刷新。仅修改 §4 列出的文件；不在本计划内扩展宿主级 React 虚拟化、巨型 Diff 分片、块级虚拟化、模型选择器窗口化或新增设置页面。
- 不改变现有裁剪式平滑的既有视觉/时序契约；它作为 `streamingHighlightReveal === false` 或能力回退时的兼容引擎保留，只叠加增量文本索引、共享帧接入与慢帧降级；不得删除或弱化 `scripts/test-body-smoothing.mjs` 既有断言。
- 不改变其他正文效果：`mountBodyExpansion`、`mountBodyThinkingHeader`、`mountBodyToolEntrance`、`mountBodyMessageFold`、`CodexTurnProcess` 的 DOM、文案、动画、焦点、ARIA 与调用语义保持原样。
- Host `Config` 新字段必须与 `notifications`、`notificationRetentionDays` 处于同一 `ui-skin-codex-style` schema，并使用 `.volatile()`；不写 `localStorage`，不新建第二张设置页面，不读取/写入用户 profile 之外的状态。
- 设置开关以 Host 接受并回流的 `configForms` 快照为唯一事实来源；保存失败不能切换实际引擎。默认 `true`，用户显式关闭后持久化为 `false`。
- 纯高亮引擎只能在 `CSS.highlights`、`Highlight`、`StaticRange` 均可用时运行；不可用时回退 OFF（裁剪兼容）。旧宿主没有 `configForms`/schema 时同样回退 OFF，不得出现用户无法关闭的行为改变。
- 两个引擎必须严格互斥：旧引擎完整 dispose 后才能安装新引擎；不得同时存在裁剪层与高亮规则/范围，不得在切换时重放历史文本、闪出全量内容后重新裁剪、或丢失滚动位置。
- 只管理自己命名空间的高亮（`dsc-reveal-step-0..7`）与高亮专属样式；绝不删除或修改其他插件注册在 `CSS.highlights` 中的条目。
- 聊天行跳过只通过 CSS `content-visibility: auto` 与 `contain-intrinsic-size` 跳过离屏行的布局/绘制；**不得从 DOM 卸载、池化或重排宿主 React 聊天行**。流式行、用户/插话消息行、隐藏/折叠区域、嵌套行、tooltip/焦点/活动交互行必须排除；宽度/字号变化后清空高度缓存并等宽度稳定再重排。
- 左侧树优化只增加增量数据派生缓存与 CSS 跳过，不做真 DOM 窗口化；不得改变拖拽、右键菜单、焦点顺序、折叠、归档/置顶/搜索语义。
- 图片缓存必须区分所有权：只释放插件自己创建的 object URL；宿主 `loadImage` 返回的 URL 不擅自 revoke。所有 target/recall/原图字节/加载租约缓存必须有上限并在作用域结束或插件卸载时释放；视口外不得触发 `loadImage` 或 recall。
- 右侧缓存只缓存 `refreshProjections` 的成功结果与同绑定在途 Promise；使用 TTL + 单飞 + 失败清除 + 绑定身份隔离，不引入后台定时轮询、不无限保留旧 binding，不改变加载/错误/焦点语义。
- 共享帧调度器只汇聚任务不做全局 React/定时器/rAF monkey patch；任务必须可取消、错误隔离、页面隐藏停止；读阶段必须先于写阶段，且不能改变需要同步首帧的行为。
- 不向生产代码暴露调试 getter、诊断全局或测试专用后门；模式/资源计数只在测试夹具或只读 DOM 标记中验证。
- 本计划新增的 CSS 不得引入 `body:has()` 或新的 `:has()` 规则。补充方案 `docs/performance-addendum-2026-12-17-css-invalidation-and-sodium.md` 已把现有插件 `:has()` 失效放大列为主因；若其 P0/P1 尚未合入，Step 11–15 的性能验收必须同时记录 `:has()` 基线/消融状态，不能把本计划收益与样式失效成本混为一谈。
- `lib/client.js`、`lib/host.js` 是构建产物，只由 `npm run build` 生成，禁止手工编辑。
- 不新增运行时依赖，不修改 `engines.dsh`、包版本、安装器、`cordis.patch.yml`、`skin.json`；不自动 commit、merge、push、publish 或安装。
- 若执行中发现影响范围扩大、需要额外文件、或原计划与宿主真实行为不符，必须暂停并更新 `Plan Adjustment`，等待确认后再继续。

---

## 1. Goal

### 1.1 本次修改目标

1. 在 `src/host.mjs` 的 `Config` schema 中新增 `streamingHighlightReveal` boolean 字段，默认 `true`，使用 `.volatile()`，与现有通知配置共用同一 `ui-skin-codex-style` 命名空间和 revision 保护写入。
2. 在现有插件设置页设置卡（`plugins.bundle.config` 的 `view === 'page'`）新增「流式正文纯高亮揭示」Switch：
   - 值来自 `configForms.get('ui-skin-codex-style')` 快照；
   - 写入走 `form.set('streamingHighlightReveal', next)`；
   - 处理 loading/unavailable/readonly/不支持高亮 API 的禁用与提示；
   - 保存中禁用所有设置写入行；保存失败显示 `无法更改流式正文纯高亮揭示：...` 且实际值不变。
3. 在 `src/body.js` 实现纯高亮揭示引擎：
   - 新到文本立即完整占位；只对新增字符应用 8 档 `::highlight()` 颜色淡入（默认 240ms，按二次曲线收敛）；
   - 不创建裁剪容器、柔边层、`max-height` 写入、逐帧 `Range.getClientRects()` / `getBoundingClientRect()` 光标定位；
   - 段落/标题/简单列表按字符范围高亮；代码块、引用、复杂列表按整块 CSS 淡入（复用现有 `.dsc-body-smooth-fade`）；
   - 文本快照与前后缀差异识别追加；中途重写/缩短时丢弃失效范围并以当前文本重新基线；不重放历史；
   - 控制活跃 run 数（512）、单批字符上限（8000）、首次出现上限（200）、连续慢帧让步（>50ms 连续 4 次让步 3 秒）、隐藏/减少动效停帧；
   - 只读/清理自己注册的 `CSS.highlights` 名称与专属样式；dispose 时清除 `data-dsc-reveal-run`、`--dsc-reveal-color`、块级 fade class/attr 和样式表。
4. 在 `src/body.js` 实现 `createStreamingRevealModeSource(ctx)` 与 `mountStreamingRevealController(bus, source)`：
   - 通过可选 `ctx.inject(['configForms'])` 绑定同一表单；
   - 仅当表单 `status === 'ready'`、`value.streamingHighlightReveal === true` 且 Highlight API 可用时模式为 `'highlight'`；否则 `'smooth'`；
   - 表单加载中、unavailable、只读不可写、字段缺失、表单替换、旧宿主无 `configForms` 时安全回退为 `'smooth'`；
   - Controller 同步拆除旧引擎、安装新引擎，设置 `body[data-dsc-stream-reveal="highlight|smooth"]`，dispose 时恢复原属性。
5. 将 `mountCodexBody` 的静态 `mountBodySmoothing(bus)` 挂载替换为 Mode Source + Controller + 互斥引擎；保持单个 Body MutationBus，其他正文效果不变。
6. 用自动化测试证明：
   - 设置页开关与 Host 接受快照/失败/替换表单行为正确；
   - ON 时裁剪层、`max-height`、裁剪几何调用均为 0，高亮范围随新增文本更新；
   - OFF 时高亮样式、`CSS.highlights` 自注册条目、高亮 run 均为 0，裁剪引擎恢复；
   - 流式中 OFF→ON、ON→OFF、连续快速切换无引擎重叠、无历史重放、无闪烁、无滚动位置丢失；
   - 不触碰其他插件在 `CSS.highlights` 注册的条目；减少动效/能力不支持/旧宿主回退正确。
7. 更新 `README.md` 与 `CHANGELOG.md`，说明默认纯高亮揭示、动画语义变化、设置开关位置与 OFF 回退。
8. 在 `src/body.js` 建立单一 `createBodyFrameScheduler()`（read→write 两阶段、可取消、错误隔离），让 ON 高亮引擎、OFF 裁剪引擎与聊天行高度测量共享同一帧管线；为 OFF 裁剪引擎增加每单元文本节点偏移缓存与慢帧降级；流式揭示相关测试必须证明缓存跨帧复用。
9. 在 `src/body.js` + `src/body.css` 实现 `mountChatRowSkip(bus, scheduler)`：对宿主 `[data-chat-flow-kind]` 行做精确高度缓存（4096 LRU）、两帧布局后标 `data-dsc-chat-laid-out`、重挂载命中缓存先写内高、宽度稳定 140ms 后清缓存重排、流式/用户/隐藏/嵌套/活动行排除；DOM 节点数不减少，宿主 React 所有权不变。
10. 在 `src/client.js` 的 `makeWorkspaceTree` 引入 `createSidebarProjectionCache()`：成员索引按成员结构签名复用、会话行按字段签名复用对象、可见排序与项目排序按输入签名缓存、避免与当前行无关的旧快照重建全量结果；在 `src/style.css` 对 `.dsc-workspaces` 内 `.dsc-thread` / `.dsc-project` 加 `content-visibility: auto` + `contain-intrinsic-size: auto 30px`。
11. 在 `src/image-annotations-integration.js` 实现图片视口懒加载与有界租约缓存：共享 `IntersectionObserver`（无 API 时兼容视为可见）、历史图片仅接近视口才 `loadImage`/recall、同 key 加载 Promise 合并与引用计数租约、LRU 限定加载条目/targets/baseBytes、`token` 反向索引替代 `hydrateRecall` 全表扫描、卸载/会话清理释放资源；不 revoke 宿主拥有的 URL。
12. 在 `src/session-summary.js` 实现按绑定/会话的 `refreshProjections` 成功缓存与单飞：TTL 内重复打开/多消费者不重复 RPC、在途 Promise 复用、失败清除可重试、不同 binding/会话隔离；`LegacySummaryData` 与 `NativeForgeLegacyActivityData` 共用同一缓存入口，面板关闭/重开不重发。

### 1.2 不包含的内容

- 宿主级 React 聊天虚拟化、巨型 Diff 分片、超长回答块级虚拟化、模型选择器窗口化。
- 右侧 Projector 能力快扫描重写、Composer 祖先观察器重构、Jobs 清理逻辑改造（保持现有资源释放合同；若要改动需另立 Plan Adjustment）。
- 图片手绘 O(P²) 坐标复制/序列化改造、手绘导出流程重写；本次只处理图片加载、缓存、recall 与资源所有权。
- 左侧树的真 DOM 窗口化/分块渲染、通用虚拟列表抽象；本次只做增量数据与 CSS 跳过。
- `mountBodySmoothing` 算法重写；仅叠加共享帧接入、文本索引缓存与慢帧降级，不改变其揭示节奏/视觉契约。
- 新增设置页面、全局偏好系统、`localStorage`、新依赖、版本号变更、安装/发布或 git 提交。
- 其他正文效果、通知、归档、导航、图片批注业务语义、摘要内容/动作、模型选择器的行为变更。

### 1.3 成功标准

- `npm run build` 成功，`lib/client.js` 与 `lib/host.js` 与源文件一致。
- 新增的 Host schema 测试、设置页浏览器测试、高亮引擎/控制器浏览器测试全部通过；既有 `scripts/test-body-smoothing.mjs` 其余用例在 OFF 兼容路径下继续通过。
- 设置页 Switch 可见、可持久化、保存失败不改实际模式；默认开启纯高亮；关闭后恢复裁剪兼容。
- 性能差量可验证：ON 流式追加期间无裁剪层/裁剪 class/`max-height`/`Range.getClientRects` 定位调用且存在活跃高亮范围；OFF 时无高亮专属样式/自注册 `CSS.highlights`/高亮 run，且裁剪引擎正常 reveal 新增文本。
- 热切换、能力回退、旧宿主回退、减少动效、隐藏标签页、其他插件高亮保留全部通过；无新增控制台错误。
- 共享帧调度器只创建一个每帧调度入口，读阶段先于写阶段，任务取消/隐藏停止/错误隔离通过测试；OFF 裁剪揭示在多次宿主更新之间复用文本节点索引而不是每帧重建 `TreeWalker`。
- 聊天行跳过：离屏已布局行获得 `data-dsc-chat-laid-out` 与内高；重挂载命中 4096 LRU 高度缓存；流式/用户/隐藏/嵌套/活动行保持未标记；宽度变化经 140ms 稳定后清缓存重排；流式结束/隐藏恢复能重新测量；DOM 行数不变。
- 左侧树：行对象在字段未变时复用；workspace 标题/path 变化刷新 owner 对象，项目顺序缓存映射到当前行对象且不返回过期标题；成员结构/字段值未变时复用索引，排序与项目顺序按输入签名复用；真实浏览器中 `.dsc-thread` 与 `.dsc-project` 计算样式为 `content-visibility: auto` 且行高仍为 30px。
- 图片：视口外历史图片挂载不调用 `loadImage`/不安排 recall；进入视口后同 key 只加载一次，多消费者共享租约；卸载/停用/超上限按 LRU 清理；`hydrateRecall` 不再遍历全部 `targets`；宿主 URL 不被 revoke。
- 右侧：同一 `(binding, sessionId)` TTL 内多次挂载/并发消费者只调用一次 `refreshProjections`；失败后可重试；不同 binding/会话不串缓存；durable 事件失效后在途结果不复活；无新增定时器或后台轮询。
- CSS 失效对齐：本计划新增的高亮/行跳过/侧栏样式不新增 `body:has()` 或任何 `:has()`；Step 17 记录实施前后 `:has(` 计数与补充方案 P0/P1 是否合入，避免把样式失效成本误算/掩盖本计划收益。
- 没有修改本计划 §4 之外的产品文件；最终完整测试结果如实记录（包括既有环境相关失败/跳过，若有）。

---

## 2. Current Understanding

### 2.1 当前实现

#### Host 配置与设置页

- `src/host.mjs` 的 `notificationConfig()` 构造并导出 `Config`：
  - 通过 `@deepseek-ai/schemastery` 创建 `notifications`（boolean，默认 `true`）和 `notificationRetentionDays`（union，默认 3 天）；
  - 只有两个字段都支持 `.volatile()` 时才返回 `schema.object({...})`；否则 `Config` 为 `undefined`，旧宿主继续运行但无配置表单。
  - `apply(ctx, config)` 将 `config` 传给 `applyNotificationsHost(..., { config, settingsSupported: Boolean(Config) })`。
- `src/notifications-host.mjs` 在 `settingsSupported` 时通过 `ctx.inject(['settings'])` 调用 `scope.settings.configure({ auto: false }, ctx.fiber)`，保留自定义 `plugins.bundle.config` 设置卡并监听 `loader/volatile-update`。
- 客户端 `src/notifications.js`：
  - `createSystemNotificationsFormSource(ctx)` 通过可选 `ctx.inject(['configForms'])` 取得 `configForms.get('ui-skin-codex-style')`，把 `{ form, generation }` 放进 snapshot store。
  - `SystemNotificationsRow` 订阅绑定表单快照：
    - `const snapshot = useSource(binding?.form ?? NO_NOTIFICATION_FORM)`
    - `ready = snapshot.status === 'ready' && snapshot.writable`
    - 写入：`await binding.form.set(field, next)`；返回 false/抛错显示 `ErrorLine`；`pending` 期间禁用同卡其他写入控件。
    - 目前只渲染「系统通知」Switch 与「通知保留期限」选择器。
- 设置卡由 `src/client.js` 的 `registerArchiveSettings(ctx, archiveFallback, notificationForms)` 注册到 `plugins.bundle.config` 的 keyed slot（key = `@anthony/dsh-codex-style`）；`ArchiveSettingsSection` 在 `view === 'page'` 时渲染归档显示行 + `SystemNotificationsSetting`。
- `configForms` 的写入语义已由安装版宿主源码核实：`ConfigFormController.set(field, value)` 经 `remote.settings.mutate` 带 revision 保护提交，成功后 `mirror.acceptView(response.value)` 更新该表单的订阅者；`.volatile()` 字段变化触发 `loader/volatile-update`，不需要插件重载。

#### 正文揭示与挂载

- `src/body.js` 当前只存在裁剪式揭示引擎 `mountBodySmoothing(bus)`：
  - 在 `document.body` 的 MutationBus 上订阅 `childList/characterData/attributes`；
  - 维护 root state / units / cursor；用 `Range` + `TreeWalker` 定位当前字符，写容器 `max-height`、`.dsc-body-smooth-clip` 与 `.dsc-body-edge-*` 遮罩；
  - 按 `DSC_BODY_SMOOTH`（最低 62.5 cps、drainMs 700、finishCps 900、144Hz 预算、holdMs 400）推进；
  - 代码块/引用/复杂列表用 `.dsc-body-smooth-fade` CSS 淡入；
  - 无 stream 时停止 rAF；隐藏/减少动效时 release；dispose 清理裁剪层/内联样式。
- `src/body.js` 的 `mountCodexBody(ctx)` 当前顺序：
  1. `const bus = createMutationBus(document.body)` 并注册 cleanup；
  2. 注入 `BODY_CSS_TEXT` 的 `<style data-dsc-codex-body>` 与 `body[data-dsc-codex-body]`；
  3. `ctx.effect(() => mountBodySmoothing(bus), 'codex-style: streaming text smoothing')`；
  4. `mountBodyExpansion()`、`mountBodyThinkingHeader(ctx, bus)`、`mountBodyToolEntrance(ctx, bus)`、`mountBodyMessageFold(bus)`；
  5. 注册 `conversation.chat.node` 的 `turn-process` 条目。
- `scripts/build.mjs` 将所有 `src/*.js` 顺序拼进一个 `window.__ModuleLoader__.load` factory；顶层函数声明在同一作用域共享，CSS 作为字符串常量注入。因此 `notifications.js` 可调用 `body.js` 中声明的函数（运行时组件渲染在 bundle 求值后发生）。
- `lib/client.js` 与 `lib/host.js` 是已跟踪构建产物，由 `npm run build` 重写。
- `src/body.css` 已包含 `.dsc-body-smooth-clip`、`.dsc-body-smooth-fade`（200ms opacity）、`.dsc-body-edge-*` 与 `prefers-reduced-motion` 规则；纯高亮正文规则将作为专属 `<style data-dsc-reveal-highlight>` 由引擎按需挂载/移除；本总计划另在 `body.css` 增加聊天行 CSS 跳过规则（见 Step 10）。
- `scripts/test-body-smoothing.mjs` 通过读取 `src/body.js` + `src/body.css` 在 Playwright 页面中直接执行；全局函数可在页面中调用（如 `mountBodySmoothing()`）。
- `scripts/test-client.mjs` 的 `archiveSettingsBrowser(t)` 用构建后 `lib/client.js` 在真实 DSH host runtime fixture 中渲染设置卡，并暴露 `setNotificationSnapshot`、`finishNotificationWrite`、`notificationWrites` 等测试控制面。
- `scripts/test-host-signatures.mjs` 已有 host 服务/签名回归框架。

#### 共享帧调度、增量几何与聊天行跳过

- `src/body.js` 当前没有跨模块共享的帧调度器：`mountBodySmoothing` 自己维护 144Hz rAF 循环，`mountBodyMessageFold` 等也各自 `requestAnimationFrame`。
- `mountBodySmoothing` 每帧通过 `dscBodyCharRect(element, index)` 创建 `TreeWalker` 从单元起始定位字符，再创建 `Range.getClientRects()`；没有按宿主 mutation 批次缓存文本节点索引，也没有连续慢帧降级标记。
- `createMutationBus(document.body)` 已有固定属性过滤 `BODY_MUTATION_ATTRIBUTES`（含 `data-streaming`、`data-conversation-session`、`hidden`、`data-chat-flow-kind`、`data-message-bubble` 等）；为了捕捉折叠行状态变化，聊天行跳过需要增加 `data-turn-process-hidden` 到该过滤列表。
- 宿主聊天区由 `@deepseek-ai/dsh-client-ui-chat` 渲染，已加载的每一行都保留在 React DOM 中；本插件**不能**卸载/池化这些行。宿主行上有公开的 `[data-chat-flow-kind]`、`[data-chat-node-key]`、`[data-chat-group-part]`、`[data-chat-turn]`、`[data-streaming]`、`[hidden]` 等 data 属性，可用于选择与排除。
- 当前插件没有聊天行高度缓存，也没有任何 `content-visibility` 规则；需要在 `src/body.css` 增加规则，并在 `src/body.js` 新增基于 MutationBus + 共享帧调度器的 `mountChatRowSkip`。

#### 左侧会话树

- `src/client.js` 的 `makeWorkspaceTree` 每次相关快照变化都重建 `memberships`、`ordered`（全量 map + 全量 sort）、`visible`、`visibleIds`、`projectMembers`、`activeProjectOrders`、`groups`；`workspace.items` 仅标题变化也会让成员索引与后续投影全部重算。
- 行对象通过 `{ ...s, sessionId, title, workspaceId }` 每次新建；`SessionRowStatus` 已做单行状态订阅，但父级派生结果与行对象身份没有复用。
- 行高固定 30px（`style.css` 的 `.dsc-thread, .dsc-project`），当前没有 `content-visibility`；折叠项目会在 180ms 后卸载子行，因此常规 DOM 有界，但平铺/搜索/置顶/展开项目仍可无界。
- 相关测试：`scripts/test-sidebar-recents.mjs`（VM 驱动真实 WorkspaceTree）、`scripts/test-client.mjs`（真实浏览器 sidebar fixture）。

#### 图片批注集成

- `src/image-annotations-integration.js` 的 runtime 持有 `targets`、`recallStates`、`recallPromises`，均无 session/LRU 上限；`ensureHistoryTarget` / `ensureDraftTarget` 直接写入 `runtime.targets`。
- `imageAnnotationIntegrationHistoryCell` 在挂载 `useEffect` 中立即调用 `loadImage(attachment)`，并用独立 `useEffect` 对每个带 token 的历史图片立即 `scheduleRecall`；宿主聊天行不卸载，所以长会话所有历史图片会在挂载时一起加载。
- `imageAnnotationIntegrationBaseSource` 读取原图后将整个 `blob` 永久写入 `target.baseBytes`；`imageAnnotationIntegrationHydrateRecall` 每次遍历全部 `runtime.targets.values()`，形成 O(N²) 扫描风险。
- 相关测试：`scripts/test-image-annotations-integration.mjs`（vm 迷你 React 运行时；默认无 `IntersectionObserver`，需要保留无 API 时的立即可见语义）。

#### 右侧会话摘要

- `src/session-summary.js` 的 `LegacySummaryData` 与 `NativeForgeLegacyActivityData` 都在挂载时用一次性 ref 调用 `ctx.sessions.refreshProjections(sessionId)`，摘要关闭再开/切会话再切回会重复发 RPC；两个消费者之间也无在途请求合并。
- 摘要内容已有 `AbortController` 作用域、keyed facts projector、native scope 释放与按需 job observe；本次只新增 `refreshProjections` 的按绑定/会话成功缓存与单飞，不重写 projector/Composer 观察器/Jobs。
- 相关测试：`scripts/test-client.mjs` 已有 `createSummaryFactsProjector`、`collectSummaryChatFacts` 的 Node 单测，以及真实浏览器的摘要/设置夹具；可用 `loadClientExports` 暴露新的刷新器做确定性计数测试。

### 2.2 数据流 / 调用链

当前：

```text
DSH profile / Config
  └─ src/host.mjs Config (notifications, notificationRetentionDays)
       └─ configForms.get('ui-skin-codex-style')
            └─ src/notifications.js createSystemNotificationsFormSource
                 └─ SystemNotificationsRow → form.set / form snapshot
                      └─ 仅影响通知收件箱、Toast、保留期限

mountCodexPresentation(ctx)
  └─ ctx.inject(['slots'], mountCodexBody)
       └─ createMutationBus(document.body)  (唯一 body observer)
            ├─ mountBodySmoothing(bus)  (唯一揭示引擎)
            ├─ mountBodyExpansion()
            ├─ mountBodyThinkingHeader(ctx, bus)
            ├─ mountBodyToolEntrance(ctx, bus)
            └─ mountBodyMessageFold(bus)
```

目标：

```text
DSH profile / Config
  └─ src/host.mjs Config (+ streamingHighlightReveal: boolean default true volatile)
       └─ configForms.get('ui-skin-codex-style') (同一 ConfigFormController 实例)
            ├─ SystemNotificationsRow (Switch 值/写入/错误)
            └─ createStreamingRevealModeSource(ctx)
                 └─ mode: 'highlight' | 'smooth'（默认安全初始值 'smooth'）
                      └─ mountStreamingRevealController(bus, source)
                           ├─ 'highlight' → mountBodyHighlightReveal(bus)
                           └─ 'smooth'    → mountBodySmoothing(bus)

mountCodexBody(ctx)
  ├─ createMutationBus(document.body)（唯一 body observer）
  ├─ createBodyFrameScheduler()（唯一帧队列：read → write）
  ├─ mountStreamingRevealController(bus, modeSource, scheduler)
  │    ├─ highlight → mountBodyHighlightReveal(bus, scheduler)
  │    └─ smooth    → mountBodySmoothing(bus, scheduler)
  └─ mountChatRowSkip(bus, scheduler) → host [data-chat-flow-kind] 行 CSS 跳过 + 高度缓存

makeWorkspaceTree → createSidebarProjectionCache() → 增量 memberships/rows/orders + style.css content-visibility
imageAnnotationIntegrationRuntime → viewport gate + image lease LRU + token recall index
session-summary refreshProjections → per-binding TTL cache + single-flight Promise
```

### 2.3 已确认的影响范围

- **流式揭示与设置：** 只影响正文揭示路径与设置卡新增一行；其他正文效果不变。
- ON 模式：
  - `document.body` 增加 `data-dsc-stream-reveal="highlight"`；
  - `document.head` 出现 `<style data-dsc-reveal-highlight>`，包含 8 条 `::highlight(dsc-reveal-step-N)` 规则；
  - 流式根内的承载文字元素临时带有 `data-dsc-reveal-run` 与 `--dsc-reveal-color`；
  - 不创建 `.dsc-body-smooth-clip`、`.dsc-body-edge-viewport`、不写容器 `max-height`；
  - 新增代码块/引用/复杂列表临时获得 `.dsc-body-smooth-fade` + `data-dsc-reveal-block-fade`，约 220ms 后自动清理。
- OFF 模式：
  - 恢复现有 `mountBodySmoothing(bus)` 完整行为；
  - 高亮专属样式、`CSS.highlights` 中的 `dsc-reveal-step-*` 条目、`data-dsc-reveal-run`、`--dsc-reveal-color`、高亮 rAF/观察器/监听全部不存在。
- **聊天行跳过：** `src/body.css` 增加 `[data-chat-flow-kind][data-dsc-chat-laid-out]` 的 `content-visibility` 规则；`src/body.js` 增加 `mountChatRowSkip` 及 `data-dsc-chat-laid-out`/`data-dsc-chat-row-height`/内联 `contain-intrinsic-size` 状态；不改变宿主 React 树、不卸载任何行；流式/用户/隐藏/嵌套/活动行保持原布局。
- **左侧树：** `src/client.js` 的派生结果改为缓存复用（不改变渲染 DOM 顺序与交互）；`src/style.css` 为 `.dsc-workspaces` 内 `.dsc-thread`/`.dsc-project` 增加 `content-visibility:auto` 与 `contain-intrinsic-size:auto 30px`；拖拽、菜单、焦点、折叠、归档/置顶/搜索语义不变。
- **图片：** 历史图片变为接近视口才 `loadImage`/recall；新增有界 image lease/LRU、target LRU 与 token 反向索引；不改变批注业务、Remote 协议、宿主 URL 所有权与失败重试语义。
- **右侧摘要：** `refreshProjections` 按 binding/session 做 TTL 缓存 + 单飞；面板重开/并发消费者不再重复 RPC；现有 Projector/Composer/native scope/Jobs 行为不变。
- 影响文件：`src/host.mjs`、`src/notifications.js`、`src/body.js`、`src/body.css`、`src/client.js`、`src/style.css`、`src/image-annotations-integration.js`、`src/session-summary.js`、对应测试文件、`README.md`、`CHANGELOG.md`、生成产物 `lib/client.js` / `lib/host.js`。
- 不修改 `src/chrome.js`、`package.json`、`src/session-summary.css`、图片/摘要 Remote 协议、版本号（除非执行中发现问题并走 Plan Adjustment）。

### 2.4 与补充方案的对齐（自检补充）

- 仓库同时存在 [`docs/performance-addendum-2026-12-17-css-invalidation-and-sodium.md`](../performance-addendum-2026-12-17-css-invalidation-and-sodium.md)。该补充方案基于 rc.3 诊断指出：插件自有 `:has()`（尤其 4 条 `body:has()` 与 `body.css` 15 条）造成失效图放大，是当前流式/交互卡顿的更大成本；它声明自身**不替代**既有工作集治理/揭示方案，其 P0–P3 可作为**前置或并行工作**，不改接口、不与本计划冲突。
- **执行/验收前置：** 本计划的六项范围不扩张为 CSS 重写器，但 Step 11（共享帧）、Step 12（聊天行跳过）、Step 13（侧栏增量/CSS 跳过）的收益验收必须在相同 `:has()` 基线下进行：
  1. 若补充方案 P0/P1 尚未合入，Step 17 必须同时记录“当前 CSS 基线”与“仅本计划改动”的测量，不得把样式失效成本误归因于或掩盖本计划效果；
  2. 若 P0/P1 已并行/先行合入，Step 17 记录其版本/提交作为测量前提；
  3. 本计划新增的 CSS（Step 6 高亮规则、Step 12 行跳过、Step 13 侧栏跳过）不得新增 `body:has()` 或任何新 `:has()`；补充方案 P1 的 CSS 守卫若已存在，必须通过。
- **范围冲突的处理：**
  - `content-visibility` 宿主聊天行：原始已确认方案 §4.2 与用户六项第 2 项明确要求；补充方案 §8 是在更严格的“零界面变化”独立约束下“不采用”，并声明不替代既有方案。本计划保留 Step 12，但将其标为可独立关闭/HOLD 的机制：若验收发现焦点、选区、页内查找、滚动锚定或 tooltip 任一回归且无法通过排除规则消除，按 Plan Adjustment 暂停该步，不强行上线，也不以补充方案为由静默删除第 2 项。
  - 慢帧降级/双揭示模式/新增设置：原始已确认方案 §3、§4.3 与用户第 3、4 项已授权；补充方案 §8“不给平滑加额外降级、不新增设置”只约束其自身零变化子方案。Step 11 的 OFF 降级只在连续慢帧窗口触发并需通过原有平滑节奏/减少动效/跟随测试；纯高亮开关仍按 Steps 1–8 落地。
- **不纳入本六项计划、由补充/后续方案承接：** Projector 能力校验缓存（补充方案 P4 要求先有稳定 provenance/source 合同，否则 HOLD；因此本计划保留既有全量校验与同引用降级测试，不冒险做 O(1) 缓存）、Composer 观察器收窄、Jobs 清理拆分、tooltip 稳定层、消息折叠/标题读写批处理、手绘线性化。它们不被本计划的“成功标准”冒充完成。

---

## 3. Implementation Steps

### 六项已确认方案 → 步骤映射

> 并行前置（不计入六项步骤）：补充方案的 P0/P1（`:has()` 失效治理）与 P3（折叠/标题读写批处理）建议先于或并行于下表性能验收；它们不改变下面六项的接口与范围，但性能结果必须按 §2.4 记录基线。

| # | 已确认方案 | 实施步骤 |
| - | ---------- | -------- |
| 1 | 左侧树 CSS 跳过 + 增量数据 | Step 13（增量投影缓存 + `content-visibility` 行跳过） |
| 2 | 宿主聊天行 CSS 跳过 + 高度缓存 | Step 12（共享 MutationBus/scheduler + 4096 LRU + 宽度/字号稳定重排） |
| 3 | 流式共享帧调度 + 增量几何 + 降级 | Step 11（`createBodyFrameScheduler`、文本节点索引缓存、慢帧降级），并与 Step 3/7/8 的双引擎衔接 |
| 4 | 直接改纯高亮式流式揭示（含设置页开关） | Steps 1–10（Host volatile schema、设置卡 Switch、能力检测、纯高亮引擎、互斥热切换、Phase A 检查点） |
| 5 | 图片视口懒加载 + 有界租约缓存 | Step 14（视口门控、共享加载租约/LRU、targets/baseBytes 有界、token recall 索引） |
| 6 | 右侧会话级缓存 + 单飞刷新 | Step 15（按 binding/session 的 `refreshProjections` TTL 缓存 + 单飞 + 失败重试） |
| — | 文档与最终验证 | Step 16（README/CHANGELOG）、Step 17（`npm run build` + 全量验证） |

执行依赖：Steps 1–8 先建立配置与双揭示引擎；Step 9/10 为 Phase A 检查点；Step 11 建立共享帧基础设施后，Step 12（聊天行）与前文引擎共用 scheduler；Step 13 独立于 body 模块；Step 14 依赖共享视口/租约模式但不依赖 Sidebar/摘要改动；Step 15 独立于其他模块。若按 Stage 分批提交，可保持 `1–11 → 12 → 13 → 14 → 15 → 16/17` 的合并顺序，避免 `mountCodexBody` 调度器接线与行跳过注册分离。

### Step 1

#### Target

- 文件：`scripts/test-host-signatures.mjs`、`scripts/test-client.mjs`
- 模块：Host Config schema 合同测试；`archiveSettingsBrowser` 设置卡浏览器测试

#### Current Behavior

- 没有测试断言 `src/host.mjs` 暴露 `streamingHighlightReveal`。
- `scripts/test-client.mjs` 只测试了「系统通知」与「通知保留期限」两行；`archiveSettingsBrowser` 的 mock 表单使用通用 `setNotificationSnapshot` / `notificationWrites`，可以容纳新字段，但尚未有第三行 Switch 的断言。

#### Change

先写失败测试（TDD 红灯）：

- [ ] **Step 1.1** 在 `scripts/test-host-signatures.mjs` 追加 Host schema 合同测试（放在现有 host 签名测试之后）：

```js
test('host Config projects streamingHighlightReveal as volatile boolean default true', async () => {
  const source = await readFile(new URL('../src/host.mjs', import.meta.url), 'utf8');
  assert.match(source, /streamingHighlightReveal\s*=\s*schema\?\.boolean\?\.\(\)\.default\(true\)/);
  assert.match(source, /streamingHighlightReveal\s*:\s*streamingHighlightReveal\.volatile\(\)/);
});
```

- [ ] **Step 1.2** 在 `scripts/test-client.mjs` 的 `notification retention selector writes allowed day values and reports failures` 测试之后新增设置页浏览器测试：

```js
test('streaming highlight reveal setting writes accepted Host values and reports failures', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const control = page.getByRole('switch', { name: '流式正文纯高亮揭示', exact: true });
  const state = (checked, disabled) => page.waitForFunction(({ checked, disabled }) => {
    const node = document.querySelector('[role="switch"][aria-label="流式正文纯高亮揭示"]');
    return node?.getAttribute('aria-checked') === String(checked) && node.disabled === disabled;
  }, { checked, disabled });
  const configure = (value, writable = true, revision = 1) => page.evaluate(
    ({ value, writable, revision }) => setNotificationSnapshot({
      status: 'ready',
      value: { notifications: true, notificationRetentionDays: 3, streamingHighlightReveal: value },
      writable,
      revision
    }),
    { value, writable, revision }
  );

  await control.waitFor();
  await state(false, true);
  await configure(true, false);
  await state(true, true);
  await configure(true, true);
  await state(true, false);
  assert.equal(await control.evaluate(node => getComputedStyle(node).width), '28px');
  await page.getByText('开启后新到文字立即占位并以淡入显示，减少逐帧布局测量；关闭后恢复原来的裁剪式逐字平滑。切换立即生效，不会重放当前内容。').waitFor();

  await control.click();
  await state(true, true);
  assert.deepEqual(await page.evaluate(() => notificationWrites), [['streamingHighlightReveal', false]]);
  await page.evaluate(() => finishNotificationWrite(false));
  await state(true, false);
  await page.getByRole('alert').filter({ hasText: '无法更改流式正文纯高亮揭示' }).waitFor();

  await control.click();
  await page.evaluate(() => finishNotificationWrite('throw'));
  await state(true, false);
  await page.getByRole('alert').filter({ hasText: 'fixture write refused' }).waitFor();

  await control.click();
  await state(true, true);
  await configure(false, true, 2);
  await page.evaluate(() => finishNotificationWrite(true));
  await state(false, false);
  assert.equal(await page.getByRole('alert').count(), 0);

  await page.evaluate(() => unmountArchiveFixture());
  assert.deepEqual(errors, []);
});

test('pure highlight reveal baselines a newly entered session and releases run colors after fade', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    stop();
    const listeners = new Set();
    let mode = 'highlight';
    window.revealSource = {
      getSnapshot: () => mode,
      subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
    };
    window.setRevealMode = next => { mode = next; for (const listener of [...listeners]) listener(); };
    window.revealController = mountStreamingRevealController(undefined, window.revealSource);
  });
  await page.evaluate(() => add('<p>第一会话</p>'));
  await page.waitForTimeout(320);
  await page.evaluate(() => {
    document.querySelector('[data-conversation-session]').setAttribute('data-conversation-session', 'second-session');
    current.wrapper.querySelector('p').firstChild.data += ' 换会话后的历史文本';
  });
  await page.waitForTimeout(80);
  const switched = await page.evaluate(() => ({
    activeRanges: [...CSS.highlights.entries()]
      .filter(([name, highlight]) => name.startsWith('dsc-reveal-step-') && highlight.size > 0).length,
    runs: document.querySelectorAll('[data-dsc-reveal-run]').length,
    text: current.wrapper.textContent
  }));
  assert.equal(switched.activeRanges, 0, 'entering another session must not replay historical text');
  assert.equal(switched.runs, 0);
  assert.ok(switched.text.includes('换会话后的历史文本'));

  await page.evaluate(() => { current.wrapper.querySelector('p').firstChild.data += ' 新会话追加'; });
  await page.waitForFunction(() => [...CSS.highlights.keys()]
    .some(name => name.startsWith('dsc-reveal-step-') && CSS.highlights.get(name)?.size > 0));
  await page.waitForFunction(() => document.querySelectorAll('[data-dsc-reveal-run]').length === 0);
  assert.deepEqual(errors, []);
});
```

#### Reason

- 用测试锁定两条不可退让的合同：Host 必须真正声明并投影 volatile 配置字段；设置页必须读取 accepted snapshot、经 `form.set` 写入、写入失败不改变实际值。
- 先写测试确保后续实现不是“只改 UI 文案”的假开关。

#### Risk

- 测试依赖新增行位于现有「通知保留期限」之后；不得把新行插到系统通知或保留期限之前，否则现有 `settingsRows.nth(1/2)` 样式断言会变。
- 测试文案必须与 Step 4 使用完全一致的标签和说明。
- 浏览器高亮能力缺失时开关会被禁用；本计划运行环境为 Chromium（支持 `CSS.highlights`），若 CI 环境不支持则测试需显式记录平台能力，而不是放宽生产判定。

#### Verification

```powershell
node --test scripts/test-host-signatures.mjs
```

预期：新增 Host schema 用例 FAIL（当前源码无 `streamingHighlightReveal`）。

```powershell
npm run build
$env:DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright'
$env:DSC_BROWSER_CHANNEL='chrome'
$env:DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
node --test --test-name-pattern="streaming highlight reveal setting" scripts/test-client.mjs
```

预期：新增设置页用例 FAIL（当前设置卡没有该 Switch）。

---

### Step 2

#### Target

- 文件：`src/host.mjs`
- 函数：`notificationConfig()`
- 导出：`Config`

#### Current Behavior

- `notificationConfig()` 只构造 `notifications` 与 `notificationRetentionDays`；任一字段缺少 `.volatile()` 能力时返回 `undefined`。
- `Config` 不包含 `streamingHighlightReveal`。

#### Change

- [ ] **Step 2.1** 在 `notificationConfig()` 的 `declare(schema)` 中新增第三字段并投影到同一个 `schema.object`：

```js
  const declare = schema => {
    const notifications = schema?.boolean?.().default(true);
    const retention = schema?.union?.(
      NOTIFICATION_RETENTION_DAYS.map(value => schema.const(value)),
    )?.default(DEFAULT_NOTIFICATION_RETENTION_DAYS);
    const streamingHighlightReveal = schema?.boolean?.().default(true);
    if (typeof notifications?.volatile === 'function'
      && typeof retention?.volatile === 'function'
      && typeof streamingHighlightReveal?.volatile === 'function') {
      return schema.object({
        notifications: notifications.volatile(),
        notificationRetentionDays: retention.volatile(),
        streamingHighlightReveal: streamingHighlightReveal.volatile(),
      });
    }
  };
```

- [ ] **Step 2.2** 不修改 `apply()`、不修改 `notifications-host.mjs`；新字段由既有 `settings.configure({ auto: false }, ctx.fiber)` 自动纳入同一配置表单。

#### Reason

- Host 入口导出的 `Config` 是 DSH `configForms` 投影和持久化的来源；没有该字段，`form.set('streamingHighlightReveal', ...)` 无法被 Host schema 接受，设置页也无法读取 accepted 值。
- `.volatile()` 与现有通知字段一致，保证配置变化免插件重载；同一 schema 保证只有一个 `ui-skin-codex-style` 表单。

#### Risk

- 在缺少 `schema.boolean().default(...).volatile()` 链式能力的旧宿主的 schemastery 上，会让整个 `Config` 返回 `undefined`，从而旧宿主整体回到无设置表单/兼容路径；这与现有两个字段的 fail-closed 行为一致，不得为兼容旧宿主而移除 `.volatile()` 或新建旁路存储。
- `notifications-host.mjs` 当前只在 `config.notifications` 可用时进行 `settings.configure`；新增字段共享同一 `Config`，实现后需用测试确认真实 `configForms` 快照中确有该字段（Step 4/5）。

#### Verification

```powershell
node --test --test-name-pattern="streamingHighlightReveal" scripts/test-host-signatures.mjs
```

预期：PASS。

```powershell
node --check src/host.mjs
```

预期：退出码 0。

---

### Step 3

#### Target

- 文件：`src/body.js`（顶部常量/能力检测/模式源）、`scripts/test-body-smoothing.mjs`（模式源浏览器单测）
- 新增函数：`dscBodyHighlightSupported()`、`createStreamingRevealModeSource(ctx)`

#### Current Behavior

- `src/body.js` 只有 `DSC_BODY_SMOOTH` 与 `mountBodySmoothing`；没有模式标记、Highlight API 能力检测，也没有从 `configForms` 读取设置的运行时源。

#### Change

- [ ] **Step 3.1** 先在 `scripts/test-body-smoothing.mjs` 追加模式源测试（使用现有浏览器 fixture）：

```js
test('reveal mode source follows form readiness, value, and disposal', { skip }, async t => {
  const { page, errors } = await fixture(t);
  const result = await page.evaluate(() => {
    let snapshot = { status: 'loading', value: undefined, writable: false };
    const listeners = new Set();
    let formListeners = 0;
    const form = {
      getSnapshot: () => snapshot,
      subscribe(listener) {
        formListeners += 1;
        listeners.add(listener);
        return () => { formListeners -= 1; listeners.delete(listener); };
      }
    };
    let effectCleanup = null;
    let fiberDisposed = false;
    const ctx = {
      inject(names, bind) {
        if (names.length !== 1 || names[0] !== 'configForms') return;
        bind({
          configForms: { get: () => form },
          effect(fn) { effectCleanup = fn(); return effectCleanup; }
        });
        return () => {
          fiberDisposed = true;
          const cleanup = effectCleanup;
          effectCleanup = null;
          if (typeof cleanup === 'function') cleanup();
        };
      }
    };
    const source = createStreamingRevealModeSource(ctx);
    const seen = [source.getSnapshot()];
    const off = source.subscribe(() => seen.push(source.getSnapshot()));
    const set = next => { snapshot = next; for (const listener of [...listeners]) listener(); };
    set({ status: 'ready', value: { streamingHighlightReveal: true }, writable: true });
    set({ status: 'ready', value: { streamingHighlightReveal: false }, writable: true });
    set({ status: 'ready', value: {}, writable: true });
    set({ status: 'unavailable', value: undefined, writable: false });
    set({ status: 'ready', value: { streamingHighlightReveal: true }, writable: true });
    off();
    source.dispose();
    return { seen, formListeners, fiberDisposed };
  });
  assert.deepEqual(result.seen, ['smooth', 'highlight', 'smooth', 'highlight']);
  assert.equal(result.formListeners, 0, 'dispose must remove the configForms subscription');
  assert.equal(result.fiberDisposed, true, 'dispose must release the injected configForms scope');
  assert.deepEqual(errors, []);
});
```

- [ ] **Step 3.2** 在 `src/body.js` 的 `DSC_BODY_SMOOTH` 之后（或 `dscBodyEdgeColor` 之后）加入以下常量与函数。它们必须位于 `mountCodexBody` 可见的同一 bundle 作用域：

```js
const DSC_BODY_REVEAL_MODE_ATTR = 'data-dsc-stream-reveal';
const DSC_BODY_REVEAL_RUN_ATTR = 'data-dsc-reveal-run';
const DSC_BODY_REVEAL_BLOCK_ATTR = 'data-dsc-reveal-block-fade';
const DSC_BODY_REVEAL_COLOR_VAR = '--dsc-reveal-color';
const DSC_BODY_REVEAL_HIGHLIGHT_PREFIX = 'dsc-reveal-step-';
const DSC_BODY_HIGHLIGHT = Object.freeze({
  steps: 8,
  fadeMs: 240,
  firstSightLimit: 200,
  burstLimit: 8000,
  maxActiveRuns: 512,
  slowFrameMs: 50,
  slowFrameRun: 4,
  yieldMs: 3000,
  blockFadeMs: 220
});

function dscBodyHighlightSupported() {
  return typeof CSS !== 'undefined' && CSS !== null && CSS.highlights != null
    && typeof Highlight === 'function' && typeof StaticRange === 'function';
}

function createStreamingRevealModeSource(ctx) {
  let mode = 'smooth';
  let form = null;
  let offForm = null;
  let injectFiber = null;
  let disposed = false;
  const listeners = new Set();
  const publish = next => {
    if (disposed || mode === next) return;
    mode = next;
    for (const listener of [...listeners]) {
      try { listener(); } catch (error) { console.error('codex-style: reveal mode listener failed', error); }
    }
  };
  const sync = () => {
    if (disposed) return;
    const snapshot = form?.getSnapshot?.();
    const desired = snapshot?.status === 'ready' && snapshot.value?.streamingHighlightReveal === true;
    publish(desired && dscBodyHighlightSupported() ? 'highlight' : 'smooth');
  };
  const attach = scope => {
    if (typeof scope?.configForms?.get !== 'function') return;
    const bind = () => {
      const next = scope.configForms.get('ui-skin-codex-style');
      offForm?.();
      offForm = null;
      form = next || null;
      if (form && typeof form.subscribe === 'function') offForm = form.subscribe(sync);
      sync();
      return () => {
        offForm?.();
        offForm = null;
        if (form === next) form = null;
        sync();
      };
    };
    if (typeof scope.effect === 'function') scope.effect(bind, 'codex-style: reveal mode preference');
    else bind();
  };
  if (typeof ctx?.inject === 'function') {
    try { injectFiber = ctx.inject(['configForms'], attach); } catch { injectFiber = null; }
  } else {
    sync();
  }
  return {
    getSnapshot: () => mode,
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      offForm?.();
      offForm = null;
      form = null;
      try {
        if (typeof injectFiber === 'function') injectFiber();
        else injectFiber?.dispose?.();
      } catch (error) {
        console.error('codex-style: reveal mode scope dispose failed', error);
      }
      injectFiber = null;
      listeners.clear();
    }
  };
}
```

> 实现备注：`source.dispose()` 是幂等的；设置服务或表单替换由 `configForms` 注入的 effect 生命周期重绑，回调在表单移除时会把模式同步回 `'smooth'`，不保留上一个表单的监听。

#### Reason

- 把“用户设置 → 运行时模式”的解析集中到一个可测试源，而不是在 `mountCodexBody` 内直接读取一次性快照。
- 明确安全初始态与回退规则：表单尚在加载、无字段、不可用或浏览器无 Highlight API 时一律 `'smooth'`；只有正式 accepted `ready` + `streamingHighlightReveal === true` 且能力支持时才进入 `'highlight'`。

#### Risk

- `ctx.inject(['configForms'], attach)` 是可选依赖注入；旧宿主没有 `configForms` 时不能抛错或阻塞正文挂载。必须保留 `typeof ctx?.inject === 'function'` 与 `typeof scope?.configForms?.get === 'function'` 守卫。
- 浏览器不支持 `Highlight`/`StaticRange` 时，页面设置仍可能保存 `true`，但运行时必须回退 `'smooth'`；不能因为 mode source 显示 highlight 而跳过能力检查。
- 此步骤不改变 `mountBodySmoothing` 的现有行为，现有 body smoothing 测试应继续通过。

#### Verification

```powershell
node --test --test-name-pattern="reveal mode source" scripts/test-body-smoothing.mjs
```

预期：PASS（在 OFF/ON 能力可用环境中）。

```powershell
node --test scripts/test-body-smoothing.mjs
```

预期：既有平滑用例仍全部 PASS（或按环境既有条件 skip）；无新增错误。

---

### Step 4

#### Target

- 文件：`src/notifications.js`
- 函数/组件：`SystemNotificationsRow`（以及其 `change` 错误映射）
- 关联：`ArchiveSettingsSection` 无需改动 slot 注册

#### Current Behavior

- `SystemNotificationsRow` 只渲染两行：「系统通知」、「通知保留期限」。
- `change(field, next)` 的错误文案只区分 `notifications` 与 `notificationRetentionDays`。
- 设置卡当前行顺序：归档显示（`ArchiveSettingsSection` 自身，index 0）→ 系统通知（index 1）→ 通知保留期限（index 2）。

#### Change

- [ ] **Step 4.1** 在 `SystemNotificationsRow` 内新增 `highlightDescription = useId()` 与字段派生值：

```js
  const highlightDescription = useId();
  const highlightValue = value?.streamingHighlightReveal;
  const highlightSupported = dscBodyHighlightSupported();
  const highlightWritable = ready && typeof highlightValue === 'boolean' && highlightSupported;
```

- [ ] **Step 4.2** 将 `change` 的错误文案映射改为覆盖三个字段（保持现有两个前缀完全不变）：

```js
  const change = async (field, next) => {
    if (busy.current || !ready || source.getSnapshot() !== binding) return;
    busy.current = true;
    setPending(true);
    setMessage('');
    const current = () => mounted.current && source.getSnapshot() === binding;
    try {
      if (!await binding.form.set(field, next)) throw new Error('宿主未接受更改');
    } catch (error) {
      if (current()) {
        const label = field === 'notifications'
          ? '系统通知'
          : field === 'notificationRetentionDays'
            ? '通知保留期限'
            : '流式正文纯高亮揭示';
        setMessage('无法更改' + label + '：' + errorText(error));
      }
    } finally {
      busy.current = false;
      if (current()) setPending(false);
    }
  };
```

- [ ] **Step 4.3** 在 `SystemNotificationsRow` 返回的 React.Fragment 中，紧接「通知保留期限」行之后追加第三行（新行是设置卡的第 4 行，不改变现有 3 行的索引）：

```js
    h('div', { className: 'dsc-archive-settings__row dsc-archive-settings__row--divided' },
      h('div', { className: 'dsc-archive-settings__label' },
        h('div', null, '流式正文纯高亮揭示'),
        h('small', { id: highlightDescription }, highlightSupported
          ? '开启后新到文字立即占位并以淡入显示，减少逐帧布局测量；关闭后恢复原来的裁剪式逐字平滑。切换立即生效，不会重放当前内容。'
          : '当前宿主浏览器不支持 CSS 高亮 API，使用兼容揭示方式。')),
      h(Switch, {
        label: '流式正文纯高亮揭示',
        checked: highlightValue === true,
        disabled: !highlightWritable || pending,
        className: 'dsc-archive-settings__switch',
        'aria-describedby': highlightDescription,
        onChange: next => change('streamingHighlightReveal', next)
      }))
```

#### Reason

- 复用已有 `configForms` 绑定、`pending` 并发保护、`ErrorLine` 与 `binding` 代次检查，避免重复实现保存逻辑和引入新的状态不一致。
- 新行追加在末尾，不改动既有测试对系统通知/保留期限行的定位与样式断言。

#### Risk

- `dscBodyHighlightSupported` 由 `src/body.js` 声明、在最终 bundle 中经函数提升可用；若将来独立加载 `src/notifications.js` 需保证该函数存在，否则设置页会在渲染时抛错。当前构建/测试都加载完整 `lib/client.js`，但实现时必须确认 `test-client` 的 `loadClientExports` 版本通过。
- 浏览器能力不可用时 `highlightWritable === false` 且 `checked` 仍显示已持久化的值（若字段存在）；这是“偏好保留、实际回退”的展示，不应通过隐藏行伪装可用。
- `pending` 是整张卡共享的保存锁：一个字段保存中时其他 Switch/选择器都会被禁用，保持现有行为。

#### Verification

```powershell
npm run build
$env:DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright'
$env:DSC_BROWSER_CHANNEL='chrome'
$env:DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
node --test --test-name-pattern="streaming highlight reveal setting|notifications settings uses|notification retention selector" scripts/test-client.mjs
```

预期：Step 1 的新增设置页测试与既有通知设置/保留期限测试全部 PASS。

---

### Step 5

#### Target

- 文件：`scripts/test-body-smoothing.mjs`
- 新增浏览器测试：
  1. 纯高亮模式追加文本不裁剪、不读布局、产生高亮范围；
  2. 揭示模式热切换互斥、清理、保留外部 `CSS.highlights`、不重放历史、连续切换无残留；
  3. 减少动效与环境切换行为；
  4. 进入新会话基线不重放，淡入结束后释放 `data-dsc-reveal-run`/`--dsc-reveal-color` 标记。

#### Current Behavior

- 该文件只覆盖 `mountBodySmoothing()` 的裁剪揭示、rAF 节流、隐藏/恢复、`prefers-reduced-motion` 等；不存在高亮引擎或控制器测试。

#### Change

- [ ] **Step 5.1** 追加以下四个浏览器测试（使用文件现有 `fixture(t)`；每个测试结束时 `fixture` 自动 `browser.close()`）：

```js
test('pure highlight reveal keeps text laid out and creates highlight ranges without clipping', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    stop();
    const listeners = new Set();
    let mode = 'highlight';
    window.revealSource = {
      getSnapshot: () => mode,
      subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
    };
    window.setRevealMode = next => { mode = next; for (const listener of [...listeners]) listener(); };
    window.revealController = mountStreamingRevealController(undefined, window.revealSource);
    CSS.highlights.set('foreign-plugin-test', new Highlight());
  });
  await page.evaluate(() => add('<p>流式开始</p>'));
  await page.waitForTimeout(320);
  await page.evaluate(() => {
    window.rangeReads = 0;
    const original = Range.prototype.getClientRects;
    window.restoreRangeReads = () => { Range.prototype.getClientRects = original; };
    Range.prototype.getClientRects = function () { window.rangeReads += 1; return original.call(this); };
    current.wrapper.querySelector('p').firstChild.data += ' 这是新追加的文字';
  });
  await page.waitForFunction(() => [...CSS.highlights.keys()]
    .some(name => name.startsWith('dsc-reveal-step-') && CSS.highlights.get(name)?.size > 0));
  const state = await page.evaluate(() => {
    window.restoreRangeReads();
    return {
      text: current.wrapper.textContent,
      maxHeight: current.body.style.maxHeight,
      clip: current.body.classList.contains('dsc-body-smooth-clip'),
      edges: document.querySelectorAll('.dsc-body-edge-viewport').length,
      rangeReads: window.rangeReads,
      mode: document.body.getAttribute('data-dsc-stream-reveal'),
      highlightStyle: Boolean(document.querySelector('style[data-dsc-reveal-highlight]')),
      runMarked: document.querySelectorAll('[data-dsc-reveal-run]').length,
      foreign: CSS.highlights.has('foreign-plugin-test')
    };
  });
  assert.ok(state.text.includes('这是新追加的文字'));
  assert.equal(state.maxHeight, '');
  assert.equal(state.clip, false);
  assert.equal(state.edges, 0);
  assert.equal(state.rangeReads, 0);
  assert.equal(state.mode, 'highlight');
  assert.equal(state.highlightStyle, true);
  assert.ok(state.runMarked > 0);
  assert.equal(state.foreign, true);
  assert.deepEqual(errors, []);
});

test('reveal mode switching keeps engines exclusive, restores content, and preserves foreign highlights', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    stop();
    const listeners = new Set();
    let mode = 'highlight';
    window.revealSource = {
      getSnapshot: () => mode,
      subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
    };
    window.setRevealMode = next => { mode = next; for (const listener of [...listeners]) listener(); };
    window.revealController = mountStreamingRevealController(undefined, window.revealSource);
    CSS.highlights.set('foreign-plugin-test', new Highlight());
  });
  await page.evaluate(() => add('<p>已存在内容</p>'));
  await page.waitForTimeout(320);
  await page.evaluate(() => { current.wrapper.querySelector('p').firstChild.data += ' 高亮追加文字'; });
  await page.waitForFunction(() => [...CSS.highlights.keys()]
    .some(name => name.startsWith('dsc-reveal-step-') && CSS.highlights.get(name)?.size > 0));

  await page.evaluate(() => setRevealMode('smooth'));
  await page.waitForFunction(() => document.body.getAttribute('data-dsc-stream-reveal') === 'smooth');
  const smooth = await page.evaluate(() => ({
    ownHighlights: [...CSS.highlights.keys()].filter(name => name.startsWith('dsc-reveal-step-')),
    foreign: CSS.highlights.has('foreign-plugin-test'),
    highlightStyle: Boolean(document.querySelector('style[data-dsc-reveal-highlight]')),
    runs: document.querySelectorAll('[data-dsc-reveal-run]').length,
    text: current.wrapper.textContent
  }));
  assert.deepEqual(smooth.ownHighlights, []);
  assert.equal(smooth.foreign, true);
  assert.equal(smooth.highlightStyle, false);
  assert.equal(smooth.runs, 0);
  assert.ok(smooth.text.includes('高亮追加文字'));
  await page.waitForTimeout(120);
  const settledSmooth = await page.evaluate(() => ({
    clip: current.body.classList.contains('dsc-body-smooth-clip'),
    maxHeight: current.body.style.maxHeight,
    edges: document.querySelectorAll('.dsc-body-edge-viewport').length
  }));
  assert.deepEqual(settledSmooth, { clip: false, maxHeight: '', edges: 0 });

  await page.evaluate(() => { current.wrapper.querySelector('p').firstChild.data += ' 裁剪追加更多文字'; });
  await page.waitForFunction(() => current.body.classList.contains('dsc-body-smooth-clip'));
  assert.deepEqual(
    await page.evaluate(() => [...CSS.highlights.keys()].filter(name => name.startsWith('dsc-reveal-step-'))),
    []
  );

  await page.evaluate(() => setRevealMode('highlight'));
  await page.waitForFunction(() => document.body.getAttribute('data-dsc-stream-reveal') === 'highlight');
  await page.waitForTimeout(120);
  const restoredHighlight = await page.evaluate(() => ({
    clip: current.body.classList.contains('dsc-body-smooth-clip'),
    maxHeight: current.body.style.maxHeight,
    edges: document.querySelectorAll('.dsc-body-edge-viewport').length,
    highlightStyle: Boolean(document.querySelector('style[data-dsc-reveal-highlight]'))
  }));
  assert.deepEqual(restoredHighlight, { clip: false, maxHeight: '', edges: 0, highlightStyle: true });

  await page.evaluate(() => {
    for (let index = 0; index < 20; index += 1) {
      setRevealMode('smooth');
      setRevealMode('highlight');
    }
  });
  await page.waitForTimeout(80);
  await page.evaluate(() => setRevealMode('smooth'));
  await page.waitForFunction(() => document.body.getAttribute('data-dsc-stream-reveal') === 'smooth');
  await page.waitForTimeout(120);
  const clean = await page.evaluate(() => ({
    ownHighlights: [...CSS.highlights.keys()].filter(name => name.startsWith('dsc-reveal-step-')),
    foreign: CSS.highlights.has('foreign-plugin-test'),
    highlightStyle: Boolean(document.querySelector('style[data-dsc-reveal-highlight]')),
    runs: document.querySelectorAll('[data-dsc-reveal-run]').length,
    clip: current.body.classList.contains('dsc-body-smooth-clip'),
    edges: document.querySelectorAll('.dsc-body-edge-viewport').length
  }));
  assert.deepEqual(clean, {
    ownHighlights: [], foreign: true, highlightStyle: false, runs: 0, clip: false, edges: 0
  });

  await page.evaluate(() => window.revealController.dispose());
  const disposed = await page.evaluate(() => ({
    mode: document.body.getAttribute('data-dsc-stream-reveal'),
    foreign: CSS.highlights.has('foreign-plugin-test')
  }));
  assert.deepEqual(disposed, { mode: null, foreign: true });
  assert.deepEqual(errors, []);
});

test('pure highlight reveal stops under reduced motion and resumes with a new baseline', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => {
    stop();
    const listeners = new Set();
    let mode = 'highlight';
    window.revealSource = {
      getSnapshot: () => mode,
      subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
    };
    window.setRevealMode = next => { mode = next; for (const listener of [...listeners]) listener(); };
    window.revealController = mountStreamingRevealController(undefined, window.revealSource);
  });
  await page.evaluate(() => add('<p>减少动效</p>'));
  await page.evaluate(() => { current.wrapper.querySelector('p').firstChild.data += ' 不应淡入'; });
  await page.waitForTimeout(120);
  const reduced = await page.evaluate(() => ({
    ownHighlights: [...CSS.highlights.keys()].filter(name => name.startsWith('dsc-reveal-step-')),
    clip: current.body.classList.contains('dsc-body-smooth-clip'),
    edges: document.querySelectorAll('.dsc-body-edge-viewport').length
  }));
  assert.deepEqual(reduced, { ownHighlights: [], clip: false, edges: 0 });

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForTimeout(80);
  await page.evaluate(() => { current.wrapper.querySelector('p').firstChild.data += ' 恢复后新字符'; });
  await page.waitForFunction(() => [...CSS.highlights.keys()]
    .some(name => name.startsWith('dsc-reveal-step-') && CSS.highlights.get(name)?.size > 0));
  assert.deepEqual(errors, []);
});
```

#### Reason

- 用真实浏览器验证最关键的“性能开关不是视觉假开关”：ON 与 OFF 的 DOM/API 资源集合和布局调用必须互斥。
- 覆盖历史的“不重放”、切换中“内容保持可见”、外部插件 `CSS.highlights` 安全、减少动效停帧。

#### Risk

- 浏览器测试依赖 Playwright/Chromium；缺少 `DSC_PLAYWRIGHT_PATH` 或浏览器时用例会按文件既有 `skip` 跳过，不能把跳过当作通过。执行时使用本机 `.investigation/local-render.env` 提供 Playwright/Chrome。
- `waitForTimeout` 时序需容忍 CI 抖动；断言聚焦资源/几何状态，不比较精确动画毫秒数。
- 若 JavaScript 事件循环让 smooth 引擎的首次 baseline frame 在 120ms 内尚未清除裁剪，应把测试改为等待“最终无裁剪”条件（`waitForFunction`），而不是放宽实现。

#### Verification

本步骤处于 TDD 红灯阶段，先确认新测试确实会失败：

```powershell
$env:DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright'
$env:DSC_BROWSER_CHANNEL='chrome'
node --test --test-name-pattern="pure highlight reveal|reveal mode switching" scripts/test-body-smoothing.mjs
```

预期：FAIL（`mountStreamingRevealController` / `mountBodyHighlightReveal` 尚未实现），确认测试有效。

---

### Step 6

#### Target

- 文件：`src/body.js`
- 新增底层纯函数/工厂：
  - `dscBodyHighlightCss()`
  - `dscBodyCommonPrefix(left, right)`
  - `dscBodyHighlightState(container)`
  - `dscBodySnapshotRange(snapshot, start, end)`
  - `dscBodyRangeElements(snapshot, start, end, target)`
  - `dscBodyCreateHighlightRegistry()`
  - `dscBodyCreateRevealColors()`

#### Current Behavior

- 当前只有裁剪引擎所需的单元收集器 `dscBodyCollectUnits` 与几何函数；没有 CSS Highlight 规则生成、文本快照、StaticRange 映射、Highlight 注册表或颜色发布器。

#### Change

- [ ] **Step 6.1** 在 Step 3 的常量/`dscBodyHighlightSupported` 之后、`mountBodySmoothing` 之前（或 `dscBodyEdgeColor` 之后）加入以下完整辅助实现：

```js
function dscBodyHighlightCss() {
  const { steps } = DSC_BODY_HIGHLIGHT;
  const scope = `body[data-dsc-codex-body][${DSC_BODY_REVEAL_MODE_ATTR}="highlight"] [data-streaming] [${DSC_BODY_REVEAL_RUN_ATTR}]`;
  const rules = [];
  for (let step = 0; step < steps; step += 1) {
    const t = step / (steps - 1);
    const alpha = Math.round((1 - Math.pow(1 - t, 2)) * 10000) / 100;
    rules.push(`${scope}::highlight(${DSC_BODY_REVEAL_HIGHLIGHT_PREFIX}${step}) {\n  color: color-mix(in srgb, var(${DSC_BODY_REVEAL_COLOR_VAR}, currentColor) ${alpha}%, transparent);\n}`);
  }
  return rules.join('\n');
}

function dscBodyCommonPrefix(left, right) {
  const limit = Math.min(left.length, right.length);
  let index = 0;
  while (index < limit && left.charCodeAt(index) === right.charCodeAt(index)) index += 1;
  return index;
}

// 只为当前会逐字揭示的 Markdown 单元建立快照；代码块/引用/复杂列表由整块 CSS 淡入负责。
function dscBodyHighlightState(container) {
  const entries = [];
  const parts = [];
  const blocks = new Set();
  let start = 0;
  for (const unit of dscBodyCollectUnits(container)) {
    if (unit.fade) {
      if (unit.el) blocks.add(unit.el);
      continue;
    }
    const walker = document.createTreeWalker(unit.el, NodeFilter.SHOW_TEXT, null);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const data = node.data;
      if (!data) continue;
      entries.push({ node, start, data });
      parts.push(data);
      start += data.length;
    }
  }
  return { snapshot: { text: parts.join(''), entries }, blocks };
}

function dscBodySnapshotRange(snapshot, start, end) {
  const entries = snapshot.entries;
  let first = null;
  let last = null;
  for (const entry of entries) {
    const entryStart = entry.start;
    const entryEnd = entryStart + entry.node.data.length;
    if (entryEnd <= start) continue;
    if (entryStart >= end) break;
    if (!first) first = { node: entry.node, offset: Math.max(0, start - entryStart) };
    last = { node: entry.node, offset: Math.min(entry.node.data.length, end - entryStart) };
  }
  if (!first || !last) return null;
  try {
    return new StaticRange({
      startContainer: first.node,
      startOffset: first.offset,
      endContainer: last.node,
      endOffset: last.offset
    });
  } catch {
    return null;
  }
}

function dscBodyRangeElements(snapshot, start, end, target) {
  for (const entry of snapshot.entries) {
    const entryStart = entry.start;
    const entryEnd = entryStart + entry.node.data.length;
    if (entryEnd <= start) continue;
    if (entryStart >= end) break;
    const element = entry.node.parentElement;
    if (element) target.add(element);
  }
}

function dscBodyCreateHighlightRegistry() {
  const { steps } = DSC_BODY_HIGHLIGHT;
  const names = Array.from({ length: steps }, (_, step) => DSC_BODY_REVEAL_HIGHLIGHT_PREFIX + step);
  const values = new Array(steps).fill(null);
  return {
    setStep(step, ranges) {
      let highlight = values[step];
      if (ranges.length === 0) {
        if (highlight && highlight.size > 0) highlight.clear();
        return;
      }
      if (!highlight) {
        highlight = new Highlight();
        values[step] = highlight;
        CSS.highlights.set(names[step], highlight);
      } else {
        highlight.clear();
      }
      for (const range of ranges) highlight.add(range);
    },
    clear() {
      for (const highlight of values) if (highlight && highlight.size > 0) highlight.clear();
    },
    remove() {
      for (let step = 0; step < steps; step += 1) {
        const highlight = values[step];
        if (highlight) highlight.clear();
        values[step] = null;
        CSS.highlights.delete(names[step]);
      }
    }
  };
}

function dscBodyCreateRevealColors() {
  let seen = new WeakMap();
  const marked = new Set();
  return {
    publish(elements) {
      const active = new Set();
      const theme = document.body.hasAttribute('data-ds-dark-theme') ? 'dark' : 'light';
      const writes = new Map();
      for (const element of elements) {
        if (!element?.isConnected) continue;
        active.add(element);
        const signature = theme + '|' + (element.getAttribute('class') || '');
        if (seen.get(element) === signature && element.hasAttribute(DSC_BODY_REVEAL_RUN_ATTR)) continue;
        seen.set(element, signature);
        const color = getComputedStyle(element).color;
        if (color) writes.set(element, color);
      }
      for (const [element, color] of writes) {
        if (element.style.getPropertyValue(DSC_BODY_REVEAL_COLOR_VAR) !== color) {
          element.style.setProperty(DSC_BODY_REVEAL_COLOR_VAR, color);
        }
        if (!element.hasAttribute(DSC_BODY_REVEAL_RUN_ATTR)) {
          element.setAttribute(DSC_BODY_REVEAL_RUN_ATTR, '');
          marked.add(element);
        }
      }
      for (const element of [...marked]) {
        if (active.has(element) && element.isConnected) continue;
        element.removeAttribute(DSC_BODY_REVEAL_RUN_ATTR);
        element.style.removeProperty(DSC_BODY_REVEAL_COLOR_VAR);
        marked.delete(element);
        seen.delete(element);
      }
    },
    remove() {
      for (const element of marked) {
        element.removeAttribute(DSC_BODY_REVEAL_RUN_ATTR);
        element.style.removeProperty(DSC_BODY_REVEAL_COLOR_VAR);
      }
      marked.clear();
      seen = new WeakMap();
    }
  };
}
```

#### Reason

- 与裁剪引擎复用同一套 `dscBodyCollectUnits` 语义：文本型单元逐字符高亮，整块型单元交给 CSS 淡入；避免在代码块内部再叠加字符淡入。
- 8 档规则主语收窄到 `[data-streaming] [data-dsc-reveal-run]`，不产生覆盖整个流式子树的后代规则，符合已确认的样式性能约束。
- `StaticRange` 仅基于当前文本快照与偏移构建；`dscBodyCreateRevealColors` 按主题/class 缓存 `getComputedStyle`，只在新增承载元素时读取颜色，不在每帧重读。
- 高亮注册表只管理 `dsc-reveal-step-*` 名称；`remove()` 不触碰 `CSS.highlights` 其他键。

#### Risk

- `getComputedStyle` 若在大量不同 class 元素上首次调用仍有读取成本；按元素/主题/class 缓存且只在有新 run 时触发，不能改为每帧全量读取。
- `color-mix` + `::highlight` 需要 Chromium 支持；整个高亮引擎在 `dscBodyHighlightSupported()` 后才会被调用，不能把不支持环境带入此路径。
- `dscBodyHighlightState` 依赖 `dscBodyCollectUnits` 的既有结构；不得修改该函数以免改变裁剪引擎行为。
- `NodeFilter` 仅在浏览器存在；这些函数不在 Node 直接执行，测试在浏览器 fixture 中运行。

#### Verification

- 此时新增浏览器测试仍可能因引擎/控制器未实现而 FAIL；先确保语法与现有测试不回归：

```powershell
node --check src/body.js
node --test --test-name-pattern="new text in a paragraph|ending a stream" scripts/test-body-smoothing.mjs
```

预期：语法检查通过；既有平滑测试仍 PASS（或按环境既有条件 skip）。

---

### Step 7

#### Target

- 文件：`src/body.js`
- 新增函数：`mountBodyHighlightReveal(bus)`
- 修改/使用：Step 3/6 的常量、辅助函数、`createMutationBus`、`dscBodyCollectUnits`、`dscBodyIsRoot`

#### Current Behavior

- 无纯高亮引擎；`mountBodySmoothing` 是唯一揭示引擎，每帧读取布局并维护裁剪层。

#### Change

- [ ] **Step 7.1** 在 `mountBodySmoothing` 之后（或之前，函数声明提升）加入完整 `mountBodyHighlightReveal(bus)`：

```js
function mountBodyHighlightReveal(bus) {
  if (typeof MutationObserver !== 'function' || typeof requestAnimationFrame !== 'function'
      || !dscBodyHighlightSupported()) return null;
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return null;
  const config = DSC_BODY_HIGHLIGHT;
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const style = document.createElement('style');
  style.dataset.dscRevealHighlight = '';
  style.textContent = dscBodyHighlightCss();
  document.head.appendChild(style);
  const highlights = dscBodyCreateHighlightRegistry();
  const colors = dscBodyCreateRevealColors();
  const roots = new Map();
  const seenRoots = new WeakSet();
  const seenViews = new WeakMap();
  const fadedBlocks = new Set();
  const blockTimers = new Map();
  let frame = 0;
  let lastPaintAt = 0;
  let slowFrames = 0;
  let yieldUntil = 0;
  let disposed = false;

  const isReduced = () => !!(reduce && reduce.matches);
  const isHidden = () => document.visibilityState === 'hidden';
  const hasRuns = () => {
    for (const state of roots.values()) if (state.runs.length > 0) return true;
    return false;
  };

  function clearBlockFade(element) {
    const timer = blockTimers.get(element);
    if (timer !== undefined) clearTimeout(timer);
    blockTimers.delete(element);
    fadedBlocks.delete(element);
    element.classList.remove('dsc-body-smooth-fade');
    element.removeAttribute(DSC_BODY_REVEAL_BLOCK_ATTR);
  }

  function markBlockFade(element) {
    if (isReduced() || blockTimers.has(element)) return;
    element.classList.add('dsc-body-smooth-fade');
    element.setAttribute(DSC_BODY_REVEAL_BLOCK_ATTR, '');
    fadedBlocks.add(element);
    const timer = setTimeout(() => {
      blockTimers.delete(element);
      fadedBlocks.delete(element);
      element.classList.remove('dsc-body-smooth-fade');
      element.removeAttribute(DSC_BODY_REVEAL_BLOCK_ATTR);
    }, config.blockFadeMs);
    blockTimers.set(element, timer);
  }

  function dropRoot(root) {
    const state = roots.get(root);
    if (!state) return;
    state.runs.length = 0;
    for (const element of state.blocks) {
      if (fadedBlocks.has(element)) clearBlockFade(element);
    }
    roots.delete(root);
  }

  function clearRuns() {
    for (const state of roots.values()) state.runs.length = 0;
    highlights.clear();
    colors.remove();
    lastPaintAt = 0;
    slowFrames = 0;
  }

  function afterRunChange() {
    if (hasRuns()) schedule();
    else clearRuns();
  }

  function scanText(state, animate) {
    if (!state.container?.isConnected) { dropRoot(state.root); return; }
    const next = dscBodyHighlightState(state.container);
    const previous = state.snapshot;
    const animateBlocks = animate && !isReduced();
    if (animateBlocks) {
      for (const element of next.blocks) if (!state.blocks.has(element)) markBlockFade(element);
    }
    state.blocks = next.blocks;
    if (!previous) {
      state.snapshot = next.snapshot;
      return;
    }
    if (previous.text === next.snapshot.text) {
      state.snapshot = next.snapshot;
      return;
    }
    const prefix = dscBodyCommonPrefix(previous.text, next.snapshot.text);
    const rewrite = prefix < Math.min(previous.text.length, next.snapshot.text.length);
    if (rewrite) state.runs.length = 0;
    else state.runs = state.runs.filter(run => run.start + run.length <= next.snapshot.text.length);
    state.snapshot = next.snapshot;
    const added = next.snapshot.text.length - prefix;
    const pureAppend = prefix === previous.text.length && added > 0;
    if (animate && !isReduced() && pureAppend && added <= config.burstLimit
        && state.runs.length < config.maxActiveRuns && performance.now() >= yieldUntil) {
      state.runs.push({ start: prefix, length: added, bornAt: performance.now() });
    }
    afterRunChange();
  }

  function addRoot(root, baseline) {
    const container = root.firstElementChild;
    if (!container) return null;
    const next = dscBodyHighlightState(container);
    const state = { root, container, snapshot: next.snapshot, runs: [], blocks: new Set(next.blocks) };
    roots.set(root, state);
    const known = baseline || seenRoots.has(root);
    seenRoots.add(root);
    if (!known && next.snapshot.text.length > 0 && next.snapshot.text.length <= config.firstSightLimit
        && !isReduced() && performance.now() >= yieldUntil) {
      state.runs.push({ start: 0, length: next.snapshot.text.length, bornAt: performance.now() });
      schedule();
    }
    return state;
  }

  function syncRoots(structural, baseline) {
    if (disposed) return;
    const live = new Set();
    for (const root of document.querySelectorAll('[data-streaming]')) {
      if (!dscBodyIsRoot(root)) continue;
      const view = root.closest('[data-conversation-session]');
      if (!view || !view.getClientRects().length) continue;
      const session = view.getAttribute('data-conversation-session');
      const entering = seenViews.get(view) !== session;
      live.add(root);
      const container = root.firstElementChild;
      let state = roots.get(root);
      if (!state || state.container !== container) {
        if (state) dropRoot(root);
        state = addRoot(root, baseline || entering);
        if (!state) continue;
        continue;
      }
      if (!structural) continue;
      if (baseline || entering) {
        const next = dscBodyHighlightState(container);
        state.runs.length = 0;
        state.snapshot = next.snapshot;
        state.blocks = new Set(next.blocks);
      } else {
        scanText(state, !isReduced());
      }
    }
    for (const root of [...roots.keys()]) {
      if (!live.has(root) || !root.isConnected) dropRoot(root);
    }
    for (const view of document.querySelectorAll('[data-conversation-session]')) {
      if (view.getClientRects().length) seenViews.set(view, view.getAttribute('data-conversation-session'));
    }
    afterRunChange();
  }

  function paint(timestamp) {
    frame = 0;
    if (disposed) return;
    if (isHidden() || isReduced()) { clearRuns(); return; }
    const now = typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : performance.now();
    const gap = lastPaintAt ? now - lastPaintAt : 0;
    lastPaintAt = now;
    if (gap > config.slowFrameMs && gap < 1000) {
      slowFrames += 1;
      if (slowFrames >= config.slowFrameRun) {
        slowFrames = 0;
        yieldUntil = now + config.yieldMs;
        clearRuns();
        return;
      }
    } else if (gap < 1000) {
      slowFrames = 0;
    }
    const buckets = Array.from({ length: config.steps }, () => []);
    const colorElements = new Set();
    let remaining = false;
    for (const state of roots.values()) {
      if (state.runs.length === 0) continue;
      const textLength = state.snapshot.text.length;
      let kept = 0;
      for (const run of state.runs) {
        const end = run.start + run.length;
        if (end > textLength) continue;
        const age = now - run.bornAt;
        if (age >= config.fadeMs) continue;
        state.runs[kept] = run;
        kept += 1;
        remaining = true;
        const step = age <= 0 ? 0 : Math.min(config.steps - 1, Math.floor((age / config.fadeMs) * config.steps));
        const range = dscBodySnapshotRange(state.snapshot, run.start, end);
        if (range) buckets[step].push(range);
        dscBodyRangeElements(state.snapshot, run.start, end, colorElements);
      }
      state.runs.length = kept;
    }
    colors.publish(colorElements);
    for (let step = 0; step < config.steps; step += 1) highlights.setStep(step, buckets[step]);
    if (remaining) schedule();
    else {
      clearRuns();
    }
  }

  function schedule() {
    if (frame || disposed || isHidden() || isReduced() || !hasRuns()) return;
    frame = requestAnimationFrame(paint);
  }

  function onRecords(records) {
    if (disposed) return;
    let structural = false;
    let baselineStructure = false;
    let themeChanged = false;
    const touched = new Set();
    for (const record of records) {
      const target = record.target;
      if (record.type === 'attributes') {
        if (record.attributeName === 'data-ds-dark-theme') { themeChanged = true; continue; }
        if (record.attributeName === 'data-conversation-session' || record.attributeName === 'hidden') {
          structural = true;
          baselineStructure = true;
          continue;
        }
        if (record.attributeName === 'data-streaming') { structural = true; continue; }
      }
      if (record.type === 'childList') {
        for (const node of record.addedNodes) {
          if (node.nodeType === 1 && (node.matches?.('[data-streaming]') || node.querySelector?.('[data-streaming]'))) {
            structural = true;
            break;
          }
        }
        for (const node of record.removedNodes) {
          if (node.nodeType !== 1) continue;
          for (const root of roots.keys()) {
            if (root === node || node.contains?.(root)) { structural = true; break; }
          }
          if (structural) break;
        }
      }
      if (roots.has(target)) structural = true;
      const element = target.nodeType === 1 ? target : target.parentElement;
      const streamRoot = element?.closest?.('[data-streaming]');
      const state = streamRoot ? roots.get(streamRoot) : undefined;
      if (state && state.container?.contains(target)) touched.add(streamRoot);
    }
    if (structural) syncRoots(true, baselineStructure || isReduced());
    else {
      for (const root of touched) {
        const state = roots.get(root);
        if (state) scanText(state, !isReduced());
      }
    }
    if (themeChanged) schedule();
  }

  const onSuspend = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    clearRuns();
  };
  const onResume = () => {
    syncRoots(true, true);
  };
  const onReduce = () => {
    if (isReduced()) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      clearRuns();
    } else {
      syncRoots(true, true);
    }
  };

  const offBus = ownBus.subscribe({
    types: ['childList', 'characterData', 'attributes'],
    attributes: ['data-streaming', 'data-conversation-session', 'data-ds-dark-theme', 'hidden'],
    onRecords,
    onSuspend,
    onResume
  });
  if (reduce?.addEventListener) reduce.addEventListener('change', onReduce);
  syncRoots(true, true);

  return () => {
    disposed = true;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    offBus();
    if (!bus) ownBus.dispose();
    if (reduce?.removeEventListener) reduce.removeEventListener('change', onReduce);
    for (const element of [...fadedBlocks]) clearBlockFade(element);
    for (const timer of blockTimers.values()) clearTimeout(timer);
    blockTimers.clear();
    for (const root of [...roots.keys()]) dropRoot(root);
    highlights.remove();
    colors.remove();
    style.remove();
  };
}
```

- [ ] **Step 7.2** 本步骤不修改 `mountBodySmoothing`、`DSC_BODY_SMOOTH`、`body.css`，不把高亮逻辑混入裁剪函数；后续 Step 11 仅给 OFF 引擎叠加与高亮无关的共享调度/文本索引/慢帧降级，Step 12 才单独增加聊天行跳过 CSS。

#### Reason

- `mountBodyHighlightReveal` 是已确认的默认揭示实现：不创建裁剪布局，不使用 `Range.getClientRects()` 定位光标，只维护文本快照、高亮范围与颜色发布。
- 保留裁剪引擎现有行为作为 OFF 兼容路径，降低开关关闭时的回归风险；治理性增强（Step 11）不把高亮逻辑混入裁剪函数。
- 引擎自己管理专属样式、高亮注册、rAF 与块级淡入，并在 dispose 时完整恢复；Controller 只需负责互斥切换。

#### Risk

- 高亮引擎依赖 `MutationBus` 的 `characterData`/`childList` 记录及时送达；当前 `createMutationBus` 对属性过滤已在 Step 3 的权限内，不修改 bus 行为。
- 首次出现与历史回放：`addRoot(root, baseline)` 的 `baseline` 与 `seenRoots` 共同避免切回/恢复时回放；`data-conversation-session`/`hidden` 触发 baselineStructure。若真实宿主在会话切换时复用同一 root 并只替换文本而不改 `data-conversation-session`，`prefix` 重写分支会清空 run 并重新基线，不产生错误高亮；测试需覆盖。
- 高亮范围与文本重写：`prefix` 检查只在纯追加时新增 run；中途重写直接丢弃活动 run 并等待下一次追加，不会对已替换文本产生错位范围。
- 连续慢帧让步：`gap` 只在有活动 run 的连续帧之间累计；当 run 全部结束 `clearRuns` 会重置 `lastPaintAt`，避免把用户空闲后的首帧误判为慢帧。
- 大量块级元素会启动短时 timer（220ms）；dispose/root 移除必须清理，防止残留 class/attr 或定时器。
- `style.dataset.dscRevealHighlight` 与 `data-dsc-reveal-*` 属性均不在 `BODY_MUTATION_ATTRIBUTES` 过滤列表中，不会自触发 bus；若后续有人扩大属性过滤需复核。

#### Verification

```powershell
node --check src/body.js
$env:DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright'
$env:DSC_BROWSER_CHANNEL='chrome'
node --test --test-name-pattern="pure highlight reveal keeps text laid out" scripts/test-body-smoothing.mjs
```

预期：高亮单测开始通过；控制器用例仍可能 FAIL，直到 Step 8。

---

### Step 8

#### Target

- 文件：`src/body.js`
- 新增函数：`mountStreamingRevealController(bus, source)`
- 修改函数：`mountCodexBody(ctx)`

#### Current Behavior

- `mountCodexBody` 内静态执行 `ctx.effect(() => mountBodySmoothing(bus), 'codex-style: streaming text smoothing')`。
- 没有依据设置或能力切换引擎的控制器；没有 `body[data-dsc-stream-reveal]` 标记。

#### Change

- [ ] **Step 8.1** 在 `mountBodyHighlightReveal` 之后加入控制器：

```js
function mountStreamingRevealController(bus, source) {
  const body = document.body;
  const previousMode = typeof body?.getAttribute === 'function'
    ? body.getAttribute(DSC_BODY_REVEAL_MODE_ATTR)
    : null;
  let activeMode = null;
  let stopEngine = null;
  let disposed = false;

  const apply = () => {
    if (disposed) return;
    let next = source?.getSnapshot?.() === 'highlight' ? 'highlight' : 'smooth';
    if (next === activeMode) return;
    if (stopEngine) {
      try { stopEngine(); } catch (error) { console.error('codex-style: reveal engine dispose failed', error); }
      stopEngine = null;
    }
    activeMode = null;
    if (next === 'highlight') {
      const stop = typeof mountBodyHighlightReveal === 'function'
        ? mountBodyHighlightReveal(bus)
        : null;
      if (typeof stop === 'function') {
        stopEngine = stop;
        activeMode = 'highlight';
      } else {
        next = 'smooth';
      }
    }
    if (next === 'smooth') {
      const stop = typeof mountBodySmoothing === 'function'
        ? mountBodySmoothing(bus)
        : null;
      if (typeof stop === 'function') {
        stopEngine = stop;
        activeMode = 'smooth';
      }
    }
    if (body) {
      if (activeMode) body.setAttribute(DSC_BODY_REVEAL_MODE_ATTR, activeMode);
      else if (typeof body.removeAttribute === 'function') body.removeAttribute(DSC_BODY_REVEAL_MODE_ATTR);
    }
  };

  const off = typeof source?.subscribe === 'function' ? source.subscribe(apply) : () => {};
  apply();
  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      off?.();
      if (stopEngine) {
        try { stopEngine(); } catch (error) { console.error('codex-style: reveal engine dispose failed', error); }
        stopEngine = null;
      }
      activeMode = null;
      if (body) {
        if (previousMode === null) {
          if (typeof body.removeAttribute === 'function') body.removeAttribute(DSC_BODY_REVEAL_MODE_ATTR);
        } else {
          body.setAttribute(DSC_BODY_REVEAL_MODE_ATTR, previousMode);
        }
      }
    }
  };
}
```

- [ ] **Step 8.2** 修改 `mountCodexBody(ctx)` 中原有的：

```js
  ctx.effect(() => mountBodySmoothing(bus), 'codex-style: streaming text smoothing');
```

替换为：

```js
  ctx.effect(() => {
    const revealMode = createStreamingRevealModeSource(ctx);
    const controller = mountStreamingRevealController(bus, revealMode);
    return () => {
      controller.dispose();
      revealMode.dispose();
    };
  }, 'codex-style: streaming text reveal');
```

- [ ] **Step 8.3** 保持 `mountCodexBody` 其余结构不变：仍只创建一次 `const bus = createMutationBus(document.body)`，仍按同一顺序挂载 `mountBodyExpansion`、`mountBodyThinkingHeader`、`mountBodyToolEntrance`、`mountBodyMessageFold`，并保留 `conversation.chat.node` 的 `turn-process` 注册。

#### Reason

- Controller 每次模式变化都以“先完整 dispose 旧引擎、再 install 新引擎”的顺序执行，从结构上保证 ON/OFF 互斥与资源释放。
- `mountCodexBody` 改用模式源后，配置表单 accepted 值变化可立即触发切换，无需刷新页面或重挂插件。
- 对缺少 `ctx.inject` 的旧/夹具环境，`createStreamingRevealModeSource` 安全返回 `'smooth'`，不会破坏既有 `mountCodexBody installs one body mutation observer`、`presentationFixture` 等测试。
- 将控制器设为 `mountCodexBody` effect 的 cleanup，插件卸载时恢复原 `data-dsc-stream-reveal` 属性的先前值，并停止当前引擎。

#### Risk

- **不能改成两个 `ctx.effect` 分别监听/挂载两套引擎**：会出现两个 MutationBus 订阅、两个 rAF、裁剪与高亮同时运行，违背性能合同。
- Controller 必须对 `body` 做 `getAttribute`/`removeAttribute` 存在性保护；`test-client.mjs` 的部分 Node 夹具只提供 `setAttribute`。
- 模式源在首次表单 `status: 'loading'` 时返回 `'smooth'`；若真实用户默认 `true`，表单 resolve 后会从 smooth 热切到 highlight。该短暂安全初始态不得导致历史重放；`mountBodyHighlightReveal` 首次 `syncRoots(true, true)` 将现有内容设为基线。
- 切换时若旧引擎 dispose 抛错，只记录错误并继续安装新引擎；不得让页面停在两套引擎都停止或重叠的状态。
- `source.getSnapshot()` 若是 `'highlight'` 但 `mountBodyHighlightReveal` 返回 `null`（能力缺失），Controller 必须回退安装 `mountBodySmoothing`，并最终在 body 写 `'smooth'`。

#### Verification

```powershell
npm run build
node --check src/body.js
$env:DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright'
$env:DSC_BROWSER_CHANNEL='chrome'
$env:DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
node --test scripts/test-body-smoothing.mjs
node --test --test-name-pattern="mountCodexBody installs one body mutation observer|header and body mount before inventory" scripts/test-client.mjs
```

预期：`scripts/test-body-smoothing.mjs` 全部通过（含新增纯高亮、热切换、减少动效与新会话基线测试，按环境无 skip）；`mountCodexBody` 仍只有一个 body MutationObserver；既有主体生命周期测试通过。

---

### Step 9

#### Target

- 文件：`README.md`、`CHANGELOG.md`
- 内容：用户可见说明、设置入口、默认值、动画语义与 OFF 回退、实现记录
- 范围说明：本步骤是 Phase A（设置 + 纯高亮揭示）的阶段性文档检查点；其余五项在 Step 16 追加，不重复写入。

#### Current Behavior

- `README.md` 的 Codex 正文效果条目描述“正文按顺序平滑揭示……随主模块启停，无独立开关”，与新增设置冲突。
- `CHANGELOG.md` 的 `Unreleased` 尚无流式揭示模式条目。

#### Change

- [ ] **Step 9.1** 将 `README.md` Codex 正文效果条目中关于正文揭示的旧描述替换为：

```markdown
- **Codex 正文效果（主模块内置）**：每轮顶部显示原有「已处理」耗时和分割线，展开箭头沿用悬停或键盘焦点时显示的交互；过程组保留原有文案，思考和工具详情可单独展开。成功完成的回合收起「已处理」时，过程自述随上下文、工具和思考一起隐藏，最终回答保留，展开后恢复。实时思考展开后随宿主即时显示，无正文遮罩。默认采用纯高亮揭示：新到文字立即占位，段落、标题和简单列表按字符淡入，不做逐帧裁剪和布局测量；代码块、引用和复杂列表采用整块淡入。可在「插件设置页 → 流式正文纯高亮揭示」关闭该模式，恢复原有的裁剪式逐字平滑、柔边遮罩与逐块揭示；开关即时生效并持久化，不会重放当前内容。启用减少动效时停用新增动效。随主模块启停。
```

- [ ] **Step 9.2** 在 `CHANGELOG.md` 的 `## Unreleased` 顶部加入：

```markdown
- 新增「流式正文纯高亮揭示」设置（默认开启，Host volatile 配置持久化）：开启时使用 CSS Custom Highlight 逐字淡入，正文立即占位且不进行裁剪/逐帧布局测量；关闭时恢复原裁剪式平滑。切换由互斥双引擎即时完成，OFF 移除高亮样式与注册表，其他插件 `CSS.highlights` 条目不受影响。
```

#### Reason

- README 现有“无独立开关”的表述会与真实 UI 矛盾，必须同步更新。
- CHANGELOG 记录新增配置、默认行为变化与兼容回退，便于发布和用户理解动画差异。

#### Risk

- 不改动 README 中其他功能说明、版本声明、安装/更新说明。
- 不修改 package 版本号，不移动 `Unreleased` 条目到已发布版本。

#### Verification

```powershell
Select-String -Path README.md -Pattern "流式正文纯高亮揭示"
Select-String -Path CHANGELOG.md -Pattern "流式正文纯高亮揭示"
```

预期：两文件各命中新增说明；diff 仅包含上述行及必要上下文。

---

### Step 10

#### Target

- 生成产物：`lib/client.js`、`lib/host.js`（仅由 `npm run build` 写入）
- Phase A 阶段的构建与回归检查点（完整最终验证与全部文档核对在 Step 17）

#### Current Behavior

- `lib/client.js`、`lib/host.js` 仍是修改前源文件的构建结果，不含新配置与揭示引擎。
- 尚未执行完整验证。

#### Change

- [ ] **Step 10.1** 运行 `npm run build` 重新生成 `lib/client.js`、`lib/host.js` 及相关 `lib/` 文件；不得手工编辑构建产物。
- [ ] **Step 10.2** 依次执行 targeted browser/node 测试与完整测试；记录实际 pass/fail/skip 与既有环境失败（如有）。
- [ ] **Step 10.3** 执行 `node --check`、`git diff --check`、`git status --short --branch`。
- [ ] **Step 10.4** 更新本文档 `## 4. Changed Files Tracking` 与 `## Execution Log`（见文末模板），记录每个 Step 的修改文件、改动、原因与验证结果。
- [ ] **Step 10.5** 若任何验证失败：修复并重跑；若需修改计划外文件或调整接口，先暂停并追加 `## Plan Adjustment`，等待批准后再继续。

#### Reason

- 本仓库测试夹具直接加载 `lib/client.js`（如 `archiveSettingsBrowser`、`loadClientExports`、`presentationFixture`）和 `lib/host.js`；不重新构建会导致测试落回旧代码，无法验证真实产物。
- 需要把源码改动、生成产物、测试和文档一并留证，确保最终结果可审查、可回退。

#### Risk

- 完整测试可能受本机缺少 Edge、ASAR 版本差异或既有测试基线影响；不得把环境跳过/既有失败当作新增通过，也不得为让测试通过而修改无关产品行为。
- 构建会重写 `lib/` 中其他文件（如 `lib/host.js`、`lib/behavior.js` 等由 build 固定复制的内容）；需确认 diff 只包含本计划应有的变化，若出现非预期生成差异须先调查。

#### Verification

```powershell
npm run build
node --check src/host.mjs
node --check src/notifications.js
node --check src/body.js
node --check scripts/test-host-signatures.mjs
node --check scripts/test-client.mjs
node --check scripts/test-body-smoothing.mjs
node --test scripts/test-host-signatures.mjs
```

然后运行目标浏览器测试（使用本机 DSH/Playwright 环境）：

```powershell
$env:DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright'
$env:DSC_BROWSER_CHANNEL='chrome'
$env:DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
node --test scripts/test-body-smoothing.mjs
node --test --test-name-pattern="streaming highlight reveal setting|notifications settings uses|notification retention selector|archived settings registers only the bundle config page|mountCodexBody installs one body mutation observer|header and body mount before inventory" scripts/test-client.mjs
```

最后运行完整测试并保存结果：

```powershell
node --env-file=.investigation/local-render.env --run test
```

预期：

- `npm run build` 成功并输出 `Built @anthony/dsh-codex-style@...`。
- `scripts/test-host-signatures.mjs` 全部通过。
- `scripts/test-body-smoothing.mjs` 在具备 Chromium/Playwright 时所有新增与既有测试实际执行并通过；无新增 skip。
- `test-client.mjs` 新增设置页测试及既有设置/生命周期测试通过；`mountCodexBody` 仍只创建一个 body MutationObserver。
- 完整测试结果如实记录；不得存在由本次改动引入的新失败。

---

### Step 11

#### Target

- 文件：`src/body.js`、`scripts/test-body-smoothing.mjs`
- 新增：`createBodyFrameScheduler()`、`dscBodyTextIndex()`；修改 `dscBodyCharRect()`、`mountBodySmoothing()`、`mountBodyHighlightReveal()`、`mountStreamingRevealController()`、`mountCodexBody()`
- 共享帧调度与 OFF 裁剪引擎增量几何/慢帧降级

#### Current Behavior

- 没有共享帧调度器；`mountBodySmoothing` 在 `schedule()` 中直接 `requestAnimationFrame(step)`，并在 `step` 内混合读取几何与写入裁剪样式。
- `dscBodyCharRect(element, index)` 每次调用都新建 `TreeWalker` 从单元开头走到光标；同一宿主 mutation 批次的多个揭示帧重复构建相同文本节点索引。
- OFF 裁剪引擎已有最低揭示速率、积压排空和 144Hz 预算，但没有连续慢帧后的降级窗口。
- `mountBodyHighlightReveal` / `mountStreamingRevealController` 在 Step 7/8 中自行调度或只传 bus，不接收共享帧调度器。

#### Change

- [ ] **TDD 顺序：** 先加入本步骤末尾的测试并运行对应命令确认失败（红），再按下述实现执行；实现完成后重跑同一测试确认转绿。
- [ ] **Step 11.1** 在 `src/body.js`、Step 3 常量之后加入共享帧调度器：

```js
function createBodyFrameScheduler() {
  const tasks = new Map();
  let frame = 0;
  let nextId = 0;
  let disposed = false;
  const flush = timestamp => {
    frame = 0;
    if (disposed) return;
    const batch = [...tasks.values()];
    tasks.clear();
    for (const task of batch) {
      if (disposed) return;
      try { task.read?.(timestamp); } catch (error) { console.error('codex-style: frame read failed', error); }
    }
    for (const task of batch) {
      if (disposed) return;
      try { task.write?.(timestamp); } catch (error) { console.error('codex-style: frame write failed', error); }
    }
  };
  const schedule = () => {
    if (disposed || frame || tasks.size === 0) return;
    frame = requestAnimationFrame(flush);
  };
  return {
    request(task) {
      if (disposed) return () => {};
      const token = ++nextId;
      tasks.set(token, task);
      schedule();
      return () => {
        tasks.delete(token);
        if (!tasks.size && frame) { cancelAnimationFrame(frame); frame = 0; }
      };
    },
    dispose() {
      disposed = true;
      tasks.clear();
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
    }
  };
}
```

- [ ] **Step 11.2** 将 `dscBodyCharRect` 改为可选缓存索引，并新增 `dscBodyTextIndex`（替换原 `src/body.js:295-317` 的实现）：

```js
function dscBodyTextIndex(element, cache = null) {
  const existing = cache?.get(element);
  if (existing) return existing;
  const nodes = [];
  let total = 0;
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.length) continue;
    nodes.push({ node, start: total, length: node.length });
    total += node.length;
  }
  const entry = { nodes, total };
  cache?.set(element, entry);
  return entry;
}

function dscBodyCharRect(element, index, cache = null) {
  const entry = dscBodyTextIndex(element, cache);
  const remain = Math.max(0, Math.floor(index));
  if (remain >= entry.total) return null;
  let low = 0;
  let high = entry.nodes.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const item = entry.nodes[mid];
    if (remain < item.start) {
      high = mid - 1;
    } else if (remain >= item.start + item.length) {
      low = mid + 1;
    } else {
      const range = document.createRange();
      try {
        range.setStart(item.node, remain - item.start);
        range.setEnd(item.node, remain - item.start + 1);
      } catch {
        return null;
      }
      for (const rect of range.getClientRects()) {
        if (rect.width > 0.2 && rect.height > 0.2) return rect;
      }
      return null;
    }
  }
  return null;
}
```

- [ ] **Step 11.3** 修改 `mountBodySmoothing(bus, scheduler = null)`：

  1. 在 `mountBodySmoothing` 内 state 定义附近加入：

```js
  const textIndexCache = new Map();
  let lastStepAt = 0;
  let slowFrames = 0;
  let degradeUntil = 0;
```

  2. 给 `paintClipUnit` 内两处 `dscBodyCharRect` 调用追加第三个参数 `textIndexCache`，保持原有赋值位置/条件结构不变，分别改为：

```js
    let rect = dscBodyCharRect(unit.el, index, textIndexCache);
    if (index >= 0) rect = dscBodyCharRect(unit.el, index, textIndexCache);
```

  3. `onRecords(records)` 开头（`if (disposed) return;` 之后）加入：

```js
    textIndexCache.clear();
```

  4. 将原有 `schedule()`（`if (frame || disposed) return; frame = requestAnimationFrame(step);`）替换为：

```js
  let cancelFrame = null;
  function unschedule() {
    cancelFrame?.();
    cancelFrame = null;
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
  }
  function schedule() {
    if (cancelFrame || disposed) return;
    if (scheduler) {
      cancelFrame = scheduler.request({
        write: now => {
          cancelFrame = null;
          step(now);
        }
      });
    } else {
      frame = requestAnimationFrame(now => {
        frame = 0;
        cancelFrame = null;
        step(now);
      });
      cancelFrame = () => { cancelAnimationFrame(frame); frame = 0; };
    }
  }
```

  5. `suspend`、`onReduce` 与 cleanup 中所有原有 `cancelAnimationFrame(frame)` 取消位置（含 `if (frame) { cancelAnimationFrame(frame); frame = 0; }` 与无花括号的 `if (frame) cancelAnimationFrame(frame);`）全部替换为 `unschedule();`，随后按需清零 `frame`；`suspend`/`onReduce` 中同时重置 `lastStepAt = 0; slowFrames = 0; degradeUntil = 0;`。
  6. 在 `step(now)` 完成 `disposed`/`isReduced()`/`isHidden()` 检查以及 `if (!states.size) return;` 之后、`if (now + 0.5 < nextFrameAt)` 帧预算判断之前加入慢帧采样：

```js
    const stepGap = lastStepAt ? now - lastStepAt : 0;
    lastStepAt = now;
    if (stepGap > DSC_BODY_HIGHLIGHT.slowFrameMs && stepGap < 1000) {
      slowFrames += 1;
      if (slowFrames >= DSC_BODY_HIGHLIGHT.slowFrameRun) {
        slowFrames = 0;
        degradeUntil = now + DSC_BODY_HIGHLIGHT.yieldMs;
      }
    } else if (stepGap < 1000) {
      slowFrames = 0;
    }
```

  7. 在 `advance(state, now)` 计算完 `rate`（含 finishing 分支）之后加入降级加速：

```js
    if (now < degradeUntil) rate = Math.max(rate, DSC_BODY_SMOOTH.finishCps);
```

  8. 保留已有的增量写入门槛，不得在重构中退化为每帧无条件写样式：`paintClipUnit` 仍以 `state.paintKey`（`index:cursor:total:atEnd`）避免同字符重复测量；`applyClip` 仅在 `state.clipValue !== value` 时写 `max-height`（同一行内光标推进不会改变裁剪高度）；`paintMask` 的局部 `set` 仍仅写变化值；`paintKey = null` 会清空 `state.inlineBounds`，`onGeometry`/`refreshUnits` 仍使布局缓存失效并重新测量。新增的 `textIndexCache` 只消除重复 `TreeWalker`，不改变这些失效路径。

- [ ] **Step 11.4** 让高亮引擎与控制器接入同一调度器：

  1. `mountBodyHighlightReveal(bus, scheduler = null)` 增加第二参数；在 `frame` 旁增加 `let cancelFrame = null;`，并把原 `schedule()` 替换为：

```js
  function unschedule() {
    cancelFrame?.();
    cancelFrame = null;
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
  }
  function schedule() {
    if (cancelFrame || disposed || isHidden() || isReduced() || !hasRuns()) return;
    if (scheduler) {
      cancelFrame = scheduler.request({
        write: now => {
          cancelFrame = null;
          paint(now);
        }
      });
    } else {
      frame = requestAnimationFrame(now => {
        frame = 0;
        cancelFrame = null;
        paint(now);
      });
      cancelFrame = () => { cancelAnimationFrame(frame); frame = 0; };
    }
  }
```

  2. 高亮引擎 `onSuspend`、`onReduce` 与 cleanup 中的 `if (frame) cancelAnimationFrame(frame); frame = 0;` 全部替换为 `unschedule();`。
  3. `mountStreamingRevealController(bus, source, scheduler = null)` 增加第三参数，并把：

```js
      const stop = typeof mountBodyHighlightReveal === 'function'
        ? mountBodyHighlightReveal(bus)
        : null;
```

改为：

```js
      const stop = typeof mountBodyHighlightReveal === 'function'
        ? mountBodyHighlightReveal(bus, scheduler)
        : null;
```

  4. 同处裁剪引擎改用 `mountBodySmoothing(bus, scheduler)`。
  5. `mountCodexBody` 中创建单一调度器并传给 Controller：

```js
  const frameScheduler = createBodyFrameScheduler();
  ctx.effect(() => () => frameScheduler.dispose(), 'codex-style: body frame scheduler');
  ctx.effect(() => {
    const revealMode = createStreamingRevealModeSource(ctx);
    const controller = mountStreamingRevealController(bus, revealMode, frameScheduler);
    return () => {
      controller.dispose();
      revealMode.dispose();
    };
  }, 'codex-style: streaming text reveal');
```

- [ ] **Step 11.5** 在 `scripts/test-body-smoothing.mjs` 追加两个测试：

```js
test('shared frame scheduler runs reads before writes, cancels, and isolates errors', { skip }, async t => {
  const { page, errors } = await fixture(t);
  const order = await page.evaluate(async () => {
    const scheduler = createBodyFrameScheduler();
    const order = [];
    const cancel = scheduler.request({
      read() { order.push('a:read'); },
      write() { order.push('a:write'); }
    });
    scheduler.request({
      read() { order.push('b:read'); throw new Error('fixture read failure'); },
      write() { order.push('b:write'); }
    });
    const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await nextFrame();
    cancel();
    scheduler.request({
      read() { order.push('c:read'); },
      write() { order.push('c:write'); }
    });
    await nextFrame();
    scheduler.dispose();
    return order;
  });
  assert.deepEqual(order, ['a:read', 'b:read', 'a:write', 'b:write', 'c:read', 'c:write']);
  assert.deepEqual(errors, []);
});

test('clip reveal caches the text-node index across frames of one mutation batch', { skip }, async t => {
  const { page, errors } = await fixture(t);
  const result = await page.evaluate(() => {
    let walkers = 0;
    const original = document.createTreeWalker.bind(document);
    document.createTreeWalker = (...args) => { walkers += 1; return original(...args); };
    try {
      const paragraph = document.createElement('p');
      paragraph.textContent = '缓存文本'.repeat(200);
      current.wrapper.appendChild(paragraph);
      const cache = new Map();
      const before = walkers;
      dscBodyCharRect(paragraph, 10, cache);
      dscBodyCharRect(paragraph, 30, cache);
      dscBodyCharRect(paragraph, 50, cache);
      return walkers - before;
    } finally {
      document.createTreeWalker = original;
    }
  });
  assert.equal(result, 1, 'one mutation should build the text index at most once');
  assert.deepEqual(errors, []);
});
```

#### Reason

- 一个共享帧调度器保证同一帧内所有任务的读取先于写入，降低跨模块强制同步布局；每个任务可取消且错误隔离，不会一个任务失败拖垮所有揭示/测量。
- 文本节点索引缓存把 OFF 裁剪引擎每帧的 O(文本节点数) `TreeWalker` 查找降为每次宿主 mutation 一次构建 + 后续 O(log n) 查找，减少流式期间脚本成本而不改变 Range 光标测量语义。
- 连续慢帧窗口把过载状态变为明确、可测试的降级（加速排空），并与高亮引擎的慢帧让步保持同类策略。
- 高亮引擎继续在调度器的 `write` 任务内执行 `colors.publish`（内部先读后写）与高亮范围更新；聊天行跳过等 read/write 任务将在后续步骤共享同一调度器。

#### Risk

- 修改裁剪引擎调度必须保持 144Hz 预算、idle 停帧、隐藏/减少动效释放与 `wakeTimer` 语义；不能把 `frame` 既当 rAF id 又当调度 token 造成取消错误。
- `textIndexCache.clear()` 每批 mutation 清空一次；若 host 在高频批量中不断产生 DOM mutation，缓存仍会重建，因此它只减少“一批 mutation 内多帧揭示”的 TreeWalker 次数，不消除每个 mutation 自身的成本。
- 慢帧降级改变过载时的揭示速度；需确认正常帧不触发降级（`gap < 1000` 且 <=50ms 时 slowFrames 清零），且不改变 `prefers-reduced-motion`。
- `createBodyFrameScheduler` 是每个 `mountCodexBody` 实例独立创建，不是全局单例；不得暴露全局 `requestAnimationFrame` 补丁。
- 为保持 OFF 裁剪揭示的可感知时序等价，Step 11 保留 `mountBodySmoothing` 的 `advance`/`paintClipUnit` 内部原有读-写顺序，并把它作为一个 `write` 任务接入调度器（跨任务仍保证 row-skip 的 read 先于所有 write）；不得为了追求字面“全在 read 阶段”而在没有时间戳等价测试时重排平滑游标。补充方案 P3 也要求不得改变原时间戳输出。
- 补充方案指出 `:has()` 失效放大可能主导实测；Step 11 的验证除调度器/索引单测外，应按 §2.4 记录当前 `:has()` 基线，不把本步收益夸大为整体长会话性能结论。

#### Verification

```powershell
node --check src/body.js
$env:DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright'
$env:DSC_BROWSER_CHANNEL='chrome'
node --test --test-name-pattern="shared frame scheduler|clip reveal caches the text-node index|sustained reveal measures|an idle stream stops" scripts/test-body-smoothing.mjs
```

预期：新增调度器/索引测试与既有裁剪平滑核心测试全部 PASS；无新增 page error。

---

### Step 12

#### Target

- 文件：`src/body.js`、`src/body.css`、`scripts/test-body-smoothing.mjs`
- 新增：`mountChatRowSkip(bus, scheduler)`、聊天行高度 LRU、`BODY_MUTATION_ATTRIBUTES` 增加 `data-turn-process-hidden`
- 修改：`mountCodexBody` 注册 `mountChatRowSkip` effect

#### Current Behavior

- 宿主聊天行 `[data-chat-flow-kind]` 全部保持布局；本地没有行高缓存、没有 `content-visibility` 规则，也没有宽度稳定后的重排机制。
- `BODY_MUTATION_ATTRIBUTES` 不包含 `data-turn-process-hidden`，折叠过程行隐藏状态变化不会被共享 bus 投递。
- 已有 `createMutationBus` 已观察 `body` 子树与 `data-streaming`、`hidden`、`data-chat-flow-kind` 等属性；可直接复用，不新增全局观察器。

#### Change

- [ ] **TDD 顺序：** 先加入 Step 12.5 的行跳过浏览器测试并确认因缺少 `mountChatRowSkip` / 标记而失败（红），再实现 12.1–12.4；最后重跑至绿。
- [ ] **Step 12.1** 在 `src/body.js` 的 `BODY_MUTATION_ATTRIBUTES` 中加入 `'data-turn-process-hidden'`。
- [ ] **Step 12.2** 在 `src/body.js`（Step 11 的调度器之后、`mountBodySmoothing` 之前或之后均可）加入以下完整实现：

```js
const DSC_CHAT_ROW_SELECTOR = '[data-chat-flow-kind]';
const DSC_CHAT_ROW_LAID_OUT = 'data-dsc-chat-laid-out';
const DSC_CHAT_ROW_HEIGHT_ATTR = 'data-dsc-chat-row-height';
const DSC_CHAT_ROW_EXCLUDED_KINDS = new Set(['user', 'steering', 'turn-tail']);
const DSC_CHAT_ROW_CACHE_LIMIT = 4096;
const DSC_CHAT_ROW_WIDTH_SETTLE_MS = 140;

function dscChatRowKey(row) {
  const node = row.getAttribute('data-chat-node-key');
  if (!node) return null;
  return node + '|' + (row.getAttribute('data-chat-flow-kind') || '') + '|' +
    (row.getAttribute('data-chat-group-part') || '');
}

function dscChatRowHeightCache(limit = DSC_CHAT_ROW_CACHE_LIMIT) {
  const values = new Map();
  return {
    get(key) {
      const height = values.get(key);
      if (height === undefined) return undefined;
      values.delete(key);
      values.set(key, height);
      return height;
    },
    set(key, height) {
      if (!Number.isFinite(height) || height <= 0) return;
      values.delete(key);
      values.set(key, height);
      while (values.size > limit) values.delete(values.keys().next().value);
    },
    clear() { values.clear(); },
    get size() { return values.size; }
  };
}

function dscChatRowEligible(row) {
  if (!row?.isConnected) return false;
  if (DSC_CHAT_ROW_EXCLUDED_KINDS.has(row.getAttribute('data-chat-flow-kind'))) return false;
  if (row.closest('[hidden], [data-turn-process-hidden]')) return false;
  if (row.querySelector('[hidden], [data-turn-process-hidden], [data-streaming]')) return false;
  if (row.parentElement?.closest(DSC_CHAT_ROW_SELECTOR)) return false;
  if (row.contains(document.activeElement)) return false;
  if (row.querySelector('[role="tooltip"]')) return false;
  return true;
}

function mountChatRowSkip(bus, scheduler = null) {
  if (typeof MutationObserver !== 'function') return () => {};
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const heights = dscChatRowHeightCache();
  const waiting = new Set();
  let scroller = null;
  let resize = null;
  let lastWidth = 0;
  let lastFontSignature = '';
  let settleTimer = 0;
  let cancelMeasure = null;
  let disposed = false;
  const frames = scheduler ?? {
    request(task) {
      const id = requestAnimationFrame(() => {
        task.read?.();
        task.write?.();
      });
      return () => cancelAnimationFrame(id);
    }
  };

  const unmark = row => {
    row.removeAttribute(DSC_CHAT_ROW_LAID_OUT);
    row.removeAttribute(DSC_CHAT_ROW_HEIGHT_ATTR);
    row.style.removeProperty('contain-intrinsic-size');
  };

  const applyCached = row => {
    const key = dscChatRowKey(row);
    const height = key ? heights.get(key) : undefined;
    if (height === undefined) return false;
    row.style.setProperty('contain-intrinsic-size', `auto ${height}px`);
    row.setAttribute(DSC_CHAT_ROW_HEIGHT_ATTR, String(height));
    row.setAttribute(DSC_CHAT_ROW_LAID_OUT, '');
    return true;
  };

  const queueRow = (row, cachedBeforeLayout) => {
    if (!row || row.nodeType !== 1 || !row.matches?.(DSC_CHAT_ROW_SELECTOR)) return;
    if (!dscChatRowEligible(row)) {
      unmark(row);
      return;
    }
    if (cachedBeforeLayout && applyCached(row)) return;
    if (!row.hasAttribute(DSC_CHAT_ROW_LAID_OUT)) waiting.add(row);
  };

  const requestMeasure = () => {
    if (cancelMeasure || waiting.size === 0 || disposed) return;
    const batch = [...waiting];
    waiting.clear();
    const measured = [];
    cancelMeasure = frames.request({
      read() {
        for (const row of batch) {
          if (!dscChatRowEligible(row)) continue;
          const height = row.getBoundingClientRect().height;
          if (height > 0) measured.push({ row, height: Math.round(height * 100) / 100 });
        }
      },
      write() {
        cancelMeasure = null;
        for (const { row, height } of measured) {
          if (!dscChatRowEligible(row)) continue;
          const key = dscChatRowKey(row);
          if (key) heights.set(key, height);
          row.style.setProperty('contain-intrinsic-size', `auto ${height}px`);
          row.setAttribute(DSC_CHAT_ROW_HEIGHT_ATTR, String(height));
          row.setAttribute(DSC_CHAT_ROW_LAID_OUT, '');
        }
        requestMeasure();
      }
    });
  };

  const disconnectWidth = () => {
    resize?.disconnect();
    resize = null;
    scroller = null;
    lastWidth = 0;
    lastFontSignature = '';
  };

  const layoutFontSignature = () => {
    const style = scroller && typeof getComputedStyle === 'function' ? getComputedStyle(scroller) : null;
    const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
    return (style?.fontSize || '') + '|' + dpr;
  };

  const scheduleRelay = () => {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      settleTimer = 0;
      if (!disposed) relayAll();
    }, DSC_CHAT_ROW_WIDTH_SETTLE_MS);
  };

  const relayAll = () => {
    heights.clear();
    for (const row of document.querySelectorAll(DSC_CHAT_ROW_SELECTOR)) {
      unmark(row);
      if (dscChatRowEligible(row)) waiting.add(row);
    }
    requestMeasure();
  };

  const followScroller = () => {
    const next = document.querySelector('[data-conversation-scroll]');
    if (next === scroller) return;
    disconnectWidth();
    scroller = next;
    if (!next || typeof ResizeObserver !== 'function') return;
    lastWidth = next.getBoundingClientRect?.().width || next.clientWidth || 0;
    lastFontSignature = layoutFontSignature();
    resize = new ResizeObserver(entries => {
      if (disposed) return;
      const width = entries[entries.length - 1]?.contentRect?.width ?? 0;
      if (!(width > 0)) return;
      const fontSignature = layoutFontSignature();
      const widthChanged = lastWidth > 0 && Math.abs(width - lastWidth) >= 0.5;
      const fontChanged = fontSignature !== lastFontSignature;
      lastWidth = width;
      lastFontSignature = fontSignature;
      if (widthChanged || fontChanged) scheduleRelay();
    });
    resize.observe(next);
  };

  const scanAll = () => {
    for (const row of document.querySelectorAll(DSC_CHAT_ROW_SELECTOR)) {
      if (!dscChatRowEligible(row)) {
        unmark(row);
        continue;
      }
      if (!applyCached(row) && !row.hasAttribute(DSC_CHAT_ROW_LAID_OUT)) waiting.add(row);
    }
    requestMeasure();
  };

  const onRecords = records => {
    if (disposed) return;
    let scrollerChanged = false;
    for (const record of records) {
      const target = record.target;
      if (record.type === 'childList') {
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches?.(DSC_CHAT_ROW_SELECTOR)) queueRow(node, true);
          for (const row of node.querySelectorAll?.(DSC_CHAT_ROW_SELECTOR) ?? []) queueRow(row, true);
          if (node.matches?.('[data-conversation-scroll]') || node.querySelector?.('[data-conversation-scroll]')) scrollerChanged = true;
        }
        for (const node of record.removedNodes) {
          if (node.nodeType === 1 && (node.matches?.('[data-conversation-scroll]') || node.querySelector?.('[data-conversation-scroll]'))) scrollerChanged = true;
        }
        const targetRow = (target.nodeType === 1 ? target : target.parentElement)?.closest?.(DSC_CHAT_ROW_SELECTOR);
        if (targetRow) {
          unmark(targetRow);
          if (dscChatRowEligible(targetRow)) waiting.add(targetRow);
        }
      } else if (record.type === 'attributes') {
        if (record.attributeName !== 'hidden'
            && record.attributeName !== 'data-streaming'
            && record.attributeName !== 'data-turn-process-hidden'
            && record.attributeName !== 'data-chat-flow-kind') continue;
        const rows = [];
        if (target.matches?.(DSC_CHAT_ROW_SELECTOR)) rows.push(target);
        for (const row of target.querySelectorAll?.(DSC_CHAT_ROW_SELECTOR) ?? []) rows.push(row);
        const outer = target.closest?.(DSC_CHAT_ROW_SELECTOR);
        if (outer) rows.push(outer);
        for (const row of rows) {
          unmark(row);
          if (dscChatRowEligible(row)) waiting.add(row);
        }
      }
    }
    if (scrollerChanged) followScroller();
    requestMeasure();
  };

  const onSuspend = () => {
    cancelMeasure?.();
    cancelMeasure = null;
  };
  const onResume = () => {
    followScroller();
    scanAll();
  };

  const onWindowResize = () => {
    if (disposed || !scroller) return;
    const width = scroller.getBoundingClientRect?.().width || 0;
    const fontSignature = layoutFontSignature();
    const widthChanged = lastWidth > 0 && Math.abs(width - lastWidth) >= 0.5;
    const fontChanged = fontSignature !== lastFontSignature;
    if (widthChanged) lastWidth = width;
    if (fontChanged) lastFontSignature = fontSignature;
    if (widthChanged || fontChanged) scheduleRelay();
  };
  globalThis.addEventListener?.('resize', onWindowResize, { passive: true });

  const offBus = ownBus.subscribe({
    types: ['childList', 'attributes'],
    attributes: ['hidden', 'data-streaming', 'data-turn-process-hidden', 'data-chat-flow-kind'],
    onRecords,
    onSuspend,
    onResume
  });
  followScroller();
  scanAll();

  return () => {
    disposed = true;
    offBus();
    if (!bus) ownBus.dispose();
    globalThis.removeEventListener?.('resize', onWindowResize);
    cancelMeasure?.();
    cancelMeasure = null;
    clearTimeout(settleTimer);
    settleTimer = 0;
    disconnectWidth();
    for (const row of document.querySelectorAll(DSC_CHAT_ROW_SELECTOR)) unmark(row);
    waiting.clear();
    heights.clear();
  };
}
```

- [ ] **Step 12.3** 在 `src/body.css` 末尾（或聊天正文样式区域）增加：

```css
/* 只跳过已完成真实布局的离屏行；未标记、流式、折叠和活动行仍按正常流布局。 */
body[data-dsc-codex-body] [data-chat-flow-kind][data-dsc-chat-laid-out] {
  content-visibility: auto;
}
```

- [ ] **Step 12.4** 在 `mountCodexBody(ctx)` 中、`mountBodyMessageFold(bus)` effect 附近增加：

```js
  ctx.effect(() => mountChatRowSkip(bus, frameScheduler), 'codex-style: chat offscreen row skip');
```

- [ ] **Step 12.5** 在 `scripts/test-body-smoothing.mjs` 追加行跳过浏览器测试（fixture 已加载 `body.css` 与 `src/body.js`）：

```js
test('chat row skipping caches measured heights, preserves exclusions, and relays after width settle', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    stop();
    window.rowScheduler = createBodyFrameScheduler();
    window.rowStop = mountChatRowSkip(undefined, window.rowScheduler);
    const scroller = document.querySelector('[data-conversation-scroll]');
    const host = document.createElement('div');
    host.id = 'row-host';
    host.style.width = '440px';
    scroller.insertBefore(host, scroller.firstChild);
    const makeRow = (key, kind = 'assistant-step', options = {}) => {
      const row = document.createElement('div');
      row.setAttribute('data-chat-flow-kind', kind);
      row.setAttribute('data-chat-node-key', key);
      row.style.height = (options.height || 40) + 'px';
      if (options.streaming) {
        const stream = document.createElement('div');
        stream.setAttribute('data-streaming', '');
        row.appendChild(stream);
      }
      if (options.hidden) row.setAttribute('hidden', '');
      host.appendChild(row);
      return row;
    };
    window.rowFixtures = {
      answer: makeRow('answer', 'assistant-step', { height: 44 }),
      user: makeRow('user', 'user', { height: 48 }),
      streaming: makeRow('streaming', 'assistant-step', { streaming: true, height: 52 }),
      hidden: makeRow('hidden', 'assistant-step', { hidden: true, height: 56 }),
      outer: makeRow('outer', 'turn-process', { height: 60 })
    };
    const nested = makeRow('nested', 'assistant-step', { height: 40 });
    window.rowFixtures.outer.appendChild(nested);
    window.rowFixtures.nested = nested;
  });
  await page.waitForFunction(() => window.rowFixtures.answer.hasAttribute('data-dsc-chat-laid-out'), null, { timeout: 2000 });
  const initial = await page.evaluate(() => {
    const f = window.rowFixtures;
    return {
      answerMarked: f.answer.hasAttribute('data-dsc-chat-laid-out'),
      answerIntrinsic: f.answer.style.getPropertyValue('contain-intrinsic-size'),
      answerVisibility: getComputedStyle(f.answer).contentVisibility,
      userMarked: f.user.hasAttribute('data-dsc-chat-laid-out'),
      streamingMarked: f.streaming.hasAttribute('data-dsc-chat-laid-out'),
      hiddenMarked: f.hidden.hasAttribute('data-dsc-chat-laid-out'),
      nestedMarked: f.nested.hasAttribute('data-dsc-chat-laid-out')
    };
  });
  assert.equal(initial.answerMarked, true);
  assert.equal(initial.answerIntrinsic, 'auto 44px');
  assert.equal(initial.answerVisibility, 'auto');
  assert.equal(initial.userMarked, false);
  assert.equal(initial.streamingMarked, false);
  assert.equal(initial.hiddenMarked, false);
  assert.equal(initial.nestedMarked, false);

  await page.evaluate(() => {
    const f = window.rowFixtures;
    f.answer.remove();
    const replacement = document.createElement('div');
    replacement.setAttribute('data-chat-flow-kind', 'assistant-step');
    replacement.setAttribute('data-chat-node-key', 'answer');
    replacement.style.height = '44px';
    f.answer = replacement;
    document.getElementById('row-host').prepend(replacement);
  });
  await page.waitForFunction(() => window.rowFixtures.answer.hasAttribute('data-dsc-chat-laid-out'));
  assert.equal(await page.evaluate(() => window.rowFixtures.answer.style.getPropertyValue('contain-intrinsic-size')), 'auto 44px');

  await page.evaluate(() => {
    const f = window.rowFixtures;
    f.answer.style.height = '60px';
    document.querySelector('[data-conversation-scroll]').style.width = '300px';
  });
  await page.waitForFunction(() => window.rowFixtures.answer.getAttribute('data-dsc-chat-row-height') === '60', null, { timeout: 2000 });
  await page.evaluate(() => window.rowStop());
  assert.deepEqual(await page.evaluate(() => ({
    marked: document.querySelectorAll('[data-dsc-chat-laid-out]').length,
    intrinsic: window.rowFixtures.answer.style.getPropertyValue('contain-intrinsic-size')
  })), { marked: 0, intrinsic: '' });
  assert.deepEqual(errors, []);
});
```

#### Reason

- 宿主 React 聊天行不能由插件卸载；`content-visibility:auto` + 精确 `contain-intrinsic-size` 是唯一不破坏 React reconciliation、焦点、选区和 IME 的行级布局/绘制跳过方案。
- 只有真实布局完成后的行才标记，避免用估算高度造成滚动条跳动；高度缓存 4096 LRU 使切回已看过的会话可在首帧前写入真实高度。
- 宽度变化会改变换行高度；等 140ms 宽度稳定后再清空缓存重排，避免侧栏动画期间每帧全量布局。
- 流式行、用户行、隐藏/折叠内容、嵌套行、焦点/活动行与 tooltip 行保持未标记，保护正文平滑、消息折叠、焦点与浮层测量。

#### Risk

- `content-visibility` 会引入布局/绘制 containment；必须确认不会裁剪宿主行内浮层（当前菜单/提示多 portal 到 body）或破坏 `:has(:focus-visible)`；不满足时进一步增加排除条件。
- 高度缓存依赖 `data-chat-node-key`；若宿主改为没有该键或键不稳定的行，跳过缓存与标记，不按估算值硬跳。
- 宽度变化依赖 `ResizeObserver` 观察当前 `[data-conversation-scroll]`；会话切换/replace 需重新 `followScroller`，否则会监听旧节点。
- `dscChatRowEligible` 内部会查询 `[hidden]` 等后代；调用频率被限制在行新增/属性变化/测量阶段，不能挪到每帧或每文本 token。
- 该优化只降低离屏行布局/绘制，不减少 DOM/React 节点数和内存；不得改写文案或声称已经实现虚拟化。
- 补充方案 §8 在其“零界面变化”独立约束下不采用宿主聊天行 `content-visibility`；本步骤来自用户六项第 2 项与原始方案 §4.2 的明确确认，仍保留但必须独立可关闭并按 §2.4 的 HOLD 条件验收：焦点、选区、页内查找、滚动锚定或 tooltip 任一回归即暂停/回退该步。
- 本步骤新增的 CSS 不得改写成 `body:has(...)` 或任何新 `:has()`；只增加 `[data-chat-flow-kind][data-dsc-chat-laid-out]` 简单属性/类选择器，避免加剧补充方案 P0/P1 的样式失效问题。

#### Verification

```powershell
node --check src/body.js
$env:DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright'
$env:DSC_BROWSER_CHANNEL='chrome'
node --test --test-name-pattern="chat row skipping|mountCodexBody installs one body mutation observer|runtime mutation bus" scripts/test-body-smoothing.mjs scripts/test-client.mjs
```

预期：新增行跳过测试 PASS；既有正文平滑与 body MutationBus 测试 PASS；`mountCodexBody` 仍只创建一个 MutationObserver。

---

### Step 13

#### Target

- 文件：`src/client.js`、`src/style.css`、`scripts/test-sidebar-recents.mjs`、`scripts/test-client.mjs`
- 新增：`createSidebarProjectionCache()`；修改 `makeWorkspaceTree` 的成员索引/行/排序派生；增加树行 CSS 跳过

#### Current Behavior

- `WorkspaceTree` 中 `memberships`、`ordered`、`projectMembers`、`activeProjectOrders` 等每次相关快照变化都重新构建/排序；行对象每次展开 `{ ...session, ... }` 新建。
- `.dsc-thread` / `.dsc-project` 固定高 30px，但没有 `content-visibility` 规则；平铺/搜索/置顶/展开项目可渲染大量行。
- 不改变现有 `SessionRowStatus` 单行状态订阅、ProjectFold 折叠卸载、拖拽/菜单/搜索逻辑。

#### Change

- [ ] **TDD 顺序：** 先加入 Step 13.4 的纯数据缓存测试与 Step 13.5 的 CSS 断言并确认失败（红），再实现 13.1–13.3；最后重跑至绿。
- [ ] **Step 13.1** 在 `src/client.js` 的 `makeWorkspaceTree` 之前加入增量投影缓存（完整代码）：

```js
function createSidebarProjectionCache() {
  let membershipKey = null;
  let memberships = new Map();
  const rowKeys = new Map();
  const rows = new Map();
  const orderKeys = new Map();
  const orders = new Map();
  return {
    memberships(workspaces) {
      const key = workspaces.map(workspace => [
        workspace.workspaceId,
        workspace.title || '',
        workspace.path || '',
        workspace.sessionIds.join(',')
      ].join('\u0001')).join('\u0002');
      if (key === membershipKey) return memberships;
      membershipKey = key;
      const next = new Map();
      for (const workspace of workspaces) {
        for (const id of new Set(workspace.sessionIds)) {
          if (!next.has(id)) next.set(id, []);
          next.get(id).push(workspace);
        }
      }
      memberships = next;
      return memberships;
    },
    row(session, workspaceId) {
      const id = session.id;
      const title = session.title || session.displayTitle;
      const signature = [
        title ?? '',
        session.updatedAt ?? '',
        workspaceId ?? '',
        session.origin ?? '',
        session.blank ? '1' : '0',
        session.running ? '1' : '0',
        session.status ?? ''
      ].join('\u0000');
      const cacheKey = id + '\u0000' + (workspaceId ?? '');
      if (rowKeys.get(cacheKey) === signature) return rows.get(cacheKey);
      const row = {
        ...session,
        sessionId: id,
        title,
        workspaceId,
        updatedAtNumber: sessionUpdatedAt(session)
      };
      rowKeys.set(cacheKey, signature);
      rows.set(cacheKey, row);
      return row;
    },
    ordered(catalog, memberIndex) {
      const next = [];
      for (const id of catalog.ids) {
        const session = catalog.byId[id];
        if (!session || session.origin === 'subagent' || session.blank) continue;
        next.push(this.row(session, memberIndex.get(id)?.[0]?.workspaceId));
      }
      const signature = next.map(row => row.sessionId + ':' + row.updatedAtNumber).join('|');
      if (orderKeys.get('ordered') === signature) {
        const previous = orders.get('ordered') ?? [];
        const byId = new Map(next.map(row => [row.sessionId, row]));
        if (previous.length === next.length && previous.every(row => byId.has(row.sessionId))) {
          const updated = previous.map(row => byId.get(row.sessionId));
          orders.set('ordered', updated);
          return updated;
        }
      }
      next.sort((a, b) => (b.updatedAtNumber || 0) - (a.updatedAtNumber || 0));
      orderKeys.set('ordered', signature);
      orders.set('ordered', next);
      return next;
    },
    projectOrders(workspaceId, members, saved, pinnedOrder, archived, manual) {
      const signature = [
        manual ? '1' : '0',
        saved?.join(',') ?? '',
        [...pinnedOrder.keys()].join(','),
        [...archived].sort().join(','),
        members.map(row => row.sessionId + ':' + row.updatedAtNumber).join(',')
      ].join('|');
      const memberById = new Map(members.map(row => [row.sessionId, row]));
      const sameSignature = orderKeys.get(workspaceId) === signature;
      const cached = orders.get(workspaceId);
      if (sameSignature && cached && cached.rows.length === members.length
          && cached.rows.every(row => memberById.get(row.sessionId) === cached.byId.get(row.sessionId))) {
        return cached.rows;
      }
      let ids = sameSignature && cached ? cached.ids : null;
      if (!ids) {
        const sorted = sortProjectMembers(
          members.slice(), saved, pinnedOrder, archived, row => row.updatedAtNumber, manual
        );
        ids = sorted.map(row => row.sessionId);
        orderKeys.set(workspaceId, signature);
      }
      const nextRows = ids.map(id => memberById.get(id)).filter(Boolean);
      orders.set(workspaceId, { ids, rows: nextRows, byId: memberById });
      return nextRows;
    }
  };
}
```

- [ ] **Step 13.2** 在 `makeWorkspaceTree` 组件内创建一次缓存 ref，并替换旧派生：

```js
    const projectionCacheRef = useRef(null);
    if (!projectionCacheRef.current) projectionCacheRef.current = createSidebarProjectionCache();
    const projectionCache = projectionCacheRef.current;
    const memberships = useMemo(
      () => projectionCache.memberships(workspaces.items),
      [workspaces.items, projectionCache]
    );
    const ordered = useMemo(
      () => projectionCache.ordered(catalog, memberships),
      [catalog, memberships, projectionCache]
    );
```

  - `projectMembers` 映射时把 `{ ...session, sessionId: session.id, title: ..., workspaceId }` 改为 `projectionCache.row(session, workspace.workspaceId)`：

```js
    const projectMembers = useMemo(() => {
      const index = new Map();
      for (const workspace of workspaces.items) {
        const members = workspace.sessionIds
          .map(id => catalog.byId[id])
          .filter(session => session && session.origin !== 'subagent' && !session.blank)
          .map(session => projectionCache.row(session, workspace.workspaceId));
        index.set(workspace.workspaceId, members);
      }
      return index;
    }, [catalog.byId, workspaces.items, projectionCache]);
```

  - `activeProjectOrders` 改为调用 `projectionCache.projectOrders(...)`：

```js
    const activeProjectOrders = useMemo(() => {
      const result = new Map();
      const pinnedOrder = new Map(workspaces.pinnedSessionIds.map((id, index) => [id, index]));
      for (const [workspaceId, members] of projectMembers) {
        const saved = view?.sessionOrderByAccount?.[workspaceId];
        result.set(workspaceId, projectionCache.projectOrders(
          workspaceId, members, saved, pinnedOrder, archived, manual
        ));
      }
      return result;
    }, [projectMembers, view?.sessionOrderByAccount, workspaces.pinnedSessionIds, archived, manual, projectionCache]);
```

  - 不改变下方 `visible`、`groups`、`renderRow`、`SessionRowStatus`、拖拽和菜单逻辑；`groups` 继续用 `ordered.filter(...)` 与 `activeProjectOrders`。

- [ ] **Step 13.3** 在 `src/style.css` 的侧栏树区域加入（仅插件自有树容器，固定 30px 行）：

```css
/* 仅跳过滚动树中离屏行的布局/绘制；不卸载节点，保留焦点/拖拽/菜单语义。 */
body[data-dsh-codex-style] .dsc-workspaces .dsc-tree-scroll .dsc-thread,
body[data-dsh-codex-style] .dsc-workspaces .dsc-tree-scroll .dsc-project {
  content-visibility: auto;
  contain-intrinsic-size: auto 30px;
}
```

- [ ] **Step 13.4** 在 `scripts/test-sidebar-recents.mjs` 的 fixture bundle 注入导出 `createSidebarProjectionCache`，并追加纯数据缓存测试：

  先在 fixture 的 `bundle.replace` 导出列表中追加：

```js
        createSidebarProjectionCache: typeof createSidebarProjectionCache === "function" ? createSidebarProjectionCache : undefined,
```

  在 `const { ArchiveSettingsSection, ... } = plugin.fixture;` 解构中加入 `createSidebarProjectionCache`，并在 fixture 返回对象中暴露 `createSidebarProjectionCache`；随后追加测试：

```js
test('sidebar projection cache reuses memberships, rows, and project orders', async () => {
  const f = await fixture({});
  const cache = f.createSidebarProjectionCache();
  const workspaces = [
    { workspaceId: 'w1', title: 'One', sessionIds: ['a', 'b'] },
    { workspaceId: 'w2', title: 'Two', sessionIds: ['a'] }
  ];
  const firstMemberships = cache.memberships(workspaces);
  const sameMemberships = cache.memberships(workspaces.map(item => ({ ...item })));
  assert.equal(firstMemberships, sameMemberships, 'identical workspace values must reuse the membership index');
  const renamedMemberships = cache.memberships([
    { ...workspaces[0], title: 'One changed' },
    { ...workspaces[1] }
  ]);
  assert.notEqual(renamedMemberships, firstMemberships);
  assert.equal(renamedMemberships.get('a')[0].title, 'One changed', 'workspace rename must refresh owner objects used by search/hover');
  const firstRow = cache.row({ id: 'a', title: 'Alpha', updatedAt: 10 }, 'w1');
  const reusedRow = cache.row({ id: 'a', title: 'Alpha', updatedAt: 10 }, 'w1');
  assert.equal(firstRow, reusedRow);
  const renamedRow = cache.row({ id: 'a', title: 'Alpha 2', updatedAt: 10 }, 'w1');
  assert.notEqual(firstRow, renamedRow);
  assert.equal(renamedRow.updatedAtNumber, firstRow.updatedAtNumber);
  const catalog = { ids: ['b', 'a'], byId: { a: { id: 'a', title: 'Alpha 2', updatedAt: 10 }, b: { id: 'b', title: 'Beta', updatedAt: 20 } } };
  const firstOrder = cache.ordered(catalog, renamedMemberships);
  assert.deepEqual(firstOrder.map(row => row.sessionId), ['b', 'a']);
  const sameOrder = cache.ordered(catalog, renamedMemberships);
  assert.deepEqual(sameOrder.map(row => row.sessionId), ['b', 'a']);
  const pinned = new Map([['a', 0]]);
  const members = firstOrder.filter(row => row.workspaceId === 'w1');
  const projectFirst = cache.projectOrders('w1', members, [], pinned, new Set(), false);
  const projectSame = cache.projectOrders('w1', members, [], pinned, new Set(), false);
  assert.equal(projectFirst, projectSame);
  const retitled = members.map(row => row.sessionId === 'a'
    ? cache.row({ id: 'a', title: 'Alpha 3', updatedAt: 10 }, 'w1')
    : row);
  const projectUpdated = cache.projectOrders('w1', retitled, [], pinned, new Set(), false);
  assert.equal(projectUpdated.find(row => row.sessionId === 'a').title, 'Alpha 3', 'cached order must remap to fresh row objects');
  assert.deepEqual(projectUpdated.map(row => row.sessionId), projectFirst.map(row => row.sessionId));
});
```

- [ ] **Step 13.5** 在 `scripts/test-client.mjs` 复用 `workspaceOverlayFixture(t)` 追加真实浏览器 CSS 断言：

```js
test('sidebar rows use CSS offscreen skipping while preserving 30px row geometry', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  await page.waitForSelector('.dsc-thread');
  const styles = await page.evaluate(() => {
    const thread = document.querySelector('.dsc-thread');
    const project = document.querySelector('.dsc-project');
    return {
      threadVisibility: getComputedStyle(thread).contentVisibility,
      projectVisibility: project ? getComputedStyle(project).contentVisibility : 'auto',
      threadHeight: thread.getBoundingClientRect().height,
      threadCount: document.querySelectorAll('.dsc-thread').length
    };
  });
  assert.equal(styles.threadVisibility, 'auto');
  assert.equal(styles.projectVisibility, 'auto');
  assert.equal(styles.threadHeight, 30);
  assert.ok(styles.threadCount > 0, 'CSS skipping must not unmount rows');
});
```

#### Reason

- 成员关系仅在 workspace 成员集合变化时重建；行对象在标题/更新时间/归属不变时复用；排序/每个项目的顺序按输入签名缓存，减少无关快照变化造成的分配和排序。
- `content-visibility:auto` 让真实浏览器跳过滚动区外行布局/绘制，同时保留全部 DOM，使既有 Tab/焦点、拖拽、菜单定位、归档/搜索和折叠行为不变。
- 固定 30px 行高与 `contain-intrinsic-size:auto 30px` 匹配现有 `.dsc-thread, .dsc-project { height:30px }`，避免估算高度造成滚动条跳动。

#### Risk

- `createSidebarProjectionCache` 的 `ordered` 在只改标题时用 `byId` 按旧顺序重排；若同一批更新同时增删/改动 `updatedAtNumber`，签名变化会重新排序，必须保留全部新增/删除的既有排序语义。
- 行缓存按 `sessionId + workspaceId` 区分多项目引用，不能只用 `sessionId`，否则多归属行会串标题/归属。
- `content-visibility` 可能裁剪行内绝对定位 action 的溢出或影响 `:has(:focus-visible)`；现有操作按钮都在行内、tooltip/HoverCard portal 到 body；必须用真实浏览器回归确认 hover/focus/拖拽不变。
- 不把 `content-visibility` 放到滚动容器本身或搜索窗口外无关节点；不改 ProjectFold 的 180ms 卸载逻辑。

#### Verification

```powershell
npm run build
node --test scripts/test-sidebar-recents.mjs
$env:DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright'
$env:DSC_BROWSER_CHANNEL='chrome'
$env:DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
node --test --test-name-pattern="sidebar rows use CSS offscreen skipping|Windows selected project session title|sidebar" scripts/test-client.mjs
```

预期：新增缓存与 CSS 断言 PASS；既有侧栏拖拽、排序、最近、置顶、归档与菜单测试无回归。

---

### Step 14

#### Target

- 文件：`src/image-annotations-integration.js`、`scripts/test-image-annotations-integration.mjs`
- 新增：图片 LRU/租约缓存、视口观察管理器、token 反向索引；修改 runtime、target ensure、recall hydrate、原图字节缓存、`imageAnnotationIntegrationHistoryCell`
- 不涉及：手绘坐标算法、导出格式、Remote 协议、宿主 token 快照语义

#### Current Behavior

- `createImageAnnotationIntegrationRuntime()` 的 `targets`、`recallStates`、`recallPromises` 无上限；runtime dispose 前一直累积。
- `imageAnnotationIntegrationHistoryCell` 挂载 `useEffect` 立即 `loadImage(attachment)`，另一个 `useEffect` 立即 `scheduleRecall`；宿主全部聊天行常驻时，长会话所有历史图片一起加载。
- `imageAnnotationIntegrationHydrateRecall` 每次扫描 `runtime.targets.values()`；`imageAnnotationIntegrationBaseSource` 将整张原图 `blob` 永久挂在 `target.baseBytes` 上。
- 图片集成测试运行在 vm 迷你 React 中；默认无 `IntersectionObserver`，因此实现必须在无该 API 时保持“立即视为可见”，保证向后兼容与测试稳定性。

#### Change

- [ ] **TDD 顺序：** 先加入 Step 14.7 的租约/视口懒加载测试与 harness 支持并确认失败（红），再实现 14.1–14.6；最后重跑至绿。
- [ ] **Step 14.1** 在 `src/image-annotations-integration.js` 的 object URL 辅助函数之后加入有界 LRU、图片加载租约缓存、视口观察器与 hook：

```js
function imageAnnotationIntegrationCreateLru(limit) {
  const entries = new Map();
  return {
    get(key) {
      const value = entries.get(key);
      if (value === undefined) return undefined;
      entries.delete(key);
      entries.set(key, value);
      return value;
    },
    set(key, value) {
      entries.delete(key);
      entries.set(key, value);
      while (entries.size > limit) entries.delete(entries.keys().next().value);
    },
    delete(key) { entries.delete(key); },
    clear() { entries.clear(); },
    get size() { return entries.size; }
  };
}

// 宿主 loadImage 返回的 URL 由宿主拥有，本缓存只保存 Promise/引用计数，不 revoke。
function imageAnnotationIntegrationCreateImageLeaseCache(limit = 64) {
  const entries = new Map();
  const trim = () => {
    if (entries.size <= limit) return;
    for (const [key, entry] of entries) {
      if (entries.size <= limit) break;
      if (entry.refs === 0) entries.delete(key);
    }
  };
  return {
    acquire(key, load) {
      let entry = entries.get(key);
      if (entry?.failed) { entries.delete(key); entry = undefined; }
      if (entry) {
        entries.delete(key);
        entries.set(key, entry);
      } else {
        entry = { refs: 0, url: null, failed: false, promise: null };
        entry.promise = Promise.resolve().then(load).then(
          url => {
            entry.url = url || null;
            return entry.url;
          },
          error => {
            entry.failed = true;
            throw error;
          }
        );
        entries.set(key, entry);
      }
      entry.refs += 1;
      let released = false;
      return {
        promise: entry.promise,
        release() {
          if (released) return;
          released = true;
          entry.refs = Math.max(0, entry.refs - 1);
          trim();
        }
      };
    },
    clear() { entries.clear(); },
    get size() { return entries.size; }
  };
}

function imageAnnotationIntegrationViewportObserver(runtime) {
  if (runtime.viewportObserver !== undefined) return runtime.viewportObserver;
  if (typeof IntersectionObserver !== 'function') {
    runtime.viewportObserver = null;
    return null;
  }
  const callbacks = new WeakMap();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) callbacks.get(entry.target)?.(entry.isIntersecting);
  }, { rootMargin: '600px 0px' });
  runtime.viewportObserver = {
    observe(element, callback) {
      callbacks.set(element, callback);
      observer.observe(element);
      return () => {
        callbacks.delete(element);
        observer.unobserve(element);
      };
    },
    disconnect() { observer.disconnect(); }
  };
  return runtime.viewportObserver;
}

function imageAnnotationIntegrationUseNearViewport(runtime, ref, watchKey) {
  const [near, setNear] = useState(() => typeof IntersectionObserver !== 'function');
  useEffect(() => {
    const observer = imageAnnotationIntegrationViewportObserver(runtime);
    if (!observer) {
      setNear(true);
      return undefined;
    }
    setNear(false);
    const node = ref.current;
    if (!node) return undefined;
    return observer.observe(node, setNear);
  }, [runtime, watchKey]);
  return near;
}
```

- [ ] **Step 14.2** 在 `createImageAnnotationIntegrationRuntime()` 增加字段并在 `runtime.dispose` 清理：

```js
    tokenTargets: new Map(),
    imageLeases: imageAnnotationIntegrationCreateImageLeaseCache(64),
    baseBytes: imageAnnotationIntegrationCreateLru(16),
    viewportObserver: undefined,
```

  `runtime.dispose` 中在 `runtime.targets.clear()` 之前加入：

```js
    runtime.viewportObserver?.disconnect?.();
    runtime.viewportObserver = null;
    runtime.imageLeases?.clear?.();
    runtime.baseBytes?.clear?.();
    runtime.tokenTargets.clear();
```

- [ ] **Step 14.3** 在 runtime 之后加入 target LRU 与 token 索引 helper，并在 `ensureDraftTarget` / `ensureHistoryTarget` 每次返回前调用：

```js
function imageAnnotationIntegrationTargetTokenKey(sessionId, token) {
  return sessionId + '\u0000' + token;
}

function imageAnnotationIntegrationTouchTarget(runtime, target) {
  if (!target?.key) return;
  if (runtime.targets.get(target.key) === target) runtime.targets.delete(target.key);
  runtime.targets.set(target.key, target);
  let guard = runtime.targets.size;
  while (runtime.targets.size > 512 && guard-- > 0) {
    const oldestKey = runtime.targets.keys().next().value;
    const oldest = runtime.targets.get(oldestKey);
    runtime.targets.delete(oldestKey);
    if (oldest?.kind === 'draft' && oldest.draftId
        && imageAnnotationIntegrationDraftIdLive(runtime, oldest.sessionId, oldest.draftId)) {
      runtime.targets.set(oldestKey, oldest);
      continue;
    }
    if (oldest?.token) {
      runtime.tokenTargets.get(
        imageAnnotationIntegrationTargetTokenKey(oldest.sessionId, oldest.token)
      )?.delete(oldest);
    }
  }
}

function imageAnnotationIntegrationIndexTarget(runtime, target) {
  if (!target?.token) return;
  const key = imageAnnotationIntegrationTargetTokenKey(target.sessionId, target.token);
  let set = runtime.tokenTargets.get(key);
  if (!set) runtime.tokenTargets.set(key, set = new Set());
  set.add(target);
}
```

  - `ensureDraftTarget`（含最前面的旧 draft 早退返回分支）与 `ensureHistoryTarget`（attachment 与 preview 两个分支）的**每个** `return { key, target };` 之前调用（不得漏掉早退路径）：

```js
  imageAnnotationIntegrationTouchTarget(runtime, target);
  imageAnnotationIntegrationIndexTarget(runtime, target);
```

- [ ] **Step 14.4** 将 `imageAnnotationIntegrationHydrateRecall` 改为优先遍历 token 索引（保留 fallback 以兼容直接注入 targets 的测试/旧状态）：

```js
function imageAnnotationIntegrationHydrateRecall(runtime, sessionId, token, state) {
  const indexed = runtime.tokenTargets.get(
    imageAnnotationIntegrationTargetTokenKey(sessionId, token)
  );
  const candidates = indexed ? [...indexed] : [...runtime.targets.values()];
  for (const target of candidates) {
    if (target.sessionId !== sessionId || target.token !== token || target.recallHydrated) continue;
    const current = runtime.store.get(target.key);
    const edited = JSON.stringify(imageAnnotationIntegrationPreparedComments(current)) !==
      JSON.stringify(target.syncedComments || []);
    if (!edited && JSON.stringify(current.comments) !== JSON.stringify(state.comments)) {
      runtime.store.set(target.key, { ...current, comments: state.comments });
    }
    target.syncedComments = imageAnnotationIntegrationPreparedComments(state);
    target.recallHydrated = true;
  }
}
```

- [ ] **Step 14.5** 修改 `imageAnnotationIntegrationBaseSource`：停止把原图永久挂到 `target.baseBytes`，改用 runtime 有界 `baseBytes` LRU：

```js
  const cached = runtime.baseBytes.get(target.key);
  if (cached) {
    const url = imageAnnotationIntegrationCreateObjectUrl(cached);
    return {
      blob: cached,
      type: target.baseType || cached.type || 'image/png',
      displayName: target.displayName || imageAnnotationIntegrationDefaultName,
      src: url,
      release: () => imageAnnotationIntegrationRevokeObjectUrl(url)
    };
  }
```

  以及 fetch 成功分支：

```js
  runtime.baseBytes.set(target.key, blob);
  target.baseType = blob && blob.type ? blob.type : 'image/png';
```

  （删除原先 `target.baseBytes = blob;` 的永久持有。）

- [ ] **Step 14.6** 修改 `imageAnnotationIntegrationHistoryCell`：

  1. 在现有 state hooks 之后、`targetInfo` 计算之后、`imageAnnotationIntegrationUseKeyRevisions(runtime, [targetInfo?.key])` 之前加入视口 ref 与 hook（`watchKey` 用目标 key 或 sessionId，保证 `sessionId/source` 从空到有或切目标时重新观察；hook 必须无条件调用）：

```js
  const viewportRef = useRef(null);
  const nearViewport = imageAnnotationIntegrationUseNearViewport(
    runtime, viewportRef, targetInfo?.key ?? sessionId ?? ''
  );
```

  2. 将加载 `useEffect` 调整为：preview 来源仍直接使用 URL；attachment 只有在 `nearViewport` 时才进入加载，使用 runtime 共享租约：

```js
  useEffect(() => {
    if (!targetInfo) return undefined;
    if (preview) {
      setLoaded(preview.url || null);
      setLoadError(false);
      if (preview.url) {
        targetInfo.target.src = preview.url;
        if (typeof props.onLoaded === 'function') props.onLoaded(index, preview.url);
      }
      return undefined;
    }
    if (!attachment || typeof loadImage !== 'function') {
      setLoadError(true);
      return undefined;
    }
    if (!nearViewport) return undefined;
    let live = true;
    setLoadError(false);
    const lease = runtime.imageLeases.acquire(
      'history:' + sessionId + ':' + (attachment.attachmentId || [
        attachment.name || 'image', attachment.width ?? '', attachment.height ?? '', attachment.bytes ?? ''
      ].join(':')),
      () => loadImage(attachment)
    );
    lease.promise.then(url => {
      if (!live) return;
      setLoaded(url || null);
      if (url) {
        targetInfo.target.src = url;
        if (typeof props.onLoaded === 'function') props.onLoaded(index, url);
      }
    }).catch(() => {
      if (live) setLoadError(true);
    });
    return () => {
      live = false;
      lease.release();
    };
  }, [sessionId, attachment, preview && preview.url, loadImage, attempt, nearViewport, runtime]);
```

  3. recall effect 只在接近视口时调度：

```js
  useEffect(() => {
    if (nearViewport && sessionId && targetInfo && recallToken) {
      imageAnnotationIntegrationScheduleRecall(runtime, sessionId, targetInfo.target);
    }
  }, [sessionId, recallToken, nearViewport, runtime]);
```

  4. 在最外层返回节点上绑定视口 ref：

```js
  return h('div', { ref: viewportRef, className: 'dsc-iai-history', 'data-align': props.align === 'start' ? 'start' : 'end' },
    // ...其余子节点保持不变
  );
```

- [ ] **Step 14.7** 在 `scripts/test-image-annotations-integration.mjs` 增加测试桩与用例：

  1. 在 `loadBundle` 的 `sandbox` 中加入可选 `IntersectionObserver`（未提供时为 undefined，走兼容路径），并在 wrapper 导出列表中加入 `imageAnnotationIntegrationCreateImageLeaseCache`：

```js
    IntersectionObserver: options.IntersectionObserver,
```

```js
  imageAnnotationIntegrationCreateImageLeaseCache,
```

  2. 给迷你 React 的宿主元素物化补上对象 ref 赋值（测试夹具能力，不改生产代码）。在 `createMiniReact().materialize` 的宿主元素分支 `const props = { ...(node.props || {}) }; ... return { type: node.type, props };` 中、返回前加入：

```js
    if (props.ref && typeof props.ref === 'object') {
      props.ref.current = { type: node.type };
    }
```

  这样真实 hook 的 `ref.current` 在 `useEffect` 前可用，`FakeIntersectionObserver.observe()` 可收到稳定的占位目标；无需给生产 hook 增加测试后门。

  3. 新增测试：

```js
test('图片加载租约缓存有界并去重同 key 加载', async () => {
  const { api } = loadBundle();
  const cache = api.imageAnnotationIntegrationCreateImageLeaseCache(2);
  let loads = 0;
  const first = cache.acquire('same', async () => { loads += 1; return 'blob:same'; });
  const second = cache.acquire('same', async () => { loads += 1; return 'blob:other'; });
  assert.equal(await first.promise, 'blob:same');
  assert.equal(await second.promise, 'blob:same');
  assert.equal(loads, 1);
  first.release();
  second.release();
  const third = cache.acquire('third', async () => 'blob:third');
  await third.promise;
  third.release();
  const fourth = cache.acquire('fourth', async () => 'blob:fourth');
  await fourth.promise;
  fourth.release();
  assert.ok(cache.size <= 2, 'evict zero-ref LRU entries beyond limit');
  const failing = cache.acquire('broken', async () => { throw new Error('fixture load failure'); });
  await assert.rejects(failing.promise, /fixture load failure/);
  failing.release();
  let retryLoads = 0;
  const retry = cache.acquire('broken', async () => { retryLoads += 1; return 'blob:recovered'; });
  assert.equal(await retry.promise, 'blob:recovered');
  assert.equal(retryLoads, 1, 'a failed load is not cached as success');
  retry.release();
  cache.clear();
});

test('历史图片：视口外不加载；进入视口后同 key 复用加载租约', async () => {
  const instances = [];
  class FakeIntersectionObserver {
    constructor(callback) { this.callback = callback; this.targets = new Set(); instances.push(this); }
    observe(target) { this.targets.add(target); }
    unobserve(target) { this.targets.delete(target); }
    disconnect() { this.targets.clear(); }
    enter(target) { this.callback([{ target, isIntersecting: true }]); }
  }
  const harness = createHarness({ IntersectionObserver: FakeIntersectionObserver });
  harness.mountHostIfNeeded();
  const loads = [];
  const loadImage = async attachment => {
    loads.push(attachment.attachmentId);
    return 'blob:lazy-' + attachment.attachmentId;
  };
  const attachment = {
    attachmentId: 'sha256-lazy', mediaType: 'image/png', width: 800, height: 600, bytes: 12, name: 'lazy.png'
  };
  const first = harness.mountHistory({ sessionId: 's1', attachment, loadImage, bytes: 'LAZY' });
  const second = harness.mountHistory({ sessionId: 's1', attachment, loadImage, bytes: 'LAZY' });
  await harness.settle();
  assert.equal(loads.length, 0, 'offscreen history images must not call loadImage');
  assert.equal(instances.length, 1, 'history cells share one IntersectionObserver');
  for (const target of instances[0].targets) instances[0].enter(target);
  await harness.settle();
  assert.deepEqual(loads, ['sha256-lazy'], 'same image key must share one in-flight load');
  assert.equal(query(first.output, node => node.type === 'img')[0].props.src, 'blob:lazy-sha256-lazy');
  assert.equal(query(second.output, node => node.type === 'img')[0].props.src, 'blob:lazy-sha256-lazy');
  first.unmount();
  second.unmount();
  await harness.settle();
  harness.dispose();
  assert.equal(harness.runtime.viewportObserver, null, 'runtime disposal must disconnect the shared observer');
});
```

#### Reason

- 视口外不调用 `loadImage` 与 recall，避免长会话中所有历史图片同时触发网络/IPC/解码；接近视口后才创建任务，且无 `IntersectionObserver` 的环境自动退化为原来的立即可见行为。
- 共享租约缓存将同 key 的并发/重挂加载合并为一次，并以引用计数避免消费者仍在使用时被淘汰；失败不缓存，重试可再次加载。
- `tokenTargets` 反向索引把 `hydrateRecall` 从遍历全部 targets 降为只处理同 session/token 的目标；targets/baseBytes 的 LRU 限制长会话内存增长，宿主 URL 始终不 revoke。
- 这次修改不触碰批注内容协议、草稿替换逻辑、导出/烧录算法与宿主持久快照。

#### Risk

- 在真实应用里，`ImageAnnotationViewer` 打开后仍可能按用户操作读取多张原图；需要确认仅“历史缩略图挂载”被视口门控，不破坏打开查看器后的导航加载。
- `contentVisibility`/`content-visibility` 与图片懒加载叠加时，离屏行不布局可能导致 `IntersectionObserver` 不回调；本插件图片位于宿主行内，宿主若尚未做行跳过则无问题；若宿主未来用自己的虚拟化/跳过，图片回调应由宿主保障。不得在图片 slot 内自行卸载宿主行。
- 迷你 React 不是真实 DOM：必须按 Step 14.7 在测试夹具 `materialize` 中实现对象 ref 赋值，才能让 FakeIntersectionObserver 收到目标；不得为通过测试而在生产 hook 中把 `ref.current === null` 当成可见（那会让真实 React 在 ref 尚未挂载或 session 迟到时错误提前加载）。
- 租约缓存只保存宿主 URL/Promise 引用，不 revoke；如果未来有人把插件自建 object URL 放进该缓存，必须在 eviction/dispose 时 revoke，否则会泄漏或裂图。

#### Verification

```powershell
node --check src/image-annotations-integration.js
node --test --test-name-pattern="图片加载租约缓存|历史图片：视口外不加载|历史图片" scripts/test-image-annotations-integration.mjs
```

预期：新增租约/懒加载测试 PASS；既有历史图片、recall、草稿、烧录测试全部 PASS（无 `IntersectionObserver` 的环境仍按可见处理）。

---

### Step 15

#### Target

- 文件：`src/session-summary.js`、`scripts/test-client.mjs`
- 新增：`createSummaryProjectionRefresher(ctx, ttlMs)`（按 `(binding, sessionId)` 缓存 + 单飞 + `binding.eventSource` 失效）、`summaryProjectionRefresher(ctx)`、`useSummaryProjectionRefresh(ctx, scope, binding, sessionId)`
- 修改：`LegacySummaryData`、`NativeForgeLegacyActivityData` 的 `refreshProjections` effect

#### Current Behavior

- `LegacySummaryData` 与 `NativeForgeLegacyActivityData` 各自在挂载时通过 `projectionStarted` ref 调用一次 `ctx.sessions.refreshProjections(sessionId)`；面板关闭重开、切会话切回、两个 legacy 分支都会重复发 RPC。
- 两个组件没有共享在途 Promise；同时挂载时会并行发出重复调用。
- 现有 `binding.eventSource` 已由 `summaryForgeRefreshSource` 读取 durable delta；刷新缓存目前没有利用这些权威事件失效，只能靠时间窗。
- 现有 facts projector、Composer 观察器、native scope、Jobs observe 与摘要 UI 语义不在本步骤重写范围。

#### Change

- [ ] **TDD 顺序：** 先加入 Step 15.3 的单飞/按会话分桶/TTL/失效/重试测试并确认失败（红），再实现 15.1–15.2；最后重跑至绿。
- [ ] **Step 15.1** 在 `src/session-summary.js`（组件定义之前、`createSummaryFactsProjector` 之后或文件常量区）加入刷新缓存与 hook：

```js
const SUMMARY_PROJECTION_REFRESH_TTL_MS = 10000;
const summaryProjectionRefreshers = new WeakMap();

function createSummaryProjectionRefresher(ctx, ttlMs = SUMMARY_PROJECTION_REFRESH_TTL_MS) {
  const cache = new WeakMap();
  return {
    refresh(sessionId, binding) {
      if (!sessionId || !binding) return Promise.resolve(false);
      let bySession = cache.get(binding);
      if (!bySession) {
        bySession = new Map();
        cache.set(binding, bySession);
      }
      const now = Date.now();
      const current = bySession.get(sessionId);
      if (current) {
        if (current.promise) return current.promise;
        if (current.at && now - current.at < ttlMs) return Promise.resolve(true);
      }
      const entry = { sessionId, at: 0, promise: null };
      entry.promise = Promise.resolve()
        .then(() => ctx.sessions.refreshProjections(sessionId))
        .then(() => {
          entry.promise = null;
          entry.at = Date.now();
          // If invalidated while in flight, do not resurrect a stale entry.
          return true;
        }, error => {
          if (bySession.get(sessionId) === entry) bySession.delete(sessionId);
          if (!bySession.size && cache.get(binding) === bySession) cache.delete(binding);
          throw error;
        });
      bySession.set(sessionId, entry);
      return entry.promise;
    },
    invalidate(binding, sessionId) {
      if (!binding) return;
      const bySession = cache.get(binding);
      if (!bySession) return;
      if (sessionId === undefined) {
        cache.delete(binding);
        return;
      }
      bySession.delete(sessionId);
      if (!bySession.size && cache.get(binding) === bySession) cache.delete(binding);
    }
  };
}

function summaryProjectionRefresher(ctx) {
  const sessions = ctx?.sessions;
  if (!sessions) return null;
  let refresher = summaryProjectionRefreshers.get(sessions);
  if (!refresher) {
    refresher = createSummaryProjectionRefresher(ctx);
    summaryProjectionRefreshers.set(sessions, refresher);
  }
  return refresher;
}

function useSummaryProjectionRefresh(ctx, scope, binding, sessionId) {
  const [projectionFailed, setProjectionFailed] = useState(false);
  useEffect(() => {
    if (!binding || !scope?.isCurrent?.()) return undefined;
    setProjectionFailed(false);
    let live = true;
    let offEvent = null;
    const releaseEvent = () => {
      if (typeof offEvent === 'function') offEvent();
      else offEvent?.dispose?.();
      offEvent = null;
    };
    const abort = () => {
      live = false;
      releaseEvent();
    };
    const refresher = summaryProjectionRefresher(ctx);
    if (!refresher) return undefined;
    scope.signal?.addEventListener?.('abort', abort, { once: true });
    const eventSource = binding.eventSource;
    if (typeof eventSource?.subscribe === 'function') {
      let previous = typeof eventSource.getSnapshot === 'function' ? eventSource.getSnapshot() : undefined;
      offEvent = eventSource.subscribe(() => {
        if (!live || !scope.isCurrent()) return;
        const next = typeof eventSource.getSnapshot === 'function' ? eventSource.getSnapshot() : undefined;
        if (next === previous) return;
        previous = next;
        const change = next?.change;
        const invalidates = change?.kind === 'replace'
          || (change?.kind === 'append' && Array.isArray(change.entries) && change.entries.some(entry =>
            entry?.type === 'event'
            && ['tool/result', 'working-directory/change', 'sandbox/mode'].includes(entry.event?.type)));
        if (invalidates) refresher.invalidate(binding, sessionId);
      });
    }
    refresher?.refresh(sessionId, binding).catch(() => {
      if (live && scope.isCurrent()) setProjectionFailed(true);
    });
    return () => {
      live = false;
      scope.signal?.removeEventListener?.('abort', abort);
      releaseEvent();
    };
  }, [ctx, scope, binding, sessionId]);
  return projectionFailed;
}
```

- [ ] **Step 15.2** 在 `LegacySummaryData` 与 `NativeForgeLegacyActivityData` 中，把重复的：

```js
  const [projectionFailed, setProjectionFailed] = useState(false);
  const projectionStarted = useRef(false);
  useEffect(() => {
    if (!binding || !scope.isCurrent() || projectionStarted.current) return;
    projectionStarted.current = true;
    void (async () => {
      try { await ctx.sessions.refreshProjections(sessionId); }
      catch { if (scope.isCurrent()) setProjectionFailed(true); }
    })();
  }, [ctx, binding, scope, sessionId]);
```

替换为：

```js
  const projectionFailed = useSummaryProjectionRefresh(ctx, scope, binding, sessionId);
```

- [ ] **Step 15.3** 在 `scripts/test-client.mjs` 的 summary projector 测试区追加刷新器单测：

```js
test('summary projection refresh is single-flight, cached per (binding, session), invalidates, and retries after failure', async () => {
  const { createSummaryProjectionRefresher } = await loadClientExports(
    'createSummaryProjectionRefresher: typeof createSummaryProjectionRefresher === "function" ? createSummaryProjectionRefresher : undefined'
  );
  assert.equal(typeof createSummaryProjectionRefresher, 'function');
  const calls = [];
  const pending = [];
  const ctx = { sessions: {
    refreshProjections(sessionId) {
      calls.push(sessionId);
      return new Promise((resolve, reject) => pending.push({ resolve, reject }));
    }
  } };
  const refresher = createSummaryProjectionRefresher(ctx, 50);
  const bindingA = {};
  const bindingB = {};
  const first = refresher.refresh('s1', bindingA);
  const same = refresher.refresh('s1', bindingA);
  assert.equal(first, same, 'in-flight refresh must be shared');
  assert.deepEqual(calls, ['s1']);
  const secondSession = refresher.refresh('s2', bindingA);
  assert.deepEqual(calls, ['s1', 's2'], 'same binding must keep separate entries per session');
  pending.shift().resolve();
  assert.equal(await first, true);
  pending.shift().resolve();
  assert.equal(await secondSession, true);
  assert.equal(await refresher.refresh('s1', bindingA), true);
  assert.equal(await refresher.refresh('s2', bindingA), true);
  assert.deepEqual(calls, ['s1', 's2'], 'TTL hits must not call Host again');

  refresher.invalidate(bindingA, 's1');
  const invalidated = refresher.refresh('s1', bindingA);
  assert.deepEqual(calls, ['s1', 's2', 's1'], 'per-session invalidation must force refresh');
  refresher.invalidate(bindingA, 's1');
  pending.shift().resolve();
  await invalidated;
  const afterInvalidated = refresher.refresh('s1', bindingA);
  assert.deepEqual(calls, ['s1', 's2', 's1', 's1'], 'in-flight invalidation must not resurrect a cached entry');
  pending.shift().resolve();
  await afterInvalidated;
  assert.equal(await refresher.refresh('s1', bindingA), true);

  const failed = refresher.refresh('s1', bindingB);
  assert.deepEqual(calls, ['s1', 's2', 's1', 's1', 's1'], 'different binding must not share cache');
  pending.shift().reject(new Error('fixture refresh failed'));
  await assert.rejects(failed, /fixture refresh failed/);
  const retried = refresher.refresh('s1', bindingB);
  assert.deepEqual(calls, ['s1', 's2', 's1', 's1', 's1', 's1'], 'failure must clear cache for retry');
  pending.shift().resolve();
  await retried;

  await new Promise(resolve => setTimeout(resolve, 70));
  const expired = refresher.refresh('s1', bindingA);
  assert.deepEqual(calls, ['s1', 's2', 's1', 's1', 's1', 's1', 's1'], 'TTL expiry must refresh');
  pending.shift().resolve();
  await expired;
  refresher.invalidate(bindingA);
});
```

#### Reason

- `refreshProjections` 是摘要打开时的重复 RPC 来源；按 binding 对象做 WeakMap 键、再按 sessionId 分桶可让同一会话/连接的面板关闭重开复用成功结果，同时不同会话/重连 binding 自动隔离。
- 在途 Promise 复用保证两个 legacy 分支或并发消费者只发一次 Host 调用；失败删除条目保证可重试；TTL 限制陈旧数据窗口且不引入后台定时器。
- `binding.eventSource` 的权威 durable 事件（`replace`，或 append 中的 `tool/result`、`working-directory/change`、`sandbox/mode`）会调用 `invalidate(binding, sessionId)`，TTL 仅作兜底；在途请求被失效后不会在 resolve 时复活旧缓存。
- 不改变摘要 UI 加载、错误、焦点与 native scope 语义，也不新增后台定时器或轮询。

#### Risk

- TTL 10s 是兜底；摘要动作/连接事件在同一 binding 下改变投影时由 `binding.eventSource` 失效，若宿主不提供该 eventSource 或事件形状变化则只受 TTL 约束。不得为此增加后台轮询。
- 使用 `binding` 对象作 WeakMap 键依赖宿主在关闭/重开面板期间复用同一 binding；若宿主每次创建新 binding，则缓存命中率下降但不会出错（“会话级缓存”只在同 binding 有效）。
- 事件订阅仅在面板挂载期间存在，随 `useEffect` cleanup 与 `scope.signal` abort 释放；缓存只保存 TTL/在途 Promise，不保存 Chat DOM 或大对象，不会因缓存本身造成长生命周期泄漏。
- 测试通过 `loadClientExports` 加载完整 bundle，确认 `createSummaryProjectionRefresher` 是顶层函数且没有被构建器内联/裁掉。

#### Verification

```powershell
npm run build
node --check src/session-summary.js
node --test --test-name-pattern="summary projection refresh is single-flight|summary capability workload|summary facts projector" scripts/test-client.mjs
```

预期：新增刷新器测试 PASS；既有摘要 projector/facts 测试 PASS；无新增 host 调用或定时器。

---

### Step 16

#### Target

- 文件：`README.md`、`CHANGELOG.md`
- 补充交付说明：六项性能治理的用户可见范围、不可见优化、回退与边界

#### Current Behavior

- Step 9 的文档只覆盖纯高亮揭示与设置开关；其余已落地的性能治理（帧调度、行跳过、侧栏缓存、图片懒加载、摘要刷新缓存）尚无最终说明。
- `CHANGELOG.md` 的 `Unreleased` 只有前一轮摘要变更；需要为本总计划补充一组清晰条目。

#### Change

- [ ] **Step 16.1** 在 `README.md` 的 Codex 正文效果条目之后增加一条简短的性能说明（不改变原有功能段落和用户操作文案）：

```markdown
- **长会话性能与资源管理**：聊天与左侧树中的离屏行只通过 CSS 跳过布局/绘制，不卸载宿主聊天 React 节点，不改变拖拽、焦点、菜单或滚动位置；历史图片在接近视口时才加载并复用有界租约缓存；右侧会话摘要在同一会话绑定内复用一次投影刷新结果，避免关闭重开时重复请求。所有缓存有界，切换会话/关闭面板/卸载插件时释放。
```

- [ ] **Step 16.2** 在 `CHANGELOG.md` 的 `## Unreleased` 中追加以下条目（若 Step 9 已添加纯高亮条目，不重复添加；将其余五条放在纯高亮条目之后）：

```markdown
- 流式正文新增共享帧调度器（read→write 两阶段、可取消、错误隔离）；OFF 裁剪路径缓存每单元文本节点索引，并在连续慢帧后进入降级加速排空。
- 聊天转写离屏行采用 CSS `content-visibility: auto` 与 4096 LRU 精确高度缓存：仅已完成真实布局的非流式/非隐藏/非嵌套/非活动行参与；宽度稳定 140ms 后清缓存重排；不从 DOM 卸载宿主 React 节点。
- 左侧会话树新增增量投影缓存（成员索引、行对象、排序/项目顺序按输入签名复用）与固定 30px 行的 CSS 跳过；不改变拖拽、置顶、归档、搜索、折叠和菜单语义。
- 图片批注集成新增视口懒加载与有界租约缓存：历史图片在接近视口时才 `loadImage`/recall，同 key 加载 Promise 复用，targets/baseBytes/token 索引有界；宿主所有 URL 不被插件 revoke。
- 右侧会话摘要的 `refreshProjections` 增加按绑定/会话的 10s TTL 成功缓存与单飞 Promise：并发消费者和面板关闭重开不重复请求；失败清除可重试，无后台轮询。
```

- [ ] **Step 16.3** 保持 `README.md` 中纯高亮揭示的说明（Step 9）与 `CHANGELOG.md` 的 `Unreleased` 结构；不新增版本号、不改安装/发布说明，不改 `docs/` 中其他已确认规格文件。

#### Reason

- 让用户理解看不见的性能治理不会改变交互，并让维护者知道哪些行为属于性能契约（例如 DOM 不卸载、缓存有界、失败可重试、宿主 URL 所有权）。
- 变更记录与实际落地步骤一一对应，便于后续回滚或拆分提交。

#### Risk

- README/CHANGELOG 文案不得过度承诺“FPS 一定提升”或“已实现全量虚拟化”；本计划只实现上述明确范围。
- 不把内部函数名、测试阈值和临时调查信息写入用户文档；设置开关文案沿用 Step 4 的固定文本。

#### Verification

```powershell
Select-String -Path README.md -Pattern "流式正文纯高亮揭示|长会话性能与资源管理"
Select-String -Path CHANGELOG.md -Pattern "shared frame|共享帧调度器|content-visibility|增量投影|视口懒加载|refreshProjections" 
git diff --check
```

预期：README/CHANGELOG 包含对应内容，无空白错误。

---

### Step 17

#### Target

- 生成产物：`lib/client.js`、`lib/host.js`（仅由 `npm run build` 写入）
- 全量验证、资源泄漏检查、计划记录与最终报告

#### Current Behavior

- 各步骤完成后 `lib/` 仍可能停留在旧构建；没有统一的最终验证结果，也没有更新 Changed Files Tracking 与 Execution Log。

#### Change

- [ ] **Step 17.1** 运行 `npm run build` 重新生成 `lib/client.js`、`lib/host.js`；禁止手工编辑构建产物。
- [ ] **Step 17.2** 运行语法检查、目标测试、全量测试并记录实际 PASS/FAIL/SKIP。
- [ ] **Step 17.3** 运行 `git diff --check`、`git status --short --branch`，确认只修改 §4 列表中的文件；若有构建器重写的其他 `lib/` 文件，先检查是否为本计划的预期产物。
- [ ] **Step 17.4** 更新本文档 `## 4. Changed Files Tracking`（按实际修改填 Action/Reason）与 `## Execution Log`（每个 Step 记录 Modified/Changes/Reason/Verification）。
- [ ] **Step 17.5** 若任何验证失败：先修复并重跑；若需要扩展范围或修改计划外文件，暂停并追加 `## Plan Adjustment`，等待批准后再继续。

#### Reason

- 浏览器/Node 测试大量从 `lib/client.js` 与 `lib/host.js` 加载真实产物，未构建会测试旧代码。
- 六项改动共享 body bus/scheduler 与多个缓存边界，必须做最终整体验证与资源清理检查，不能只靠单测拼接。

#### Risk

- 完整套件可能有既有环境失败/跳过（例如缺失 Edge、rc.2/rc.3 差异）；必须记录基线，不得将既有失败归咎或掩盖本次新增测试。
- 共享调度器、聊天行跳过、图片观察器和摘要缓存之间可能出现间接影响（如离屏行内图片 IO 不回调、切换模式后 rAF 残留）；目标浏览器回归必须覆盖组合场景。

#### Verification

```powershell
npm run build
node --check src/host.mjs
node --check src/notifications.js
node --check src/body.js
node --check src/client.js
node --check src/image-annotations-integration.js
node --check src/session-summary.js
node --check scripts/test-host-signatures.mjs
node --check scripts/test-client.mjs
node --check scripts/test-body-smoothing.mjs
node --check scripts/test-sidebar-recents.mjs
node --check scripts/test-image-annotations-integration.mjs

node --test scripts/test-host-signatures.mjs
node --test scripts/test-sidebar-recents.mjs
node --test scripts/test-image-annotations-integration.mjs

$env:DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright'
$env:DSC_BROWSER_CHANNEL='chrome'
$env:DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
node --test scripts/test-body-smoothing.mjs
node --test --test-name-pattern="streaming highlight reveal setting|notifications settings uses|notification retention selector|archived settings registers only the bundle config page|mountCodexBody installs one body mutation observer|header and body mount before inventory|summary projection refresh is single-flight|sidebar rows use CSS offscreen skipping" scripts/test-client.mjs

node --env-file=.investigation/local-render.env --run test
$hasCount = (Select-String -Path src/body.css,src/style.css,src/header.css -Pattern ':has\(' -AllMatches |
  ForEach-Object { $_.Matches.Count } | Measure-Object -Sum).Sum
Write-Host "plugin :has baseline count=$hasCount"
git diff --check
git status --short --branch
```

预期：

- 构建成功，所有新增/修改文件通过 `node --check`；
- 本次新增用例在实际有 Playwright/Chromium 的环境中执行并通过、无 skip；
- 既有 `test-body-smoothing.mjs`、`test-sidebar-recents.mjs`、`test-image-annotations-integration.mjs`、摘要 projector/facts 与设置页用例不回归；
- 记录实施前后插件 `:has(` 计数与是否合入补充方案 P0/P1；本计划新增 CSS 不得使该计数上升（与 §2.4 对照）；
- 完整测试套件结果如实记录；如存在环境性失败，逐项说明与本次改动无关的基线证据。

---

## 4. Changed Files Tracking

按实际工作树修改结果记录（`git status --short` 与最终 diff 核对；未修改文件不列入）：

| File | Action | Change |
| ---- | ------ | ------ |
| `src/host.mjs` | Modify | Host `Config` schema 新增 volatile `streamingHighlightReveal`（默认 `true`），与通知字段共享 schema |
| `src/notifications.js` | Modify | 设置卡新增纯高亮 Switch、能力提示/禁用与三字段保存错误映射 |
| `src/body.js` | Modify | 新增模式源/能力检测、高亮辅助与纯高亮引擎（会话基线、颜色标记回收）、互斥控制器、共享帧调度器、OFF 文本索引/慢帧降级、聊天行跳过高缓存；接入 `mountCodexBody` |
| `src/body.css` | Modify | 为 `[data-chat-flow-kind][data-dsc-chat-laid-out]` 增加 `content-visibility:auto` |
| `src/client.js` | Modify | 新增 `createSidebarProjectionCache` 并接入 `makeWorkspaceTree` 的成员/行/排序/项目顺序派生 |
| `src/style.css` | Modify | 为侧栏滚动树固定 30px 行增加 `content-visibility:auto` 与 `contain-intrinsic-size:auto 30px` |
| `src/image-annotations-integration.js` | Modify | 图片视口观察与懒加载、租约 LRU、targets/baseBytes 有界、token 反向索引与按需 recall；历史加载失败重试 |
| `src/session-summary.js` | Modify | 新增 `(binding, sessionId)` 刷新缓存、单飞、durable 事件失效与 scope 清理，替换两个 legacy 组件的重复 refresh effect |
| `scripts/test-host-signatures.mjs` | Modify | 新增 Host schema `streamingHighlightReveal` 合同测试 |
| `scripts/test-client.mjs` | Modify | 新增设置页 Switch 浏览器测试、侧栏 CSS 断言、摘要刷新缓存单测；更新 4 个既有摘要浏览器测试的 RPC 计数断言以匹配 TTL 缓存 |
| `scripts/test-body-smoothing.mjs` | Modify | 新增模式源、纯高亮/热切换/减少动效/会话基线、共享帧调度、文本索引缓存、聊天行跳过浏览器测试 |
| `scripts/test-sidebar-recents.mjs` | Modify | 暴露 `createSidebarProjectionCache` 并测试成员/行/项目顺序复用与重命名新鲜度 |
| `scripts/test-image-annotations-integration.mjs` | Modify | 新增加载租约 LRU 与视口懒加载测试；harness 增加可选 IntersectionObserver 与对象 ref 占位 |
| `README.md` | Modify | 更新默认纯高亮揭示/设置入口说明并新增长会话性能与资源管理说明 |
| `CHANGELOG.md` | Modify | 记录纯高亮开关、共享帧调度、聊天/侧栏跳过、图片懒加载、摘要缓存 |
| `lib/client.js` | Modify | `npm run build` 生成的客户端 bundle（禁止手工编辑） |
| `lib/host.js` | Modify | `npm run build` 生成的 Host 入口（禁止手工编辑） |
| `docs/plans/2026-12-17-codex-streaming-highlight-reveal-implementation-plan.md` | Add | 当前执行分支从 `main` 补入 Implementation Plan，并记录本次实际修改、验证结果与执行日志 |

---

## 5. Verification Checklist

### 5.1 主流程验证

- [ ] Host `Config` 导出 `streamingHighlightReveal: boolean, default true, volatile`，与现有 `notifications` / `notificationRetentionDays` 在同一 schema 中。
- [ ] 插件设置页（`plugins.bundle.config` 的 `page` 视图）出现「流式正文纯高亮揭示」Switch，位于现有三行之后。
- [ ] 表单 `ready && writable`、字段存在、浏览器支持 Highlight API 时 Switch 可用；loading/unavailable/readonly/字段缺失时不暗示可写。
- [ ] 点击 Switch 调用 `form.set('streamingHighlightReveal', next)`；保存期间禁用该行；Host 接受后快照与 Switch 一致；失败显示 `无法更改流式正文纯高亮揭示：...` 且实际值不变。
- [ ] 浏览器支持且配置为 `true` 时，正文进入 `highlight` 模式：`body[data-dsc-stream-reveal="highlight"]`、专属 `<style data-dsc-reveal-highlight>`、流式追加产生 8 档 `CSS.highlights` 范围和 `data-dsc-reveal-run` 承载元素。
- [ ] ON 模式流式追加期间：不创建 `.dsc-body-smooth-clip`/`.dsc-body-edge-viewport`，不写 `max-height`，无 `Range.getClientRects` 光标定位调用；文本立即完整存在于 DOM。
- [ ] 开关关闭后切到 `smooth`：高亮专属样式、`dsc-reveal-step-*` 注册表条目、`data-dsc-reveal-run`、`--dsc-reveal-color`、高亮 rAF/观察器全部清除；裁剪引擎恢复并 reveal 新文本。
- [ ] 流式进行中 OFF→ON、ON→OFF、连续快速切换：旧引擎立即停止、新引擎生效；当前文本不重放、不闪、不丢滚动位置；旧引擎与新引擎从不同时运行。
- [ ] 高亮淡入结束/隐藏/切会话后，活动范围归零且 `data-dsc-reveal-run`/`--dsc-reveal-color` 被移除；进入另一个 `data-conversation-session` 时不重放历史文本；`colors.remove()` 后再次追加能重新写入标记与颜色。
- [ ] 模式源 `dispose()` 同时解绑表单订阅并释放 `ctx.inject(['configForms'])` fiber；迟到的 configForms 绑定不会在销毁后残留监听。
- [ ] 共享帧调度：每个 `mountCodexBody` 实例只创建一个 `createBodyFrameScheduler()`；同帧所有任务先执行 `read` 再执行 `write`；任务可取消，错误隔离，隐藏页/卸载后无残留 rAF。
- [ ] OFF 裁剪引擎通过共享调度器取帧；同一宿主 mutation 批次跨多个揭示帧复用文本节点索引（`dscBodyCharRect` 的索引构建次数不随揭示帧数增长）；连续 4 个 >50ms 慢帧后进入降级，正常帧不触发。
- [ ] 聊天行跳过：已布局离屏行得到 `data-dsc-chat-laid-out` 与内联 `contain-intrinsic-size:auto Xpx`，computed `content-visibility:auto`；重挂载命中高度缓存；流式/用户/隐藏/嵌套/活动/tooltip 行保持未标记；DOM 行数不变。
- [ ] 左侧树：成员结构/字段值未变时成员索引复用；workspace 标题/path 改名后 owner 对象刷新（搜索/悬浮显示新值）；未变行对象与排序/项目顺序按签名复用且项目顺序映射到当前行对象；真实浏览器中 `.dsc-thread`/`.dsc-project` 的 computed `content-visibility:auto` 且行高仍为 30px；行数不变。
- [ ] 图片：视口外历史图片不调用 `loadImage`、不安排 recall；进入视口后同 key 只加载一次并共享 Promise/租约；无 `IntersectionObserver` 时兼容立即加载；宿主 URL 未被 revoke。
- [ ] 图片 targets/baseBytes/加载租约均有界（targets 512、baseBytes 16、imageLeases 64 LRU）；卸载/插件销毁后 observer、租约、targets、token 索引、原图缓存清空。
- [ ] 右侧摘要 `refreshProjections` 在同一 `(binding, sessionId)` TTL 内只调用一次；同一 binding 的不同 session 各自分桶；并发消费者共享在途 Promise；失败清除可重试；不同 binding 隔离；durable 事件失效后在途结果不复活；无后台定时器。

### 5.2 关联流程验证

- [ ] `mountCodexBody` 仍只创建一个 `document.body` MutationObserver，并继续挂载展开动画、思考标题、工具入场、消息折叠、`turn-process`。
- [ ] 既有 `scripts/test-body-smoothing.mjs` 的裁剪平滑测试全部保持通过（OFF 兼容路径未回归）。
- [ ] 既有归档设置、系统通知、通知保留期限设置测试全部通过；添加新行未破坏既有行索引/样式/错误文案。
- [ ] `presentationFixture` 生命周期测试通过（主体在所有 inventory 状态下保持挂载；卸载后样式/属性/slot 清理）。
- [ ] 减少动效下两套引擎都不产生持续动画；恢复 `no-preference` 后新追加文本按模式处理，不重放旧文本。
- [ ] 其他插件已注册的 `CSS.highlights` 条目在 ON/OFF/卸载全过程保持不变。
- [ ] `mountBodyMessageFold`、展开动画、思考标题、工具入场与 `turn-process` slot 不受共享调度器/行跳过影响；既有 message-fold/reasoning/work-steps 浏览器测试不回归。
- [ ] 聊天行跳过与高亮/裁剪揭示共存：流式行任何时候不被标记；流式结束后可重新测量；隐藏/折叠切换能取消旧标记并恢复布局。
- [ ] 既有 `scripts/test-sidebar-recents.mjs` 的拖拽/排序/归档/置顶/搜索/折叠行为全部保持；新增缓存不改变行 DOM 顺序。
- [ ] 图片批注既有 prepare、draft 替换、清除、recall、多会话隔离、烧录、禁用清理测试全部通过；无 IO 的 VM harness 仍按原有可见语义加载。
- [ ] 摘要既有 `createSummaryFactsProjector`、`collectSummaryChatFacts` 与摘要 UI 生命周期测试保持通过；缓存层不改变摘要数据内容。

### 5.3 边界情况验证

- [ ] `configForms` 不可用、`configForms.get` 缺失、表单 `loading`、`unavailable`、只读 `writable: false`、字段缺失：运行时保持/回退 `smooth`，不抛错。
- [ ] 浏览器缺少 `CSS.highlights`、`Highlight` 或 `StaticRange`：高亮引擎不安装，控制器回退 `smooth`；设置页显示不可用说明并禁用 Switch。
- [ ] 表单被替换或卸载：旧绑定上的迟到回调不影响新绑定；模式回到 `smooth`；不保留旧 form 监听。
- [ ] 文本被宿主整体重写/缩短/替换节点：活动高亮范围不残留、不越界、不映射错误；下一次纯追加重新开始淡入。
- [ ] 批量追加超过 `burstLimit`（8000 字符）或活动 run 达到 `maxActiveRuns`（512）：不无限累积，直接呈现全色/进入下一批次。
- [ ] 会话切换、隐藏标签页、恢复可见：隐藏时停帧清范围；恢复时建立当前文本基线，不重放历史。
- [ ] 插件卸载/`mountCodexBody` effect 清理：高亮样式、自有注册表条目、`data-dsc-stream-reveal` 恢复、块级 fade class/定时器、颜色变量全部清理。
- [ ] 连续快速切换多次后无残留 rAF、observer、timer、style、裁剪 DOM 或高亮条目。
- [ ] 帧调度任务在 `read` 或 `write` 中抛错不阻断同帧其他任务；取消任务后不再执行；`scheduler.dispose()` 后无帧回调。
- [ ] 高亮引擎：新会话/恢复可见建立新基线不重放；淡入结束调用 `colors.remove()` 并重置 `seen` 缓存；随后新 run 仍会重新设置承载元素标记与颜色变量。
- [ ] 聊天行宽度变化经 140ms 稳定后才清空高度缓存并重排；流式开始/结束、`hidden`/`data-turn-process-hidden` 翻转、`data-conversation-scroll` 替换均正确取消/恢复标记。
- [ ] 左侧树同一 session 出现在多个 workspace 时，行缓存按 `(sessionId, workspaceId)` 隔离，不串标题/归属；workspace 标题/path 变化必须刷新 owner 对象并使搜索/悬浮显示新值，值未变时复用成员索引；同长度换 ID 不得沿用旧行顺序。
- [ ] 图片 `IntersectionObserver` 不可用、加载失败、重复挂载、超过 LRU 上限、卸载/会话清理、target 超 512；`sessionId/source` 从空到有或目标替换时重新观察视口；无 ref 不得被误判为可见；失败后重试能重新发起加载，旧失败 Promise 不被当成成功。
- [ ] 摘要刷新 TTL 过期、失败后重试、不同 binding、同一 binding 多 session、并发消费者、面板关闭重开、在途失效不复活、durable 事件失效、scope abort 释放事件订阅；不使用 `setInterval`/后台轮询，不保留大对象或 DOM。

### 5.4 Test

```powershell
npm run build
node --test scripts/test-host-signatures.mjs
$env:DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright'
$env:DSC_BROWSER_CHANNEL='chrome'
$env:DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
node --test scripts/test-body-smoothing.mjs
node --test scripts/test-sidebar-recents.mjs
node --test scripts/test-image-annotations-integration.mjs
node --test --test-name-pattern="streaming highlight reveal setting|notifications settings uses|notification retention selector|archived settings registers only the bundle config page|mountCodexBody installs one body mutation observer|header and body mount before inventory|summary projection refresh is single-flight|sidebar rows use CSS offscreen skipping" scripts/test-client.mjs
node --env-file=.investigation/local-render.env --run test
```

- 记录完整测试的 pass/fail/skip 数；浏览器/宿主缺失导致的 skip 或既有环境失败必须单独注明，不能宣称为本次通过。
- 本次改动涉及的 Host schema、设置页、模式源、高亮引擎、控制器、帧调度、聊天行跳过、侧栏缓存/CSS、图片租约/懒加载、摘要单飞用例不得 skip。

### 5.5 Build

- [ ] `npm run build` 成功，输出 `Built @anthony/dsh-codex-style@0.6.0`（版本未改）。
- [ ] `lib/client.js`、`lib/host.js` 与源文件一致，只由构建脚本生成。
- [ ] 检查 `git diff --stat` 未出现计划外生成物或无关文件变化。

### 5.6 Lint

- [ ] 本仓库 `package.json` 无独立 lint 脚本；执行 `git diff --check`，无空白/冲突标记错误。
- [ ] CSS 守卫（与补充方案 P1 对齐）：本计划新增的高亮/行跳过/侧栏 CSS 不包含 `:has(`，尤其不得新增 `body:has(...)`；记录实施前后的插件 `:has(` 计数作为 §2.4 基线证据。
- [ ] 人工检查新增代码遵循现有风格：两空格缩进、单引号、无新增依赖、无未使用变量、`console.error` 仅用于已有错误隔离模式。
- [ ] 确认没有生产调试全局、测试后门、`TODO`/`TBD` 残留。

### 5.7 Typecheck

- [ ] 本仓库为纯 JavaScript、无 TypeScript/`tsconfig` 类型检查脚本；逐个执行 `node --check src/host.mjs`、`src/notifications.js`、`src/body.js`、`src/client.js`、`src/image-annotations-integration.js`、`src/session-summary.js` 及对应测试文件的语法检查。
- [ ] 构建脚本内的 `new Script(output)` 校验通过，所有跨文件函数名/常量名一致：
  - `dscBodyHighlightSupported`（`notifications.js` 调用，`body.js` 声明）；
  - `DSC_BODY_REVEAL_MODE_ATTR`、`mountStreamingRevealController`、`createStreamingRevealModeSource`、`mountBodyHighlightReveal`；
  - `dscBodyTextIndex`、`createBodyFrameScheduler`、`mountChatRowSkip`、`createSidebarProjectionCache`；
  - `imageAnnotationIntegrationCreateImageLeaseCache`、`imageAnnotationIntegrationUseNearViewport`、`imageAnnotationIntegrationTouchTarget`、`imageAnnotationIntegrationIndexTarget`；
  - `createSummaryProjectionRefresher`、`summaryProjectionRefresher`、`useSummaryProjectionRefresh`；
  - 参数/返回值：`source { getSnapshot(), subscribe(), dispose() }`，引擎返回 `stop: () => void`，控制器返回 `{ dispose() }`。

---

## Plan Adjustment

### Plan Review 自检修正（2026-12-17，尚未进入 Coding）

本轮只修正计划文档，没有修改产品源码、测试源码或 `lib/`。原计划 / 新发现 / 修正如下：

1. **补充方案对齐：** 原计划只引用 `performance-solution`，未纳入并行补充方案 `performance-addendum-2026-12-17-css-invalidation-and-sodium.md` 的前置关系。新增 §2.4/§3 前置说明：补充方案 P0/P1 的 `:has()` 失效治理作为测量前置或并行项；本计划不新增任何 `:has()`；`content-visibility` 宿主行跳过与慢帧降级按已确认六项/原始方案保留并写明与补充方案 §8 的边界及 HOLD 条件；Projector 能力缓存因缺少 provenance 合同继续 HOLD、不纳入本计划。
2. **Step 3 模式源：** `dispose()` 只解绑了当前表单监听，没有释放 `ctx.inject(['configForms'])` 的 fiber；若源销毁后 configForms 才到达，仍可能重新绑定。修正为捕获并释放 inject disposer，并让测试断言表单订阅数归零与 fiber 已释放。
3. **Step 6/7 高亮引擎：** 原 `dscBodyCreateRevealColors.publish` 在空元素集直接返回且 `seen` 缓存未失效，导致淡入结束后 `data-dsc-reveal-run`/`--dsc-reveal-color` 长期残留、甚至清理后复用旧 set 不重写标记；原高亮引擎也没有按 `data-conversation-session` 识别新会话，切会话首次出现的流式根会错误重放前 200 字。修正为活动集合回收 + `clearRuns()`/`paint` 结束时 `colors.remove()` + `seen` 重置，并加入 `seenViews` 基线逻辑与对应浏览器测试。
4. **Step 11 裁剪缓存：** 原文把两处 `dscBodyCharRect` 都写成 `let rect = ...`，第二处位于 `if (index >= 0)` 后会造成非法语法；修正为只在原调用追加第三参数。慢帧采样插入位置明确为 `if (!states.size) return;` 之后、帧预算判断之前；同时说明为保持 OFF 时序等价，平滑内部原有读写顺序保留在 scheduler 的 `write` 任务内。
5. **Step 13 侧栏缓存：** 原 `memberships` 只按 IDs 缓存并返回旧 workspace 对象，改名/改 path 后搜索、悬浮卡和分组会显示旧值；原 `ordered` 的 `byId.get(...) ?? row` 会在同长度换 ID 时保留旧行；原 `projectOrders` 在标题变化时缓存签名不变却返回旧行对象。修正为成员签名包含标题/path（值相同复用、值变重建）、`ordered` 严格检查 ID 集合、`projectOrders` 缓存排序 ID 并映射到当前行对象；同步更新测试覆盖重命名后的成员/项目顺序新鲜度。
6. **Step 14 图片视口：** 原 hook 只依赖 `[runtime]`，当 `sessionId/source` 从空到有或 ref 首次挂载时不会重新观察；无 ref 时还错误回退为可见。修正为 `useNearViewport(runtime, ref, watchKey)`，存在 IO 时先 `setNear(false)`、target key 变化重新观察；并在测试夹具的迷你 React `materialize` 中为对象 ref 提供占位目标，避免给生产 hook 加测试后门。
7. **Step 15 摘要刷新：** 原缓存只按 binding 键并在 session 不匹配时覆盖，不能正确表示 `(binding, sessionId)`；原 `invalidate` 后在途 Promise resolve 会重新写回过期缓存；原 hook 也没有利用 `binding.eventSource` 失效与 scope abort 清理。修正为 `WeakMap<binding, Map<sessionId, entry>>`、在途失效不复活、失败删除可重试、事件源 durable 事件失效、scope abort 释放订阅，并扩充单测。
8. **Step 12 行跳过：** 明确与补充方案 §8 的冲突处理——保留用户六项第 2 项确认的机制，但独立可关闭并按焦点/选区/查找/滚动锚定/tooltip 回归设 HOLD 门；新增 CSS 不含 `:has()`。

### 执行期调整记录（2026-12-17，Coding 中）

1. **既有摘要浏览器测试断言与 Step 15 新缓存语义冲突：**
   - 原计划：Step 15.3 只列出新增刷新器单测，要求既有摘要生命周期用例保持通过。
   - 新发现：4 个既有浏览器测试（`summary detaches its panel until data is renderable`、`summary toggle remembers manual visibility independently of the default and other sessions`、`summary follows only the visible session and recovers after binding changes`、`summary subagents keeps navigation and focus scoped during live changes`）的 `window.refreshes` 断言假设每次重开/reset/切回都会重新调用 `refreshProjections`；这与 Step 15 明确要求的“TTL 内同一 `(binding, sessionId)` 不重复 RPC”相冲突。
   - 调整：只更新这 4 个测试的刷新次数断言为缓存后的预期（例如 `a,b,b,b,b` → `a,b`），保留面板显隐、焦点、chat reader 与绑定替换数据新鲜度断言；新增 Step 15.3 刷新器单测继续锁定失效/重试/在途不复活语义。属于 `scripts/test-client.mjs`（Plan §4 已列文件）内部的测试期望校正，没有扩大产品修改范围。
2. **执行分支补齐计划文档：** 当前 `codex-local-rendering` 分支不包含 `docs/plans/2026-12-17-codex-streaming-highlight-reveal-implementation-plan.md`（仅 `main` 的 docs 提交含该文件）；为完成用户要求的 Changed Files Tracking / Execution Log 更新，从 `main` 将该文档补入当前分支并更新实际记录。产品源码与 `main` 一致，无接口设计变化。

### 执行期调整规则

执行过程中若出现以下任一情况，必须先在本节记录“原计划 / 新发现 / 为什么调整 / 新增修改范围”，暂停并等待用户确认后再继续：

- 需要修改 §4 之外的文件或新增依赖；
- 宿主 `Config` / `configForms` / `plugins.bundle.config` 的实际契约与 §2.1 不符；
- 纯高亮引擎无法在真实 DSH Chromium 中用现有公开 DOM 标记识别流式根，或必须改变 `createMutationBus` / `dscBodyCollectUnits` 才能工作；
- 测试显示切换存在历史重放/裁剪残留，且修复必须改变其他正文效果。
- 宿主聊天行 DOM 契约（`[data-chat-flow-kind]` / `[data-chat-node-key]` / `[data-streaming]` 等）与 §2.1 不符，或 `content-visibility` 破坏焦点/拖拽/浮层且不能通过排除规则解决；
- 图片视口懒加载与真实宿主 `loadImage` URL 所有权/IO 行为不符，或需要改动 Remote/批注协议；
- 摘要 `refreshProjections` 的宿主调用语义/绑定生命周期与 §2.1 不符，或 TTL 缓存无法在不改变摘要正确性的前提下复用。

---

## Execution Log

> 执行分支：`codex-local-rendering`（用户指定在本分支直接执行）；执行前工作树干净，源码与 `main` 一致。

### Steps 1–8 Completed（设置与双揭示引擎）

Modified:

- `src/host.mjs`、`src/notifications.js`、`src/body.js`
- `scripts/test-host-signatures.mjs`、`scripts/test-client.mjs`、`scripts/test-body-smoothing.mjs`

Changes:

- Host `Config` 新增 volatile `streamingHighlightReveal`；设置页新增 Switch 与错误映射。
- 新增高亮能力检测、模式源（含 `ctx.inject` fiber 释放）、高亮辅助/引擎（会话基线、8 档范围、颜色标记回收、块级淡入、慢帧让步）、互斥控制器与 `mountCodexBody` 接线。

Verification:

- `node --check` 上述源文件/测试：PASS
- `node --test --test-name-pattern="streamingHighlightReveal" scripts/test-host-signatures.mjs`：1 pass
- `DSC_BROWSER_CHANNEL=chrome node --env-file=.investigation/local-render.env --test --test-name-pattern="streaming highlight reveal setting|notifications settings uses|notification retention selector" scripts/test-client.mjs`：3 pass
- 全量 `scripts/test-body-smoothing.mjs`：27 pass / 0 fail

### Steps 9–10 Completed（Phase A 文档与构建检查点）

- 更新 `README.md`、`CHANGELOG.md`；`npm run build` 成功；Host schema、设置页与 `mountCodexBody` 单 MutationObserver 用例通过。

### Step 11 Completed（共享帧调度 + OFF 文本索引/降级）

Modified:

- `src/body.js`、`scripts/test-body-smoothing.mjs`

Changes:

- 新增 `createBodyFrameScheduler()`（read→write、取消、错误隔离）、`dscBodyTextIndex`/`dscBodyCharRect` 缓存；`mountBodySmoothing` 接入调度器、连续慢帧降级加速；高亮/控制器接入同一 scheduler；`mountCodexBody` 创建单 scheduler。

Verification:

- `DSC_BROWSER_CHANNEL=chrome node --env-file=.investigation/local-render.env --test --test-name-pattern="shared frame scheduler|clip reveal caches the text-node index|pure highlight reveal|reveal mode switching" scripts/test-body-smoothing.mjs`：6 pass / 0 fail

### Step 12 Completed（聊天行 CSS 跳过 + 高度缓存）

Modified:

- `src/body.js`、`src/body.css`、`scripts/test-body-smoothing.mjs`

Changes:

- 新增 `mountChatRowSkip(bus, scheduler)`、4096 LRU 高度缓存、140ms 宽度/字号稳定重排与流式/用户/隐藏/嵌套/活动/tooltip 排除；`BODY_MUTATION_ATTRIBUTES` 增加 `data-turn-process-hidden`；`mountCodexBody` 注册；新增仅已布局行生效的 `content-visibility:auto`。

Verification:

- `DSC_BROWSER_CHANNEL=chrome node --env-file=.investigation/local-render.env --test --test-name-pattern="chat row skipping" scripts/test-body-smoothing.mjs`：1 pass / 0 fail

### Steps 13–15 Completed（侧栏、图片、摘要）

Modified:

- `src/client.js`、`src/style.css`
- `src/image-annotations-integration.js`
- `src/session-summary.js`
- `scripts/test-sidebar-recents.mjs`、`scripts/test-client.mjs`、`scripts/test-image-annotations-integration.mjs`

Changes:

- 侧栏：`createSidebarProjectionCache` 接入成员/行/排序/项目顺序派生；滚动树固定 30px 行 CSS 跳过。
- 图片：历史图片视口观察与懒加载、加载租约 LRU（64）、targets≤512/baseBytes≤16、token 反向索引、失败不缓存、运行期 observer 释放。
- 摘要：`(binding, sessionId)` TTL 缓存 + 单飞、在途失效不复活、durable `eventSource` 失效、scope abort/卸载释放；两个 legacy 组件复用；4 个既有浏览器测试的 RPC 次数断言按缓存语义更新。

Verification:

- `node --test scripts/test-sidebar-recents.mjs`：70 pass / 0 fail
- `node --test scripts/test-image-annotations-integration.mjs`：36 pass / 0 fail
- `DSC_BROWSER_CHANNEL=chrome ... node --test --test-name-pattern="summary projection refresh is single-flight|summary capability workload|summary facts projector|sidebar rows use CSS offscreen skipping" scripts/test-client.mjs`：7 pass / 0 fail
- 4 个更新后的摘要浏览器用例单独复跑：4 pass / 0 fail

### Step 16 Completed（文档）

- `README.md`、`CHANGELOG.md` 补充长会话资源说明与五项性能治理条目。

### Step 17 Completed（最终构建与验证）

- `npm run build`：成功（`Built @anthony/dsh-codex-style@0.6.0`，client 1,238,210 bytes）
- 全部修改的源/测试文件 `node --check`：PASS
- `git diff --check`：PASS
- `scripts/test-host-signatures.mjs`：13 pass / 6 skip / 0 fail（skip 为未提供已安装宿主夹具）
- `scripts/test-body-smoothing.mjs`：27 pass / 0 fail
- `scripts/test-sidebar-recents.mjs`：70 pass / 0 fail
- `scripts/test-image-annotations-integration.mjs`：36 pass / 0 fail
- 关联套件：`test-image-annotations.mjs` 36 pass、`test-image-annotations-host.mjs` 43 pass、`test-notifications-host.mjs` 24 pass、`test-body-message-fold.mjs` 8 pass、`test-body-reasoning.mjs` 1 pass、`test-body-work-steps.mjs` 3 pass、`test-body-markdown.mjs` 2 pass
- 完整 `npm test`（显式加载 `.investigation/local-render.env`）：**833 tests / 814 pass / 19 fail / 0 skip**；剩余 19 个失败均为既有环境/宿主版本差异（已安装 rc.3 与测试期望 rc.2/rc.1 的窗口、归档、settings launcher、conversation surface 契约），本次涉及的设置、双揭示、调度、行跳过、侧栏、图片、摘要用例均通过。
