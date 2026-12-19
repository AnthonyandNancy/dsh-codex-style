# 会话帧率、会话切换卡顿与渐进加载调研

- **日期：** 2026-12-18（Asia/Singapore）
- **范围：** `@anthony/dsh-codex-style` 0.6.0 主分支工作树（HEAD `9f17996`），以及本机安装版 DSH Desktop `0.3.0-rc.3` 的宿主客户端/会话控制器源码；仓库正式旧环境仍为 `0.3.0-rc.2`，两者结论分开看待。
- **问题：**
  1. 在“等价方法、等价效果”前提下，从帧率、动画合帧、批处理、渲染调度等角度寻找最优方案；
  2. 定位真实存在的“切换会话卡顿、帧率跌到约 1 FPS”的根因；
  3. 评估“切换后先预加载/挂载一部分，再慢慢补齐”的可行性、收益边界和二阶/三阶影响。
- **约束：** 不改变可见样式、动画节奏、文案、DOM 顺序、ARIA、焦点、滚动锚定、输入法、拖放和宿主动作语义；不修改宿主安装包；不在插件里卸载/池化宿主 React 聊天行；不以固定延迟、降帧、节流语义事件掩盖卡顿。
- **本轮性质：** 调研、源码核查、隔离夹具实验与方案设计；未修改产品源码、构建产物或正式测试。诊断原型只存在于被忽略的 `.investigation/research-2026-12-18/` 中。

---

## 0. 结论摘要

### 0.1 最重要结论

**“会话切换掉到 1 FPS”不是单一 bug，而是宿主全量挂载 + 会话历史窗口缺少重量预算 + 插件残余强制布局三者叠加的结果。** 帧率/“动画合帧”只能是结果指标，不能作为根因指标；在当前实现中，把多个 rAF 合并成一个并不能解决单次提交本身远超 16.7ms 的问题。

1. **宿主是上限的决定者。**
   - DSH `0.3.0-rc.3` 的 `ChatView` 对已加载 `entries` 全量 `entries.map(...)` 挂载；转写列表没有虚拟化、没有 `content-visibility`。唯一的 `useVirtualizer` 只用于右侧轮次导航条，而且 `measureElement` 固定返回间距。
   - 客户端首次打开会话请求 `HISTORY_PAGE_OPTIONS = { maxMessages: 500, turnWindow: { minMessages: 50, minTurns: 2 } }`。Host 的 `paginate()` 只按 `user/message`、`assistant/message` 计数，并在 `turnWindow` 满足时停到 turn 边界，最后返回 `events.slice(cut, end)`。因此常规多轮会话通常只取尾部约 50 条消息 / 2 个 turn；但 `maxMessages:500` 仍是上限：历史中不足两个 turn 边界（例如少数超长 turn）时可一路取到 500 条消息；当消息/turn 更少时则取回从 0 开始的整段历史。关键缺口是**没有事件数/字节数/DOM 重量预算**——即便 50 条消息的尾页，窗口内所有事件（工具结果、`request/header` 等）仍会一起进入 wire 和客户端视图。
   - `ConversationBinding.foldWindow()` 在重新保留 `conversation` facet 时同步折叠整个当前事件窗口；冷会话的快照到达后同样要对整个窗口做 `replaceWindow` 重建（高频率流式更新才走三 rAF 合批）。`inspectRequestPrompt()` 会在每个 `request/header` 上对前后 `tools` 数组做 `JSON.stringify` 比较。两者都会在切换路径上随会话规模增长。
2. **DSH 已经内建了一版“保留一部分、其余按需加载”。**
   - `RecentSessionViews` 默认保留最近 10 个（`recentViewLimit` 默认 10）不需要关注的会话，且保持连接；离开主视图时 `releaseConnectionWork()` 调用 `session.bufferOlder()`：把 `eventSource` 裁剪到尾部一页（约 50 条消息 / 2 个 turn），更早事件移到 `SessionEventStream.buffered.records` 内存缓冲，标记 `historyWasPartial` / `hasMore`。
   - 切回这些会话时通常只折叠/挂载尾页（`tailPageStart` 找不到 2-turn 边界时仍会是整个窗口），旧页在用户滚到顶部时通过原生 `loadOlder` 从内存缓冲或 Host 取回。**因此不能在插件里再实现一套会话预加载/挂载，否则会与宿主保留机制重复计数、重复建流和抢占主线程。**
   - 现有机制仍有两个缺口：**首次访问/被淘汰的会话**仍按同一消息/turn 预算一次性打开并折叠一个完整窗口（常见约 50 条消息 / 2 turns；稀疏 turn 时可扩到 500 条），`loadOlder` 网络页沿用同一规则；窗口和尾部裁剪都以“消息/turn 数”而不是事件数/字节数/DOM 重量计量。
3. **插件 `:has()` 失效域治理已经解决了最大的一阶放大，但会话切换仍有确定性残余成本。**
   - 上次样式等价改造（`8ac4cfc`）已把真实切换 trace 的 `BODY` 子树失效从 56 次降到 0，样式重算约 1618ms → 116ms（详见 `docs/plans/2026-12-18-codex-session-switch-style-equivalence-implementation-plan.md`）。
   - 在等价于“首次切换到未访问过的 160 轮重会话”（约 9.2k DOM、800 个 flow 行）的自建隔离夹具上，当前实现首帧 P50 约 **620ms**（约 1.6 FPS，已复现“1 FPS 级”体验）；主线程火焰显示：React/Markdown 约 330ms，**`ThreadTitle` 同步测量约 144ms**，**消息折叠 `scanAll → decide` 约 123ms**，MutationBus 各订阅者同步处理约 26ms。它们不是同一时间简单相加的线性账单，但都是切换路径上可归因的大块成本。
   - 只把**标题测量改为读→写分批/合帧**、**消息折叠改为批量读→批量写并缓存 CSS 常量**（均为诊断原型，未改产品）后：
     - 160 轮冷切换首帧 P50 **620 → 484ms**，最大帧 P50 **201 → 62ms**，样式重算 **257 → 113ms**；
     - 120 轮热切换 5 次随机化试验：帧间隔 P95 **76 → 24ms**，>50ms 帧 **4 → 0**，样式重算周期 **116 → 32**，布局耗时约 **−62%**；
     - 测试状态中折叠数量/折叠高度/滚动高度完全一致，标题 `data-overflow`、位移与时长逐项一致。
4. **“预加载一部分，再慢慢加载”要区分“预取数据”和“后台挂载 DOM”。**
   - 在 160 轮夹具上模拟：先挂载最新 8 轮，再按 8 轮/批在后台补齐到 160 轮，首帧从约 **430ms 降到约 83ms**，但后台补齐过程仍出现 **约 73ms 的帧 P95**，总任务反而从约 802ms 增至约 1027ms；4 轮/批更平滑（帧 P95 约 49ms）但总任务约 1444ms、完成时间约 1.4s；16 轮/批完成更快（约 688ms）但帧 P95 约 107ms。
   - 如果后台补齐时已挂载行不能保持稳定的元素/属性身份（无法命中宿主 `React.memo`），同样的 8×8 方案帧 P95 恶化到 **160ms**、完成时间 **1.9s**。因此“慢慢加载”只有在**先预取数据、渲染按需/分块、已挂载行稳定 memo、且最好有虚拟化**时才成立；无脑后台预挂载会把一次大卡顿换成持续 1 秒的中等卡顿，并增加总工作量。
5. **动画不是本次 FPS 的首要矛盾。**
   - 在夹具中注入 0 / 40 / 160 个活跃的 tool shimmer 动画，帧 P95 都约 17–18ms，没有观测到 CSS 动画本身把帧率打到 1 FPS；当前插件的大头是强制同步布局、重复样式/布局周期和 React 全量挂载，而不是 CSS keyframes 数量。应当“合帧”的是**同一帧里的重复读写/重复提交**，不是降低动画帧率或删动画。
   - 浏览器侧的可迁移原则：用 `content-visibility: auto` + `contain-intrinsic-size` 跳过离屏渲染，用 LoAF/`forcedStyleAndLayoutDuration` 归因慢帧，用 `scheduler.postTask` / `scheduler.yield()` 做非紧急分片，避免在主线程同步循环里做重活；CSS 动画尽量只动 `transform`/`opacity`，但只有在像素级等价时才能改实现。

### 0.2 推荐决策

最优解是**分层、按所有权分工的组合方案**，不是单点“银弹”：

| 层级 | 做什么 | 预期直接效果 | 二阶/三阶代价 | 决策 |
|---|---|---|---|---|
| **L0 已完成** | 去掉插件热路径 `body:has()` / `:has()`，样式等价 | 消除整树样式失效（前述 56→0） | 已承担状态标记契约与等价测试 | **保持** |
| **L1 插件立即做（严格等价优先）** | 标题测量读写分批/微任务合帧；消息折叠常量缓存 + 读→写分批 + 滚动条几何回退；继续保留行跳过；把非紧急观察者工作迁到统一帧调度器 | 热切换帧 P95 约 −2/3，首帧约 −20%，强制样式/布局周期显著下降 | 中低；需要滚动条/折叠语义与首帧时点回归 | **推荐立即立项** |
| **L2 宿主中短期（高收益）** | 按事件/字节/行数自适应缩小首次打开窗口；把“后台预加载”限定为**数据入缓冲、不挂载 DOM**；对保留会话的 window/buffer 做字节上限；对背景运行会话限制非视图事件堆积；`request/header.tools` 用哈希摘要 + 详情按需读取；只读 catalog RPC 单飞/缓存 | 冷切换数据量与折叠成本降到与视口相关；后台会话不再无限堆积；工具 schema 的传输/序列化大幅减少 | 中；涉及会话分页连续性、轮次导航、缓存失效、内存预算与跨版本契约 | **推荐作为下一阶段主线** |
| **L3 宿主结构性（60fps 的终局）** | `ChatView` 端锚定、可变高虚拟化；保留流式根/焦点/选区；浏览器查找与可访问性方案明确产品取舍；宿主接管行高缓存，插件行跳过自动退场 | 挂载/布局/React 成本从 O(全部历史) 变为 O(视口 + 预取) | 高；滚动锚定、Find in Page、复制、可访问性、键盘导航、插件兼容与长期维护成本最高 | **必须与宿主上游推进；插件不越界卸载 React 行** |
| **L4 条件/不推荐** | 插件 monkey-patch `SessionEventStream`/`fetch`/`WebSocket` 改窗口；未访问行用统一估值 `content-visibility`；重写动画属性为 transform | 可在旧宿主上快速拿到部分收益 | 高；版本脆弱、与其它插件叠加、会破坏分页连续性或滚动几何 | **默认不做；仅作为可选伴生插件/上游修复，严格版本门控与连续性测试** |

**一句话版本：** 先把插件自己的强制布局和重复写消掉（低风险、已量化），再让宿主按“工作集/重量预算”打开会话并把后台加载放在数据层，最后用宿主虚拟化把 DOM/React 工作集限制在视口附近；任何“全局 rAF 合帧”或“后台慢慢挂满历史”都只是成本转移，不是根治。

---

## 1. 第一性原理：卡顿到底是什么

### 1.1 帧预算与队列模型

在 60Hz 显示器上，一帧只有 16.7ms；120Hz 约 8.3ms；240Hz 约 4.2ms。一次会话切换的关键路径可以写成：

```text
切换输入（点击/键盘/导航）
  → 会话数据准备（RPC / 已保留窗口 / fold）
  → 状态发布
  → React render + commit（创建/更新 DOM）
  → 样式计算（RecalcStyle）
  → 布局（Layout）
  → 绘制与合成
  → 首个可见帧
  → 后续动画/补齐工作
```

主线程总成本近似为：

```text
主线程成本
≈ React/JS 计算（事件解码、Markdown、分组、插件扫描）
+ Σ（样式失效域 × 规则匹配成本 × 失效次数）
+ Σ（强制布局读取 × 覆盖的节点数 × 次数）
+ 绘制/合成与 GC
+ 后台流事件/预取/定时器竞争
```

一帧的帧间隔等于“本帧主线程工作 + 等待下一帧”的结果。**现代浏览器可以选择丢帧，但不能把 100ms 的主线程任务压缩进 16.7ms**。因此：

- 当单次同步工作只有 10ms 时，合并调度、减少多次读写可以显著避免超过预算；
- 当单次同步工作已经是 300–1000ms（全量挂载、全量样式重算、全量折叠/测量）时，rAF 合帧无法把它变小，只能让同样的工作量以更少的帧提交；用户仍会看到长帧/冻结；
- 后台“慢慢加载”如果不减少总工作，只是把 1 个 330ms 长任务摊成 20 个 50–100ms 帧；这会改善“是否完全冻结”，但会拉长不流畅期并增加总工作量。

### 1.2 两种“等价”的边界

需要区分三类等价，避免在“等价效果”上偷换概念：

| 级别 | 定义 | 可接受做法 | 风险 |
|---|---|---|---|
| **严格等价** | 任何帧的计算样式、几何、滚动高度、动画相位、焦点、ARIA、Find/选区/复制结果一致 | 读写分批、同值写保护、常量缓存、按可见性跳过真正不可见的布局/绘制、相同选择器结果的状态标记 | 低；需状态矩阵和逐帧验证 |
| **稳态等价、过渡可收敛** | 最终画面/交互一致，但过渡期滚动高度、布局或加载节奏与原来不同 | `content-visibility:auto + contain-intrinsic-size: auto <estimate>`、首屏只挂尾页、后台补齐 | 中；影响滚动条、滚动锚定、用户定位感和快速滚动 |
| **交互语义变化** | 某些信息在用户请求前未加载/未挂载 | 首屏更小的历史窗口、虚拟化卸载离屏行、旧页按需加载 | 高；影响查找、复制全部、屏幕阅读器、轨迹等，必须产品确认 |

本报告把前两类分别标为“严格等价”和“需产品确认”；第三类明确不作为插件单方面默认行为。

---

## 2. 宿主侧事实：为什么现实里可以掉到 1 FPS

以下结论来自本机安装包 `D:/Program Files/DeepSeekHarness/resources/app.asar` 中 `0.3.0-rc.3` 的宿主源码；证据摘录保存在 `.investigation/research-2026-12-18/host-evidence/`（本地诊断目录，不随包发布）。

### 2.1 转写是全量挂载，虚拟化只在右侧导航

- `@deepseek-ai/dsh-client-ui-chat/src/client/chat/ChatView.tsx`：
  - `ChatView` 从 `useChat`/`useConversation` 取得全部已加载窗口的 `entries`，通过槽位传给 `ChatFlow`；
  - `ChatFlow.tsx` 对 `entries.map(...)` 生成所有 `ChatNodeSeat` / `ChatGroupSeat`；
  - `ChatNodeSeat`、`ChatGroupSeat`、`ChatFlow` **确实包了 `React.memo`**（这一点容易被误判；宿主并非没有 memo），但 memo 只减少重复 render，**不会减少已加载行的 DOM 数、样式/布局节点数、React fiber 数与内存**；
  - 唯一的 `useVirtualizer` 出现在 `TurnNavigator`（右侧轮次条），且其 `measureElement` 固定返回 `TURN_SPACING_PX`。
- 这解释了为什么“数据已经到手后的渲染/布局”仍然可能冻结主线程：所有 `entries` 都要进 React 树和 DOM；插件只能通过 CSS 让离屏行跳过布局/绘制，无法让宿主不创建它们。

### 2.2 初始历史窗口按“消息条数”而不是“工作重量”

`@deepseek-ai/dsh-api-session-controller`：

- 客户端 `src/client/sessions/session.ts`：
  ```ts
  const PAGE_MESSAGES = 50
  const HISTORY_PAGE_OPTIONS = {
    maxMessages: 500,
    turnWindow: { minMessages: PAGE_MESSAGES, minTurns: 2 },
  }
  ```
  `doOpen()` 用 `events.open(HISTORY_PAGE_OPTIONS)`；`prepareOlder()` 用 `events.prepend({ beforeSeq, ...HISTORY_PAGE_OPTIONS })`；跳转用 `JUMP_PAGE_OPTIONS`（`minMessages: 200`）。
- Host `src/history.ts`：
  - `DEFAULT_MAX_MESSAGES = 50`（仅当请求省略时）；
  - `validateHistoryWindow()` 校验 `minMessages <= maxMessages`；
  - `paginate(events, beforeSeq, maxMessages, throughSeq, turnWindow)` 从后向前扫描，**只把 `user/message` 和 `assistant/message` 计入 `count`**。命中 `turn/start` 且 `count >= minMessages`、`turns >= minTurns` 时先在 turn 边界截断；否则累计到 `maxMessages`（500）就在消息组处截断；两者都未触发就扫描到 0，返回整段历史。
  - 最终返回 `events.slice(cut, end)`。位于 cut 与 end 之间的**所有**事件——`tool/result`、`tool-call`、`request/header`、模型边界/错误等——全部进入响应。窗口没有事件数/字节数/渲染行数上限；常规会话约 50 条消息 / 2 turns，但超级 turn 或工具密集 turn 仍可能很重，极端稀疏 turn 时可放大到 500 条消息。
- `request/header` 的 `tools` 是完整工具 JSON Schema。`Conversation` 的 `inspectRequestPrompt()` 对相邻请求做：
  ```ts
  const toolsChanged = previous !== undefined
    && JSON.stringify(previous.tools) !== JSON.stringify(prompt.tools)
  ```
  大 schema 会在事件解码/视图折叠时反复序列化；`tool/result` 等大结果则直接进入行内容。
- 外部旁证：`dsh-lag-guard` 在其旧版实测样例中记录了一个 1087 事件 / 5.3MB 的会话，打开窗口为 484 事件 / 3.29MB，其中 4 条 `request/header` 合计 2.51MB（47.1%），单个 `header.tools` 包含 201 个工具、627KB。它的应急方案是直接丢弃超大 `tools` 或截断超大结果，代价是工具集变更徽标与 Trajectory 工具差异视图会失真；更优的做法是保留摘要/哈希，并在详情页按需读取完整 schema。
- **版本差异提醒：** 旧的第三方观察（例如 `mengyihh233/dsh-optimizer` 针对 DSH `0.1.0-rc.5`）报告过 99.4% 的事件是持久化的 `assistant/chunk`，50 条消息页可含约 2.7 万事件。对 `0.3.0-rc.3` 源码核查后，`assistant/chunk` 只出现在旧格式迁移代码里，**不再作为当前持久事件类型**；当前版本的主要放大项是 `request/header.tools`、大 `tool/result`、工具调用数量以及全量 `entries` 挂载。不能把旧版 chunk 过滤补丁直接当作当前结论。

### 2.3 会话保留机制：宿主已经有“预加载一部分”

这部分是本次调研最重要的架构修正，决定了插件不应重复造轮子：

- `@deepseek-ai/dsh-client-ui-workspace/src/client/recent-views.ts` 的 `RecentSessionViews`：
  - `recentViewLimit` 默认 10（`@deepseek-ai/dsh-client-ui-workspace/src/index.ts`）；
  - 离开主视图的会话只要不超限（且无运行/待交互/未读等重要状态限制）就用 `sessions.retain(target, { source: 'recentViews' })` 保留；默认 `connected: true`，即**流连接不断**；不保留 `conversation` facet（不持续组装视图）。
  - 对所有需要关注（运行中、等待交互、未读完成）的会话不计数也不驱逐，优先保留。
- `@deepseek-ai/dsh-api-session-controller/src/client/sessions/service.ts` 的 `releaseConnectionWork()`：
  - 当没有连接引用时：`session.disconnect()`，彻底释放窗口，下次打开重新从 Host 拉；
  - 当连接还在但 `conversation` facet 从有变无时：`session.bufferOlder()`。
- `Session.bufferOlder()`（`src/client/sessions/session.ts`）：
  - 用 `tailPageStart(entries, HISTORY_PAGE_OPTIONS.turnWindow)` 找到尾部一页（至少 50 条消息 / 2 个 turn 的 turn 边界）；
  - 把更早的 `entries` 放进 `events.bufferOlder(older, firstSeq, hasMore)`（`SessionEventStream.buffered.records`）；
  - `eventSource.replace(entries.slice(start), true)`，将可见事件窗口替换为尾页，设置 `baseSeq`、`hasMore = true`、`historyWasPartial = true`。
  - 注意：`bufferOlder()` 里的 `tailPageStart` 用的是 `turnWindow` 最小值（50 条消息 / 2 turns），不是 500；所以**回到最近会话时通常只挂“尾页”（约 50 条消息 / 2 turns）**，而不是整个初始窗口。若历史中找不到同时满足 50 条消息与 2 个 turn 的 turn 边界（例如少数超长 turn），`tailPageStart` 返回 0，尾部裁剪不生效，仍会保留整个窗口。
- 切回时，`@deepseek-ai/dsh-client-ui-conversation/src/client/conversation/assembly.ts` 的 `BoundConversation.follow(retained)` 从 `false → true`，调用 `foldWindow()` **同步**把当前尾页重新折叠成 conversation 视图；随后 `ChatView` 挂载尾页。
- 用户滚动到顶部附近时（`ChatViewport.confirmHistoryStart()`：距顶部约 `2 × historyHeight`），`loadOlder()` 回取旧页：
  - `SessionEventStream.readPage()` 在 `buffered.records` 非空时直接从内存切出下一页，不发 RPC；
  - 需要网络时，Host 才用 `paginate` 返回旧页；每页沿用 `HISTORY_PAGE_OPTIONS` 规则（常见约 50 条消息 / 2 turns，上限 500 条消息）。
- `RecentSessionViews` 的保留不是“免费”：保活连接会继续接收后台会话事件；`buffered.records` 在 JS 内存中没有显式字节/事件上限；正在运行的被保留会话在离开主视图后仍会不断追加事件，下次切回时 `foldWindow()` 需要处理这段时间累积下来的窗口。这些是宿主侧值得继续治理的点，而不是插件应接管的部分。

### 2.4 宿主打开/切换的完整时序（简化）

```text
点击会话行 → uiWorkspace.replaceMain(target)
  ├─ sessions.retain(target, {mainView, facets:{conversation:true}})
  │    ├─ target 若已保留：conversation facet true → foldWindow()（同步折叠当前尾页）
  │    └─ target 若冷启动：open() → follow 打开（Host 按 500 上限 + 50/2 turnWindow 选页）→ installWindow → replaceWindow/foldWindow（全量解码并发布）
  ├─ selection 发布
  ├─ recentViews.show(target)
  └─ previous.release()
       ├─ 若 recentViews 仍保留连接：bufferOlder() 裁剪旧会话为尾页并把旧事件放入内存缓冲
       └─ 否则 retireScope/disconnect，下次需重新请求
React 挂载/更新 ChatView → ChatFlow entries.map → 全部已加载行 DOM
  → 样式/布局/绘制
  → 插件 MutationObservers / rAF 任务（标题测量、消息折叠、行跳过、投影）
  → 首个可见帧
```

因此，真实用户遇到的“会话切换 1 FPS”可能出现在以下任一位置，需按版本和用户操作区分：

1. **首次打开/被淘汰后的冷会话**：`follow` 返回一个可能很重的窗口（约 50 条消息 / 2 turns，工具密集或稀疏 turn 时可扩到 500 条消息）→ `replaceWindow/foldWindow` 全量解码 → `ChatView` 全量挂载；最重。
2. **切回最近会话**：尾页自身仍可能很重（单条消息/工具事件多），`foldWindow()` 同步 + React 全量挂载尾页 + 插件强制布局；通常小于冷会话，但在大会话仍可掉到低帧。
3. **快速连续切换/在后台运行会话很多时**：保留连接的会话持续收事件、占内存；目标会话可能处于未稳定状态；后台主线程任务竞争。
4. **向上滚动“加载更早”**：网络取回 500 消息级大页并入 `prependWindow`，一次挂载一批，可能造成与切换同量级的尖峰。
5. **插件额外路径**：会话切换引发侧栏行重建（标题测量）、新 DOM 批量插入（消息折叠扫描/投影/行跳过测量），会在此之上再放大 100–500ms。

---

## 3. 插件侧根因与实测

### 3.1 已解决的第一层：全局 `:has()` 失效放大

上一轮 `8ac4cfc` 已把热路径关系选择器改成 owner 写入的 `data-dsc-*` 标记、按需 tooltip 样式表、`host-windows.css` 条件加载。执行记录（`docs/plans/2026-12-18-codex-session-switch-style-equivalence-implementation-plan.md`）中，真实 `retainedBy` 切换 trace 的结果是：

- `BODY` 子树失效：56 → 0；
- `RecalcStyleDuration`：约 1618.2 → 115.8ms；
- `UpdateLayoutTree` 总时长：约 1619.8 → 116.7ms，最大元素数 1982 → 446，P95 38.2 → 5.5ms；
- `TaskDuration`：2936.2 → 969.6ms；
- 切换首可见帧 P50：171 → 84.2ms；
- 帧间隔 P50 163 → 33ms、P95 235 → 107ms，>50ms 帧 15 → 7。

结论：**样式失效图问题仍是当前工程里已证实收益最大的单点修复，且已经完成。** 下面关注的是“失效图修好之后，为什么切换仍然不够快”。

### 3.2 本轮诊断夹具与方法

- 环境：本机安装版 DSH `0.3.0-rc.3` ASAR；Chrome `158.0.8127.109`；Playwright；插件当前构建 `lib/client.js`。
- 夹具：`.investigation/research-2026-12-18/scripts/fixtures/local-rendering.mjs`（从仓库副本扩展，未改产品代码）。
- 场景：
  - 180 个合成会话、12 个项目、真实宿主侧栏/主题/槽位与真实 `AssistantMarkdown`；
  - 重会话每轮 = 用户气泡 + 隐藏的 process/tool 容器 + 含标题/段落/列表/代码块/表格的 Markdown 回答；
  - 160 轮时约 9,200 个 DOM 节点、800 个 flow 行；
  - 模拟真实会话切换：更新 `retainedBy` 并让 Chat 子树按会话 key 重挂载。
- 指标：
  - `commitMs`：`switchSession()` 到 DOM 变更被 MutationObserver 观察到；
  - `firstFrameMs`：`switchSession()` 到下一次 rAF；
  - 连续 rAF 间隔的 P50/P95/max、>50ms/>100ms 数量；
  - CDP `TaskDuration/ScriptDuration/RecalcStyleDuration/LayoutDuration`、`RecalcStyleCount/LayoutCount`；
  - 最终状态：标题 `[data-overflow, --dsc-title-shift, --dsc-title-duration]`、折叠气泡数/高度/按钮、`scrollHeight`。
- 局限：
  - 是隔离浏览器夹具，不是完整 Electron 实机与真实会话日志；不使用用户真实会话；
  - 本轮只针对本机 `0.3.0-rc.3` 运行了诊断实验；仓库正式门禁目标 `0.3.0-rc.2` 与完整 Electron 实机尚未复跑；
  - 夹具绕过真实的 `RecentSessionViews` 保留、Host `paginate` 与网络 RPC，直接挂载 160 轮重会话；它测的是**大窗口冷挂载/旧页大页消费**时的插件+渲染成本，不代表所有真实切换都会达到这个规模。插件成本按已加载行数线性增长；真实 Host 常规初始窗口虽约为 50 条消息 / 2 turns，但单个 turn 内可包含大量工具事件与大 payload，且稀疏 turn 可扩到 500 条消息，因此本夹具用于复现“大窗口下的 1 FPS 级”上界，而不是声称 DSH 每次都会挂载 160 turns；
- 3/5 次随机化样本仅用于本研究的方向判断，**不能当作上线门槛**；正式门禁需要 ≥20 对配对样本、A/A、冷/热分层、rc.2/rc.3 分开记录。
- 不同诊断脚本/批次的绝对值会受 JIT、GC、页面顺序与 CPU 状态影响（例如当前实现在 160 轮冷切换脚本中首帧 P50 为 620ms，在 3 次分阶段脚本中为 430ms）；**只比较同一脚本、同一随机化轮次内的相对变化**。

复现命令（在仓库根目录、使用 `.investigation/local-render.env` 环境变量）：

```bash
set -a; . ./.investigation/local-render.env; set +a
export DSC_HOST_VERSION=0.3.0-rc.3 HEAVY_TURNS=120 TRIALS=5 SEED=20261219
node .investigation/research-2026-12-18/bench-variants.mjs \
  current title-batch fold-batch title+fold-batch no-fold no-rows-kip
```

原始数据：`.investigation/research-2026-12-18/variants-5trial.json`、`cold-switch-bench.json`、`staged-switch-bench.json`、`profile-heavy-switch.json`、`host-evidence/`。

### 3.3 冷切换（首次切到未访问会话）实测

160 轮重会话、3 次随机化试验的中位数（约 9.2k DOM、800 flow 行）：

| 变体（诊断原型） | commit P50 (ms) | 首帧 P50 (ms) | 最大帧 P50 (ms) | Task (ms) | Script (ms) | Style (ms) | Layout (ms) | Style 次数 | ScrollHeight | 折叠数 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 当前实现 | 485 | **620** | 201 | 800 | 293 | 257 | 112 | 43 | 114,628 | 32 |
| 标题 + 折叠读写分批 | 219 | **484** | 62 | 547 | 229 | 113 | 76 | 38 | 114,628 | 32 |
| 分批 + 首帧前估值跳过（240px） | 257 | 309 | 45 | 362 | 266 | 31 | 22 | 42 | **59,098** | 32 |
| 分批 + 首帧前估值跳过（600px） | 228 | **277** | 46 | 333 | 237 | 29 | 20 | 44 | 114,942 | 32 |
| 关闭 body 效果（对照） | 397 | 540 | 28 | 572 | 256 | 115 | 59 | 9 | 112,352 | 0 |

读法：

- **当前实现确实复现了“约 1 FPS 级”的冷切换**：首帧 P50 620ms ≈ 1.6 FPS；在更重的真实会话（稀疏 turn 可到 500 条消息、工具密集、>2 万 DOM）下继续放大到秒级是线性预期。
- **标题测量 + 折叠分批**仅凭插件内部改动把首帧 P50 降低约 22%，最大帧降低约 69%，样式重算降低约 56%，最终 `scrollHeight`、折叠数和标题状态与当前完全一致。
- **首帧前用估值让离屏行跳过布局**能进一步降首帧到 277–309ms，但它不是严格等价：
  - 统一 240px 估值把 `scrollHeight` 从 114,628 变成 59,098（约 −48%），滚动条长度与滚动锚定会明显不同；
  - 600px 在本夹具里碰巧接近真实平均（+0.27%），但这是夹具特定值，不能外推真实会话；
  - 这正是外部插件 `dsh-transcript-turbo` 承认的“滚动条初始约 18% 长，滚动时逐步收敛”的代价。除非产品明确接受稳态等价/过渡收敛，否则默认不应开启估值跳过；已有精确高度缓存（回看已访问会话）应继续保留。

### 3.4 热切换（已访问会话之间反复切换）5 次随机化对照

120 轮重会话（`HEAVY_TURNS=120`、`TRIALS=5`、随机臂顺序）的中位数：

| 变体 | 首帧 P50 (ms) | 首帧 P95 (ms) | 帧间隔 P50 (ms) | 帧间隔 P95 (ms) | >50ms 帧数 | Task (ms) | Script (ms) | Style (ms) | Layout (ms) | Style 次数 | ScrollHeight / 折叠 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 当前实现 | 133 | 155 | 15 | **76** | 4 | 813 | 463 | 196 | 71 | 116 | 85,956 / 24 |
| 仅标题分批 | 137 | 156 | 16 | 82 | 4 | 851 | 461 | 204 | 72 | 124 | 85,956 / 24 |
| 仅折叠分批 | 131 | 150 | 16 | 25 | 0 | 605 | 442 | 61 | 28 | 24 | 85,956 / 24 |
| **标题 + 折叠分批** | **126** | **144** | 16 | **24** | **0** | **584** | **429** | **56** | **27** | **32** | **85,956 / 24** |
| 关闭折叠（下界参照） | 135 | 170 | 15 | 18 | 0 | 615 | 463 | 57 | 26 | 20 | 86,604 / 0 |
| 关闭行跳过（对照） | 305 | 452 | 16 | 119 | 4 | 2025 | 699 | 550 | 226 | 104 | 83,616 / 24 |

读法：

- **消息折叠是热切换中最大的插件成本**：它把帧 P95 从 24ms 拉到 76ms，把样式重算次数从 32 拉到 116。原因是 `scanAll()` 对每个用户行执行 `getComputedStyle + scrollHeight` 读取后立刻 `apply()` 写属性/插入按钮，下一行再读，制造逐行强制样式/布局；切换后 ResizeObserver 又触发第二轮读取（160 轮夹具上观测到约 320 次 `decide`，即每行约 2 次；120 轮时约 240 次）。
- **标题分批单独看对帧 P95 改善很小，因为折叠占用掩盖了它；但它在冷切换/侧栏扩展项目、首次挂载时贡献了 144ms 的同步强制布局**（见 3.5 profile），所以两项都需要。
- **标题 + 折叠分批把热切换帧 P95 从 76ms 降到 24ms，样式重算和布局耗时都下降 ~70%**；最终状态与当前一致（`scrollHeight 85956`、24 个折叠气泡、标题属性一致；另在切换/展开折叠/窗口缩放/还原 5 个状态下逐项比较也完全一致）。
- **行跳过（`content-visibility: auto` + 精确高度缓存）仍然是必要的**：关闭它后布局从 71ms 涨到 226ms、样式从 196 涨到 550ms、帧 P95 119ms。当前行跳过策略（先真实布局再标记，回看时用精确缓存）是正确方向，不应为追求首帧而改成粗略估值。

### 3.5 CPU Profile 归因

对当前实现单次冷切换（160 轮重会话）的 Chrome CPU Profile：

- 总采样时长约 958ms；`(program)`（浏览器内部样式/布局/渲染等）约 375ms；React `performWorkOnRoot` 约 330ms（其中 `MarkdownText` / `parseGfmWithMath` / `fromMarkdown` 等约占 100–120ms）；`(idle)` 约 90ms。
- **插件最显眼的同步成本：**
  - `measure@plugin.js`（`ThreadTitle` 的 `useLayoutEffect` → `sidebarTitleMeasurementBus.add` → `measure`）约 **144ms**，发生在 React commit 的 `commitLayoutEffectOnFiber` 阶段。每次 `measure` 读取 `label.scrollWidth - view.clientWidth` 后立刻写 `dataset.overflow` / `--dsc-title-shift` / `--dsc-title-duration`；在刚插入数千 DOM 节点后，下一次标题的读取又迫使浏览器重新布局，形成 O(k × N) 的同步强制布局。实测一次切换中 13 次测量约 183ms（冷/热均可在千级 DOM 上出现）。
  - `scanAll@plugin.js` / `settleRow` / `decide`（消息折叠）约 **120–123ms**，发生在切换后的 rAF 中；`decide` 的 `getComputedStyle(...).getPropertyValue` 与 `bubble.scrollHeight` 是主要自耗时。
  - MutationBus `deliver` 的所有订阅者同步执行合计约 **26ms**：`mountBodyDomProjection` 约 12ms、`mountComposerDomProjection` 约 4ms（即使新增子树里没有 composer 也会扫）、流式控制器约 4ms、行跳过约 3ms、tooltip/thinking/toolEntrance 各 0–1ms。这个量级在 9k DOM 夹具上不是首要矛盾，但会随真实 5 万+ DOM 继续放大，且应改成有目标过滤的订阅。
- 重要含义：**标题测量的 144ms 和折叠的 123ms 都是“插件在别人的 DOM 上读布局”造成的，而不是 CSS 动画或 rAF 数量。** 这类成本只能通过读写分批、缓存常量、在布局已经稳定时读、或把非关键计算移出提交帧来消除。

### 3.6 各修改模块的解剖

#### A. `ThreadTitle` / `sidebarTitleMeasurementBus`（`src/client.js`）

现状：

```js
useLayoutEffect(() => {
  const measure = () => {
    const view = viewport.current, label = text.current;
    const overflow = Math.max(0, label.scrollWidth - view.clientWidth); // 读布局
    view.dataset.overflow = String(overflow > 1);                      // 写 DOM
    view.style.setProperty('--dsc-title-shift', -overflow + 'px');     // 写样式
    view.style.setProperty('--dsc-title-duration', overflow / 30 + 's');
  };
  return sidebarTitleMeasurementBus.add(measure, view, label);
}, [title]);
```

问题：

1. `add()` 在 active 时立即 `measure()`，每次 `useLayoutEffect` 都是读后写；同一父提交中多个标题挂载时逐条交错，触发多次全页样式/布局。
2. `setActive(true)` 又遍历全部 entries 逐条 `entry.measure()`；首次显示/隐藏恢复会重复强制布局。
3. ResizeObserver 回调批量收到多个 entry 后，仍按 `for change → entry.measure()` 逐条读写。
4. 写入不做同值比较，重复设置同一个 dataset/CSS 变量（虽然通常不改变结果，但会产生不必要的样式写）。

诊断原型（`variants.mjs#batchTitles`）：

- 把 entry 改为 `{read, write}`：
  - `read()` 只读 `Math.max(0, label.scrollWidth - view.clientWidth)`；
  - `write(overflow)` 在写入前比较当前 `dataset.overflow`、`--dsc-title-shift`、`--dsc-title-duration`，同值不写。
- 总线增加两阶段 `flushNow()`：先对所有 entry 调 `read()`，全部收集后再对所有 entry 调 `write()`；
- `add()` 在 active 时只把 entry 加入集合并 `queueMicrotask(flushNow)`（同一提交内多个标题合并为一次微任务、一轮读、一轮写）；`setActive(true)` 和 ResizeObserver 回调调用同步 `flushNow()`（都在绘制前执行）。
- 效果：一次布局读 + 一次写入，最终值不变，动画的首次绘制时点仍在同一帧；测试中标题属性逐项一致。

#### B. `mountBodyMessageFold`（`src/body.js`）

现状问题：

1. `scanAll()` → `settleRow()` 对每一行执行 `decide(bubble)`（`getComputedStyle` 读 CSS 变量 + `scrollHeight`）再 `apply()` 写属性/插按钮；下一行马上再读，导致逐行强制布局。
2. `decide()` 对每个气泡都调用 `getComputedStyle(bubble).getPropertyValue('--dsc-body-message-fold-cap')` 和 fade；实际这两个变量只在 `body[data-dsc-codex-body]` 定义（`src/body.css`），是批次常量。
3. 应用折叠后 ResizeObserver 观察到气泡高度变化，清除 `decided` 并触发第二轮全量/触碰气泡重算；一次切换在 160 行夹具上约产生 320 次 `decide`。
4. `onRecords` 中任意 `attributes` 变化都可能置 `structural = true` 导致 `scanAll`，即使变化不在用户消息行内。

诊断原型（`variants.mjs#foldBatch`）：

- 每个批次只读一次折叠上限（`getComputedStyle(document.body)` 的 `--dsc-body-message-fold-cap` / `--dsc-body-message-fold-fade`，失败回退 320/40）；
- 收集本批气泡后，先做全部 `scrollHeight` 读取并记录 `tall` 缓存，再统一 `apply()`；`touched` 与 `sweep` 两种路径都走同一批处理；
- 切换/点击展开收起/窗口缩放/还原五个状态与当前实现逐项完全一致（`scrollHeight`、折叠数、按钮文案和属性）。
- **生产化前必须补的安全门：** 如果一批中折叠导致滚动条出现/消失，会使后续行宽和换行变化，原实现逐行交错写能看到新宽度，而朴素批量写会看到旧宽度。建议：
  - 写前记录 scroller/列宽与滚动条状态；
  - 批量写后、绘制前读取一次滚动条宽度/`clientWidth`，若发生变化则撤销本批写并按原逐行顺序重算（仍可在同一任务内完成，不产生可见闪变）；
  - 或在滚动条状态不稳定时直接走原逐行路径；
  - 只有通过该门禁的稳定批次才使用批量路径。
- 还可以进一步减少 ResizeObserver 自激：缓存每个气泡的 `scrollHeight` 基线；RO 回调只在宽度变化、内容基线变化（或 MutationBus 标记）时失效 `decided`，而不是因我们自己设置 `max-height` 引起的高度变化重算整批。这样可把 320 次 `decide` 降到约 160 次或更少。

#### C. `mountBodyDomProjection` / `mountComposerDomProjection` / `mountChatRowSkip` 等 MutationBus 订阅者

- 目前 `createMutationBus` 在 `document.body` 上观察 childList/subtree/characterData/attributes，然后在同一个 MutationObserver 微任务里同步调用所有订阅者。
- 一次会话切换的 160 轮夹具中，新增子树让多个订阅者各自做全子树 `querySelectorAll`/遍历（`mountBodyDomProjection` 约 12ms、`mountComposerDomProjection` 约 4ms、流式控制器约 4ms、行跳过约 3ms），总计约 26ms；在真实 5 万+ DOM 会话上这是 O(订阅者数 × 子树大小)。
- 优化方向（不改变结果）：
  1. 订阅按目标区域/结构锚点先筛：composer 投影只订阅 composer 区域及 slot 结构变化；行跳过只查新增子树中的行；正文投影避免对每个 addedNode 重复多次 `querySelectorAll` 不同选择器（一次扫描/分批查询）；
  2. 在微任务中只做必须保证首帧正确的最窄写入（如首帧遮罩/布局标记）；非关键派生标记与扫描放到单帧读写管线的 read/write 或主线程空闲时间片；
  3. 统一使用 `createBodyFrameScheduler`（现有 read→write 两阶段 rAF）承接折叠、展开、键盘焦点等 rAF，把“同一帧多个 observer 重复排帧”收敛；页面隐藏/会话过期/插件卸载时取消任务。

#### D. 帧调度与“动画合帧”的正确目标

当前插件的 JS 调度分三档：

| 档位 | 当前实现 | 应遵守的规则 |
|---|---|---|
| **必须同步/绘制前** | React owner layout effect 写状态标记；流式首帧遮罩；行跳过命中缓存时的内联 `contain-intrinsic-size`；标题测量最终值 | 可合并读写，但不能推迟到下一帧；批量读→批量写，同帧绘制前完成 |
| **下一帧可合并** | 流式高亮/裁剪揭示、消息折叠、行跳过测量、展开动画批次 | 单一 rAF 调度器；每帧最多一次 read 再 write；同值不写；任务可取消、错误隔离 |
| **空闲/后台** | 离屏装饰扫描、后台预取、非当前会话派生 | 时间片（约 4–6ms）或 `scheduler.postTask({priority:'background'})`/`scheduler.yield()`（特性检测，回退 `setTimeout(0)`）；用户交互/切换/隐藏时立即让路或取消 |

这比“新增一个全局 rAF wrapper”更根本：

- 真正的合帧是把**同一帧内多个读-写-读-写循环**合并为一轮读、一轮写，并去掉不必要的 DOM 写入；
- 不能把所有工作塞进一个 rAF 来省帧：语义写入会被延后一帧，首帧遮罩/滚动锚定/折叠会闪；
- 不能用“降帧/跳过动画中间状态”冒充合帧，这直接违反等价效果；
- 在插件侧，高亮揭示已经使用共享 `createBodyFrameScheduler`，行跳过也接入了；折叠、展开、键盘焦点、tooltip tint 还有各自 rAF/微任务——下一步是统一它们的 phase 和取消语义，而不是重写 CSS keyframes。

#### E. 动画与离屏内容

- 测试中注入 0/40/160 个活跃 tool shimmer 行时，帧间隔 P50/P95 保持约 16ms/17–18ms；说明当前 CSS keyframes 本身没有造成 1 FPS 级崩塌。CSS 动画主要由合成器处理；只有触发 paint/layout 的属性才会拖主线程。
- 现有 `[data-shimmer]` 高亮使用 `mask-position` / `background-position` 动画，属于 paint 型动画；它们只在运行中的行上出现，数量通常小。若未来真实运行会话中 profile 证明可见运行行成为主因，可在**逐帧像素等价**验证后改用 transform 覆盖层，或对离屏运行行用 `contentvisibilityautostatechange` 暂停其 JS/动画循环；在此之前不应先动它。
- 行跳过的 `content-visibility:auto` 与 `contain-intrinsic-size:auto` 是浏览器层“离屏分页”，保留 DOM/Find-in-page/选区，是插件在不卸载宿主行的前提下能做的最强布局/绘制削减；它不减少 React/DOM 数，所以无法单独解决全量挂载成本。

---

## 4. “先预加载一部分，再慢慢加载”的可行性与实验

### 4.1 宿主已经做了哪一部分

如 §2.3 所述，RC.3 已具备：

- `RecentSessionViews` 保留最近会话 + 尾页可见；
- `bufferOlder()` 把更早历史放进 `SessionEventStream.buffered.records`；
- 切回保留会话时通常只 fold/挂载尾页（稀疏 turn 使 `tailPageStart` 返回 0 时为整窗）；滚动到顶部附近时从内存缓冲消费旧页（不发 RPC）。

所以严格来说，**“切换后先显示一部分”对最近访问过的会话已经存在**；用户体感的“1 FPS”更可能来自：

- 首次/淘汰后的冷会话，仍是一个完整窗口（通常约 50 条消息 / 2 turns，稀疏 turn 时可到 500 条消息）并一次性折叠/挂载；
- 尾页里单条/少数消息携带大量事件（工具调用、长输出、`request/header.tools`）；
- 从缓冲/网络消费旧页时，每页仍可能很大，并一次性 prepend 进 React；
- 插件在尾页/全量页上的强制布局额外叠加。

### 4.2 后台“慢慢补齐”的模拟结果

为回答“是否应该在切换后先挂少量，再在后台逐步补齐”，在 160 轮重会话夹具中模拟了“先挂最新 K 轮，再按 C 轮/批补齐到 160 轮”的客户端渲染（数据已在内存，仅模拟 React 挂载与布局；使用标题+折叠批处理作为插件基线）：

| 变体 | 首帧 P50 (ms) | 补齐完成 (ms) | 帧间隔 P95 (ms) | 最大帧 (ms) | >50ms 帧数 | 最大 Long Task (ms) | Task 总计 (ms) | Style (ms) | Layout (ms) | 渲染次数 | 最终 ScrollHeight |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 一次性全量（当前） | 430 | — | 17 | 151 | 1 | 330 | 802 | 187 | 78 | 1 | 114,628 |
| 先 4 轮，4 轮/批，timeout | 95 | 1,425 | 49 | 52 | 2 | 51 | 1,444 | 552 | 151 | 40 | 115,368 |
| 先 8 轮，8 轮/批，timeout | 83 | 995 | 73 | 77 | 7 | 55 | 1,027 | 362 | 117 | 20 | 115,008 |
| 先 16 轮，16 轮/批，timeout | 159 | 688 | 107 | 107 | 9 | 70 | 728 | 242 | 79 | 10 | 114,808 |
| 先 8 轮，8 轮/批，rAF | 62 | 960 | 70 | 75 | 6 | 50 | 914 | 335 | 103 | 20 | 114,648 |
| 先 8 轮，8 轮/批，requestIdleCallback | 86 | 1,393 | 87 | 109 | 16 | 67 | 1,341 | 469 | 150 | 20 | 114,648 |
| 先 8 轮，8 轮/批，**每次重建新元素** | 119 | 1,934 | **160** | **268** | 18 | 106 | **1,986** | 342 | 105 | 20 | 115,008 |
| 先 8 轮，8 轮/批，且保持底部跟随 | 86 | 801 | 54 | 62 | 2 | 0 | 831 | 291 | 97 | 20 | 114,988 |

（注：`full-optimized` 对照在该轮 3 次样本中首帧中位数波动较大，故表中用同脚本的 `full-current` 作首帧参照；批量优化结论以 §3.4 的 5 次随机化同环境对照为准。`max Long Task` 来自 `longtask` 观察器，帧间隔仍可能因样式/布局/合成出现 >50ms 的空隙。）

结论：

1. **首帧确实大幅改善**：从 430ms 降到 62–159ms（取决于首批大小），说明“只挂当前视口/最新少量轮次”是有效的首屏策略。
2. **后台补齐会制造持续的中等卡顿**：8×8 方案仍需约 1s 才补齐，期间帧 P95 73ms；4×4 更平滑但完成时间 1.4s、总工作量接近翻倍。`requestIdleCallback` 并没有更好：React/DOM 工作一旦开始仍会占用主线程，且分片更碎、重复提交更多。
3. **元素/行身份稳定性是分水岭**：真实宿主 `ChatNodeSeat`/`ChatGroupSeat` 有 `React.memo`，如果补齐时已挂载行的 props/元素身份稳定，新增批次只应主要渲染新增行；一旦包装层/插件传入新对象、新回调或新 key 破坏 memo，后台补齐会呈 O(N²)/多次全量 Markdown 重算，帧 P95 恶化到 160ms、完成时间接近 2s。
4. **保持底部锚定显著降低体验抖动**：同样 8×8，“保持底部跟随”的补齐完成 801ms、帧 P95 54ms；如果用户正在阅读中间位置，必须锚定首个可见行（scroll offset 补偿），否则上方 prepend 会把阅读位置推走。
5. **总工作不会凭空消失**：后台补齐最后仍挂满全部行，因此 DOM/内存/React fiber 总量与一次性加载相同，甚至因多次提交更多。要做到真正的 60fps，必须让工作集有界（虚拟化/按需挂载）或接受“数据预取但不挂载 DOM”。

### 4.3 因此“预加载/慢慢加载”的最优形态

不是“后台把全部 DOM 挂满”，而是：

```text
切换目标会话
  ├─ [已有保留会话] 只折叠/挂载尾页（宿主已实现）
  └─ [首次/冷会话] Host 按重量预算返回少量最新历史（尾页）
        ├─ 首屏只挂尾页，尽快出首帧
        ├─ 空闲时只预取更早一页到内存缓冲（不发 React 更新、不挂 DOM）
        └─ 用户滚动到顶部附近 / 点击“加载更早” / TurnNavigator 跳转时，
           再按锚定补偿逐步合并可见旧页
```

如果产品坚持“进入会话后最终自动把当前窗口全部挂出来”，那么前提是：宿主 ChatView 已虚拟化/窗口化，或至少已挂载行的 memo/元素身份稳定、批次足够小且有主线程时间片预算；否则应优先接受原生“按滚动加载”，因为后台自动补齐只是把冻结摊薄成持续的低帧率。

### 4.4 跨领域对照：这类问题别人怎么解

| 领域 | 相似问题 | 可迁移原则 | 落到 DSH / 插件 |
|---|---|---|---|
| **操作系统虚拟内存/按需分页** | 一次把全部地址空间换入会抖动；工作集远小于总量 | 只驻留当前工作集（视口 + 预取窗口）；用页表/占位保留“地址空间”错觉；LRU/按需换入；避免 thrashing | ChatView 只挂视口 + overscan 行；历史数据按页缓冲；滚动条用已测高度/受控估计维持连续感；不要一次把所有页“换入”DOM |
| **数据库物化视图/增量计算（CDC、Salsa、构建系统）** | 每次根更新重算全表 | 只在源/结构变化时更新受影响 key；输出不变不通知 | 插件 MutationBus 按目标预筛；标题/折叠/行高只在真实变化时重算；宿主 `inspectRequestPrompt` 用哈希而非每次全 JSON 比较 |
| **操作系统中断合并 / GPU 命令缓冲** | 每个事件一次系统调用/状态切换，开销大于工作本身 | 合并同类事件，批量提交，区分高/低优先级；不要在写入后立即同步读取（GPU 同步屏障） | 单帧 read→write 管线；同一帧多个订阅者只做一次扫描/一次写；语义交互保持同步，非关键装饰延后 |
| **游戏引擎剔除/LOD/关卡流式加载** | 全场景更新导致掉帧；远处资源初始化卡顿 | 视锥/遮挡剔除、LOD；按预算分帧加载周边；预取下一区域、保留当前区域；对象池；帧预算 | `content-visibility:auto` 起到布局/绘制 LOD；远行不加载图片/大 Markdown；下一历史页只预取数据；虚拟化让远处行不占对象/DOM |
| **视频流/网络传输（缓冲、ABR、背压）** | 输入速度超过消费者能力，队列无限增长→延迟爆炸 | 有界缓冲；先填最小可播放缓冲再启动；按消费能力降速/丢非关键帧；背压 | 会话历史缓冲设事件/字节上限；按页预取但不入 React；后台流事件与渲染解耦；慢设备上让步非关键工作而不是堆积 |
| **编译器增量解析/冻结前缀** | 每个字符全量重解析 | 冻结稳定前缀，只重算变化后缀 | 宿主已有增量 Markdown/高亮；插件纯高亮模式只处理新增 run，不重放历史；消息折叠只重算 dirty 行 |
| **React 并发渲染（`useDeferredValue`/Transition）** | 列表重渲染阻塞输入 | 在已 memo 的前提下把低优先级列表更新设为可中断的后台渲染；不减少单次提交的 DOM/布局量 | 宿主可用于非紧急的旧页补齐，但必须保持已挂载行 memo、保留旧可见内容与滚动锚定；不能用于“当前会话首屏”以免显示旧会话内容 |

外部资料（均已核对或抓取）：

- Chrome Modern Web Guidance — [Defer rendering heavy content](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/defer-rendering-heavy-content)：`content-visibility:auto` 用于首屏外内容，**必须**配 `contain-intrinsic-size`；`auto` 会在元素渲染后记住真实尺寸；不要用于首屏内元素；需验证键盘可达性。W3C [CSS Containment Level 2](https://www.w3.org/TR/css-contain-2/#3) 说明 `content-visibility:auto` 的跳过/聚焦强制相关行为。
- Chrome Modern Web Guidance — [Break up long tasks](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/break-up-long-tasks)：用 `scheduler.yield()` 周期性让出主线程；需要优先级/可中止排队时用 `scheduler.postTask()`/TaskController；不支持 Scheduler API 时回退 `setTimeout`。
- Chrome for Developers — [Long Animation Frames API (LoAF)](https://developer.chrome.com/docs/web-platform/long-animation-frames)：从 Chrome 123 起提供 `duration`、`blockingDuration`、逐脚本 `forcedStyleAndLayoutDuration`，比累计 CDP 指标更适合归因交互卡顿。
- Chrome Modern Web Guidance — [Efficient background processing](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/efficient-background-processing)：用 `contentvisibilityautostatechange` 在浏览器跳过内容时暂停重型 JS/CSS 工作；与 `IntersectionObserver` 的适用边界。
- web.dev — [Animations and performance](https://web.dev/articles/animations-and-performance)：触发 layout 或 paint 的动画必须由主线程处理，尽量只用 `transform`/`opacity`；CSS/WAAPI 动画通常可在合成线程运行，但其他主线程任务仍会阻塞合成帧的提交。
- React 官方文档 — [`useDeferredValue`](https://react.dev/reference/react/useDeferredValue)：后台渲染可中断、不会减少必要工作、要求列表组件 `memo`；没有固定延迟，支持 Suspense。
- TanStack Virtual — [Chat guide](https://tanstack.com/virtual/latest/docs/chat) / [Blog: Chat UIs Are Lists Until They Aren't](https://tanstack.com/virtual/latest/docs/blog)：聊天/AI 流需要尾锚定、前置旧历史稳定、追加跟随和流式钉底，普通固定行高列表虚拟化不够。

---

## 5. 方案全景与二阶/三阶影响

下表把候选方案放在同一张决策表中。**“直接效果”不是唯一维度**；重点是跨模块耦合、用户行为变化、系统复杂度与长期维护成本。

| 方案 | 直接效果 | 二阶影响（跨模块/用户） | 三阶影响（复杂度/维护） | 等价性 | 结论 |
|---|---|---|---|---|---|
| **L1a 标题测量读写分批 + 同值写保护** | 消除逐标题强制布局；冷 160 轮约 144ms 测量降到一次批量布局 | 新标题/项目展开在会话切换时不再卡；文本截断/滚动动画起点不变；ResizeObserver 回调需确保在绘制前写入 | 标题总线需维护 `{read, write}`、微任务合并与取消；测试需覆盖挂载/隐藏恢复/字体/缩放/重命名 | 严格等价（已测五状态） | **立即做** |
| **L1b 消息折叠常量缓存 + 批量读→写 + 几何回退** | 热切换帧 P95 76→24ms；样式/布局周期大幅下降 | 滚动条变化批次可能改变宽度，必须回退/校正；否则会多藏/少藏；ResizeObserver 自激可进一步去掉 | 增加“安全批处理”判定与回退分支；测试矩阵较大，但仍局限在插件自有模块 | 严格等价需带滚动条回退 | **立即做（带门禁）** |
| **L1c 统一 body 帧调度/分片/取消** | 减少多个 rAF/RO 的相位冲突；隐藏/卸载无残留 | 错误的延后会改变动画起始和首帧；需要区分 P0 同步/P1 下帧/P2 空闲 | 调度器成为公共关键路径；需要虚拟时钟/错误隔离/取消测试 | 若保留 beforePaint 例外则严格等价 | **与 L1a/b 同步做最小版** |
| **L2a 首次打开窗口按事件/字节/行重量自适应缩小** | 冷切换首帧和折叠时间从 O(初始窗口的全部事件) 降到 O(尾页工作集) | 首屏历史变短；依赖原生“加载更早”/轮次导航/`loadThrough`；Find-in-Page 与复制全部仍只能覆盖已加载历史（与当前分页行为一致） | 需要定义重量预算；服务器/客户端版本兼容；`hasMore`/连续性/继承历史折叠都要保留 | 稳态/交互等价，过渡期不同 | **宿主首选短期方案** |
| **L2b 空闲只预取下一旧页到缓冲，不挂 DOM** | 用户上滚更即时，无首屏/后台渲染成本 | 占用少量内存/IO；需取消、单飞、代次校验；后台运行会话仍需限流 | 低中；复用 `buffered.records` 与 `loadOlder({deferConsumption:true})` 机制 | 严格等价（用户看不到差异） | **推荐** |
| **L2c 后台自动补齐并挂载全部 DOM** | 首帧大幅提前，但后台多帧 50–100ms、总任务更高 | 持续 1s+ 低帧率；滚动位置/阅读锚定易被破坏；用户输入与补齐竞争；无 memo 时 O(N²) 恶化 | 状态机复杂（暂停/恢复/失败/切会话/隐藏）；收益高度依赖批次与 memo | 中等风险 | **不作为默认；仅虚拟化/memo 就绪后小批使用** |
| **L2d 保留会话窗口/缓冲的字节/事件上限** | 防止 10 个保留会话+Buffered records 无界增长；背景运行会话不拖慢当前主线程 | 切回运行会话可能需要一次 catch-up/重同步；状态/未读必须由投影/状态流继续保证 | 中；需内存账本、LRU、连接/代次清理、重同步协议 | 若同步正确则严格等价 | **推荐上游治理** |
| **L2e `request/header.tools` 哈希摘要 + 详情按需** | 减少 wire/解析/序列化与 React props 体积；`inspectRequestPrompt` O(1) | Trajectory/工具变更视图需按需向 Host 取完整 schema；工具变更徽标仍保持正确；若摘要碰撞/失效处理错会误判 | 中；事件/投影格式需演进并兼容旧日志；缓存与按需读取测试 | chat 视图严格等价；trajectory 需懒加载 | **推荐上游评估（高 ROI）** |
| **L2f 只读 catalog RPC 单飞/缓存** | 切换时减少重复 `modelCatalog`/`credentials` 等请求 | 缓存需按权限/账号/连接代次失效，不能跨账号串数据；写入请求不能缓存 | 中；全局 fetch 包装与缓存层要统一治理 | 严格等价若按 key+代次失效 | **可选，先实测 rc.3 是否仍重复** |
| **L3a 宿主 ChatView 端锚定虚拟化 + 行高缓存** | DOM/React/布局从 O(全部历史) 降到 O(视口+overscan)；真正的 60fps 基础 | Find-in-Page、复制全部、选区、屏幕阅读器、键盘 Tab、拖拽、插件 DOM 装饰/行跳过/图片批注、TurnNavigator、`loadThrough` 全部需重审；流式根/当前回合必须常驻 | 高；宿主长期维护虚拟列表、高度测量、滚动锚定、pin 例外与插件扩展点 | 需要产品级等价定义 | **必须推进宿主方案；插件不越界** |
| **L3b 维持宿主行级 memo/稳定 props + 小批补齐** | rc.3 已有 `React.memo` 的 `ChatNodeSeat`/`ChatGroupSeat`；保持 props/元素身份稳定后，分批补齐只主要渲染新增行 | 插件包装层/新回调/新对象若破坏 memo 会退化为 O(N²) 重渲染；需稳定 key 与订阅 | 中低；比虚拟化成本低，可作为虚拟化前置 | 严格等价（若 key/props 不变） | **推荐先做/配合 L2** |
| **L4a 插件包装 `SessionEventStream` / `window.fetch` / WebSocket 请求改窗口** | 旧宿主无需改包即可降窗口/缓存；外部 `dsh-fastswitch` 报告 50→20 可将开场 2.04MB 帧降到 1.05MB | 依赖私有请求形状；多插件叠加；可能破坏分页连续性（`dsh-optimizer` 曾因过滤掉 chunk 导致 `tail.seq + 1 === baseSeq` 失败）；影响轨迹/工具差异/Find/复制 | 高；每个宿主版本要维护适配和回退，失败时只能静默放弃 | 很难证明严格等价 | **不放进主题主插件；最多独立可选伴生插件/推动上游** |
| **L4b 未访问行直接用统一估值 `content-visibility`** | 首帧可再降（夹具 484→309ms） | 滚动条长度/锚定变化（夹具 240px 估值使 scrollHeight −48%）；快速拖动滚动条可能落错位置 | 中；需按行类型学习估值、锚定补偿、首访/回访两套路径 | 非严格等价 | **默认不做；产品确认后可选** |
| **L4c 重写 CSS 动画为 transform/减少动画** | 可能降低绘制成本 | 视觉节奏/像素可能改变；当前证据显示不是 1 FPS 主因 | 中；需逐动画像素等价与减弱动效回归 | 可能不等价 | **暂不做，先修布局/挂载** |

### 5.1 对其他模块的具体影响

- **`TurnNavigator` / `turnOutline`：** 缩小初始窗口后，轮次条仍应来自 Host 投影（不是已加载行），点击未加载轮次走 `loadThrough` 循环向前补页；`loadThrough` 的最小消息窗口是 200，与普通 `loadOlder` 的 50 不同，需保证两者不互相覆盖进度。
- **`ChatViewport` 滚动锚定：** 前置旧页依赖 `beginPreserving/beginHistoryPrepend/finishHistoryPrepend`、`overflow-anchor` 与 `preserve`；后台自动 prepend 不能在用户正在滚动/触摸/拖拽时进行（现有 `historyConsumption()` 已处理 `touch/pointer/inner-scroll/motion` 等状态，必须沿用而不是绕过）。
- **继承历史折叠（`inheritedHistoryFolded`）：** 折叠标记按最新 `session/end-seed` 切分，浏览器 DOM 只包含已加载行；改变首屏窗口后不能把未加载的继承历史当成“已折叠”，需保持 `hasMore` 与 UI 语义。
- **Trajectory / 上下文/工具差异视图：** 若 `request/header.tools` 改成哈希摘要+按需拉取，必须确保打开轨迹或工具变更详情时能按 seq 取得完整 schema，且工具变更徽标不误报。
- **浏览器 Find-in-Page、复制全部、选区、屏幕阅读器、IME：** `content-visibility:auto` 保留 DOM，不会卸载这些内容（但需检查 `auto` 对可访问性顺序的影响）；真正的 React 虚拟化卸载行会让原生 Find/复制/选区只覆盖 DOM 中的窗口，需提供应用内查找或明确产品取舍；插件不得自行卸载宿主行。
- **图片批注与懒加载：** 行高缓存/虚拟化要与图片占位尺寸、IntersectionObserver 懒加载、有界租约缓存配合；行卸载后图片租约与批注 target 要正确释放/恢复；离屏虚拟化不能把图片加载变成首屏同步 `loadImage`。
- **侧栏与通知：** 会话切换会更新 `sessions.list`（`retainedBy`）并可能触发 `WorkspaceTree` 重新渲染/项目展开，标题测量、焦点标记、tooltip 等不能因此产生额外强制布局；`RecentSessionViews` 的保留/驱逐也会发布列表变化，插件侧栏订阅要考虑该频率。
- **其他插件/主题：** 若用户同时安装宿主 CSS 改写（Sodium）插件或另一个会话分页插件（如 `dsh-fastswitch`、`dsh-lag-guard`、`dsh-optimizer`），需避免重复包装同一请求/事件流、重复注入选择器或互相覆盖窗口设置；任何全局封装都应有幂等保护与所有权标记。

### 5.2 用户行为影响

- **“预加载/慢慢加载”不能抢用户输入：** 后台补齐期间若用户打字、点击、滚动或切换会话，应立即暂停/取消；优先级必须是 输入/焦点/语义事件 > 当前可见帧 > 预取 > 后台补齐。
- **滚动位置不能漂移：** 在顶部 prepend 旧页必须按首个可见锚点补偿；在底部追随时新增/补齐不应把用户从底部推开；用户主动上滚阅读历史后，不应自动把阅读位置拉回底部。
- **快速连续切换：** 补齐任务必须绑定会话代次/binding，切换后旧代次结果丢弃；取消未完成的 rAF/chunk；避免旧会话的回调继续写新会话 DOM。
- **隐藏页面/减少动效：** 页面隐藏时停止非必要 rAF/预取/补齐；`prefers-reduced-motion` 下已有动画降级不能因新调度而改变。
- **预期与反馈：** 现有“加载更早/正在处理”按钮和轮次跳转提示已经提供渐进加载反馈；不应为“等价”而额外引入闪屏/骨架或改变按钮文案；若首屏窗口变小，应确认用户不会误以为历史丢失（保留“加载更早”入口与可滚动恢复）。

### 5.3 系统复杂度与长期维护

- **插件层的状态标记/读写分批** 复杂度最低，且全部可独立开关/回退；但会新增“安全批次 + 回退原逐行路径”的测试责任，长期要防止滚动条/字体/缩放/嵌套内容造成高度误判。
- **统一帧调度器** 必须坚持“P0 不被延后”的契约，否则以后新增功能很容易把可见首帧写进 rAF 造成闪一帧；需要虚拟时钟、取消、错误隔离和隐藏恢复测试。
- **宿主侧自适应窗口/背景预取** 需要处理分页连续性、`hasMore`、轮次跳转、继承历史、缓存失效、连接代次、内存上限，复杂度中等但收益直达根因。
- **宿主虚拟化** 是长期正确方向，但维护成本最高（滚动锚定、高度测量、焦点/查找/选区/辅助技术、插件扩展点）；应推动宿主作为公开能力提供，插件检测到原生虚拟化后自动停用自己的行跳过/估值，避免两套机制相互冲突。
- **不要在主题插件里把私有 API 包装作为长期方案：** 外部示例证明它可作为应急或伴生插件，但主题插件的主职责是等价样式；一旦塞入会话状态/分页改写，回退面、版本适配和用户支持成本会从“样式问题”扩大为“会话数据/加载问题”。

---

## 6. 建议的目标架构与优先级

### 6.1 分层目标架构

```text
┌─────────────────────────────────────────────────────────────┐
│ Host：会话数据层                                            │
│  • 初始/推进窗口按 maxMessages + maxEvents + maxBytes 预算 │
│  • 只把尾页 eventSource 交给 Conversation；旧页进缓冲      │
│  • loadOlder 只在需求/空闲预取；保持 seq 连续性            │
│  • 保留会话有字节/事件上限；后台运行会话不全量广播          │
│  • request/header.tools 用摘要 + 详情按需；稳定 hash        │
│  • 只读 catalog 请求单飞/短 TTL 缓存（按连接代次）         │
└──────────────────────────┬──────────────────────────────────┘
                           │ 尾页/按需页 + projections
┌──────────────────────────▼──────────────────────────────────┐
│ Host：Chat 渲染层                                           │
│  • ChatFlow 只映射工作集（端锚定、可变高虚拟化）           │
│  • 保留流式根/焦点/选区/当前轮次；行高缓存按宽度/字号失效  │
│  • 已挂载行保持稳定 props 与 React.memo；旧页小批 prepend  │
│  • ChatViewport 负责锚定；后台补齐让路用户输入             │
└──────────────────────────┬──────────────────────────────────┘
                           │ 公开 data-* / 槽位
┌──────────────────────────▼──────────────────────────────────┐
│ 插件：Codex Style                                           │
│  • CSS：无热路径 :has；仅精确/受控 content-visibility       │
│  • 标题测量：批量 read → write，绘制前完成                  │
│  • 消息折叠：常量缓存 + 批量写 + 几何回退；去掉 RO 自激    │
│  • 共享帧调度：P0 同步 / P1 帧内读→写 / P2 空闲分片        │
│  • MutationBus 订阅按目标预筛，不在微任务做全子树扫描      │
│  • 宿主原生虚拟化存在时自动停用行跳过/估值                 │
└─────────────────────────────────────────────────────────────┘
```

### 6.2 推荐实施顺序

1. **P0（插件，严格等价，已用原型验证方向）**
   - `ThreadTitle`/标题测量总线：`read/write` 两阶段、微任务合并、同值写保护、RO 同步批 flush；
   - `mountBodyMessageFold`：CSS 常量批次缓存、批量读→批量写、滚动条几何变化回退、减少 RO 自激；
   - 把折叠/展开/键盘焦点/tooltip 等现有独立 rAF 收敛到 `createBodyFrameScheduler` 的 read→write 阶段；页面隐藏/卸载/切会话取消；
   - 补测试：标题溢出/时长/动画相位、折叠边界（cap±fade）、滚动条出现/消失、图片加载、窗口缩放、减少动效、StrictMode、卸载清理。
2. **P1（宿主/协议，中风险，直达根因）**
   - 把首次打开请求和/或 Host `follow` 默认窗口改为自适应小窗口（消息 + 事件数/字节/行数预算）；保留 `turnWindow` 规则和分页连续性；
   - 明确“数据预取”和“DOM 挂载”分离：空闲只调用 `loadOlder({deferConsumption:true})` 填充 `olderRequest.page`/缓冲，不触发 `consumeOlder`/React 更新；“加载更早”/滚到顶部时即时消费；
   - 给 `RecentSessionViews` 保活窗口与 `buffered.records` 增加字节/事件上限；对无 `conversation` facet 的后台运行会话停止无限追加或周期裁剪，切回时重同步；
   - `request/header.tools`：写入/投影时保存内容摘要（如 SHA-256 + 长度 + 工具数），对话变更检测用摘要；Trajectory/详情按 seq 懒加载完整 schema；
   - 实测 rc.3 是否仍有 `modelCatalog`/`credentials/describe`/`agentPresets/list` 重复请求；若有，按 `(endpoint, args, 权限/连接代次)` 单飞 + 短 TTL。
3. **P2（宿主渲染，结构性）**
   - 在 `ChatFlow`/`ChatView` 上实现端锚定、可变高虚拟化（宿主已依赖 `@tanstack/react-virtual` 供 TurnNavigator 使用，可评估复用或自研）；保留流式根、当前轮、聚焦/菜单/拖拽锚点行和 overscan；
   - 行高缓存由宿主统一维护，尺寸键含列宽、字号/缩放、内容版本；切换会话/旧页 prepend 保持锚定；
   - 为浏览器 Find-in-Page/复制/屏幕阅读器提供明确产品方案（应用内查找/加载全部/ARIA posinset 等），不能静默破坏；
   - 插件监听宿主虚拟化标记后自动停用自己的行跳过，避免双重优化。
4. **P3（可选/研究）**
   - 若真实运行会话 profile 显示可见运行行的 `mask-position`/`background-position` 动画成为主因：在逐帧像素等价证明后，用 transform 合成动画或 `contentvisibilityautostatechange` 暂停离屏循环；
   - 若宿主短期无法改窗口：可开发独立、幂等、版本门控、序列连续性安全的“窗口优化伴生插件”，不并入主题插件；需与 `dsh-fastswitch`/`dsh-lag-guard`/`dsh-optimizer` 类插件做冲突检测，失败退回原行为。
5. **跨领域验证与回归门**
   - 用 LoAF 的 `duration`/`blockingDuration`/`forcedStyleAndLayoutDuration` 替代仅看累计 CDP 指标；
   - 同时测正对照（长会话冷/热切换、流式、滚动回看）与负对照（短会话、输入、侧栏、菜单、通知、搜索、图片、摘要/面板、空闲）；
   - 冷/热、rc.2/rc.3、首次/保留会话分开报告；至少 20 对随机化样本 + A/A + 中位数/MAD/置信区间；
   - 行为/视觉门先于性能门：滚动锚定误差、Find-in-Page/复制/选区、焦点顺序、ARIA、动画相位、减少动效、资源清理（listener/observer/rAF/heap）全部通过才可 GO。

### 6.3 验收指标（建议）

| 层级 | 指标 | 目标方向 |
|---|---|---|
| 用户主指标 | `click/keyboard → 首个可见帧 P50/P95`（冷/热分开） | 热切换接近宿主无插件基线；冷切换显著下降，不再出现秒级冻结 |
| 帧流畅度 | rAF 间隔 P95/P99、>50ms/>100ms 帧数、LoAF `blockingDuration`/`forcedStyleAndLayoutDuration` | 热切换 P95 尽量 ≤16–33ms；长任务数和强制布局显著下降 |
| 渲染工作 | `RecalcStyleCount`、`LayoutCount`、`UpdateLayoutTree` 元素数、布局元素数 | 与切换行数解耦，接近视口工作集 |
| 插件归因 | 标题测量批次数、折叠 `decide` 次数、MutationBus 订阅耗时、重复样式写次数 | 每次切换 O(1) 批读 + O(1) 批写；同值写 0；无自激 RO |
| 数据/内存 | 首次打开事件数/字节数、`buffered.records` 大小、保留会话窗口大小、DOM 行数 | 受配置/预算硬上限约束；不随历史无限增长 |
| 交互等价 | 滚动锚定误差、折叠状态、标题溢出/时长、动画相位、Find/复制/选区/焦点/ARIA、资源计数 | 严格等价项差异为 0；过渡等价项有明确产品确认与边界 |

---

## 7. 最终建议（回答“什么是最优秀的方案”）

**最优秀的方案不是“把某个 rAF 合并一下”或“后台慢慢把所有东西挂出来”，而是按所有权把成本压到工作集：**

1. **插件先做“零视觉变化”的帧内治理**：标题测量按批读写、消息折叠批量读→写与常量缓存、统一 P0/P1/P2 调度；这能在不改变实际效果的前提下，把当前热切换帧 P95 从约 76ms 降到约 24ms、样式/布局周期降低约 70%，且代码和回退都在插件边界内。
2. **宿主负责数据工作集**：首次/冷会话不要只按消息/turn 数决定初始窗口，而要按事件重量预算缩小；把“预加载”实现为**尾页先挂 + 旧页只进数据缓冲**，不要后台自动挂满 DOM；给保留会话和运行中后台会话设事件/字节上限；工具 schema 用摘要 + 详情懒加载，消除重复 JSON 序列化。
3. **宿主最终负责渲染工作集**：`ChatView` 端锚定虚拟化/窗口化，保留流式根、焦点和滚动锚定；这是把 1 FPS 变成稳定 60fps 的唯一结构性终局。插件在检测到原生虚拟化后主动退场自己的行跳过，避免两套机制叠加。
4. **动画/合帧只做等价的辅助工作**：统一读写相位、去掉重复调度与同值写、隐藏/离屏暂停非关键循环；不删动画、不降帧、不改动画时序。当前证据显示 CSS 动画不是主因，不应先投入动画重写。
5. **对“预加载/慢慢加载”保持克制**：宿主已有保留尾页 + 缓冲旧页，应强化复用而非重复实现；后台补齐只在虚拟化/memo 稳定后作为小批增强，且始终让路给用户输入、滚动和会话切换。

---

## 8. 参考与证据索引

### 8.1 本地代码与文档

- `docs/performance-solution-2026-12-17-first-principles.md`：工作集治理、行跳过、图片/摘要/生命周期与跨领域总方案。
- `docs/performance-addendum-2026-12-17-css-invalidation-and-sodium.md`：`:has()` 失效图、tooltip portal、读写交错根因与消融数据。
- `docs/plans/2026-12-18-codex-session-switch-style-equivalence-implementation-plan.md`：8ac4cfc 样式等价方案执行记录与 56→0 / 1618→116ms 结果。
- 当前插件源码：`src/client.js`（`ThreadTitle` / `createTitleMeasurementBus` / `WorkspaceTree`）、`src/body.js`（`mountBodyMessageFold`、`mountChatRowSkip`、`mountBodyDomProjection`、`createBodyFrameScheduler`）、`src/composer-context.js`、`src/body.css`、`src/style.css`。
- 本机宿主 ASAR 路径：`D:/Program Files/DeepSeekHarness/resources/app.asar`；证据源码摘录在 `.investigation/research-2026-12-18/host-evidence/`（本地、被忽略）：
  - `dsh-api-session-controller/src/history.ts`
  - `dsh-api-session-controller/src/client/sessions/session.ts`
  - `dsh-api-session-controller/src/client/sessions/buffered-pages.ts`
  - `dsh-api-session-controller/src/client/sessions/service.ts`
  - `dsh-api-session-controller/src/client/transport.ts`
  - `dsh-client-ui-conversation/src/client/conversation/assembly.ts`
  - `dsh-client-ui-conversation/src/client/contract/request-inspection.ts`
  - `dsh-client-ui-workspace/src/client/recent-views.ts`、`navigation.ts`、`src/index.ts`
  - `dsh-client-ui-chat/src/client/chat/ChatView.tsx`、`ChatFlow.tsx`、`ChatNodeSeat.tsx`、`ChatGroupSeat.tsx`、`use-chat-scroll.ts`
  - `dsh-api-gateway/src/client/journal-stream.ts`、`stream-server.ts`
  - `dsh-session/src/surface.ts`
- 本轮诊断数据（`.investigation/research-2026-12-18/`，被忽略）：
  - `variants-5trial.json` / `.log`：120 轮热切换 5 次随机化对照；
  - `cold-switch-bench.json` / `.log`：160 轮冷首切 3 次对照（含估值跳过权衡）；
  - `staged-switch-bench.json` / `.log`：分阶段挂载模拟；
  - `profile-heavy-switch.json` / `profile-heavy-switch.log`：CPU Profile 归因；
  - `variants.mjs`、`bench-variants.mjs`、`bench-cold-switch.mjs`、`bench-staged-switch.mjs`：可复现诊断脚本；`scripts/fixtures/local-rendering.mjs` 为诊断夹具副本。

### 8.2 外部资料与旁证

- [Chrome Modern Web Guidance — Defer rendering heavy content](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/defer-rendering-heavy-content)
- [Chrome Modern Web Guidance — Break up long tasks](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/break-up-long-tasks)
- [Chrome Modern Web Guidance — Efficient background processing](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/efficient-background-processing)
- [Chrome for Developers — Long Animation Frames API](https://developer.chrome.com/docs/web-platform/long-animation-frames)
- [web.dev — Animations and performance](https://web.dev/articles/animations-and-performance)
- [W3C CSS Containment Module Level 2 — content-visibility](https://www.w3.org/TR/css-contain-2/#3)
- [React 官方文档 — useDeferredValue](https://react.dev/reference/react/useDeferredValue)
- [TanStack Virtual — Chat guide](https://tanstack.com/virtual/latest/docs/chat)
- [TanStack Virtual — Blog: Chat UIs Are Lists Until They Aren't](https://tanstack.com/virtual/latest/docs/blog)
- [guofug/dsh-fastswitch](https://github.com/guofug/dsh-fastswitch)：外部插件实测把开场 `turnWindow.minMessages` 50→20，开场快照 2,040,432B→1,054,070B，首屏请求 52→33；目标为较早 DSH 版本，作为机制旁证，不直接当作 rc.3 结果。
- [mengyihh233/dsh-optimizer](https://github.com/mengyihh233/dsh-optimizer)：针对 DSH `0.1.0-rc.5` 的历史旁证：50 条消息页约 27,194 个事件/5.2MB，过滤 `assistant/chunk` 后 211 个事件/0.9MB；同时记录了“过滤中间事件破坏 `tail.seq + 1 === baseSeq` 连续性”的教训。对 rc.3 需按当前事件类型重验，不能直接套用。
- [deepseek-ai/deepseek-harness Discussion #1316](https://github.com/deepseek-ai/deepseek-harness/discussions/1316)：较早 Web 版本的背景流广播/无背压卡顿报告（外部未在本机 rc.3 复现；rc.3 `stream-server.ts` 已含 `streamOutboxBytes` 背压配置，故作为版本化风险提示而非当前已确认缺陷）。
- [dsh-lag-guard](https://github.com/456erddgr/dsh-lag-guard)：外部插件的 `SessionEventStream` 包装与 slim tools 思路，作为“旧宿主应急方案”的旁证，不推荐并入主题插件主路径。
