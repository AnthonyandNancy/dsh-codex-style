# DSH Codex Style 性能审计与优化方案

- **审计日期：** 2026-12-12（Asia/Singapore）
- **项目版本：** `@anthony/dsh-codex-style` 0.5.17
- **源码基线：** `main` / `origin/main` / `HEAD` = `2b64c3ce0dadd0e9831d21d52c45bc96037f793b`
- **宿主基线：** DeepSeek Harness Desktop 0.2.2-rc.5
- **约束：** 不改变现有动画、业务逻辑、功能、DOM/界面、样式、文案、焦点、滚动和宿主调用语义。
- **范围：** 本文是代码和宿主边界审计、可测性能发现及实施建议。没有修改产品源码，没有安装插件，没有改变 DSH profile 或宿主配置。

> **2026-12-13 后续自检更正：**本文保留原审计日期与当时的测量记录。后续规格和[四模块依据/根因自检报告](superpowers/plans/2026-12-13-codex-performance-plan-self-check.md) 优先约束执行：摘要成本按已订阅的 root publication 计，宿主对 live chunk 已做三 rAF 合批，不能写成每 token 必发；公开 target provenance 尚缺，fast path HOLD。原 §4.3 的 RAF、up/cancel flush、静态 mark identity 缓存建议不满足零语义变化要求，已被固定前缀、无 RAF、静态缓存 HOLD 的新计划取代；§4.4 的 nav 外过滤亦因真实 position-only shift 证据而 HOLD。这些旧建议不能直接作为执行授权。

## 1. 执行摘要

当前插件并非未经性能治理的“纯主题覆盖”。0.5.17 已合入一轮较完整的运行时性能改造：正文四类观察共享 MutationBus；通知未读数惰性派生；侧栏行状态隔离、共享标题 ResizeObserver；摘要事实增量投影；图片批注按 key 通知。

这轮改造在本机安装版 DSH ASAR + Chrome 的完整自动回归通过 **698/698，0 失败、0 跳过**（368.0 秒）。历史同类记录中的合成帧/长任务前后对照也没有回归，但帧间隔 p95 相同，不能据此宣称生产 FPS 已显著提高。

这次审计还发现了两个可复现的残余算法/生命周期问题和一个待量化的宽触发路径：

1. **摘要 projector 的根 Chat 每次发布仍做 O(N+T) 能力扫描。** 纯 token 根发布不会再投影或发布 facts，但会扫描所有 `order` Node 和全部 Turn，检查 keyed source 能力。在 5,000 Node、300 Turn 的确定性夹具上，200 次无业务变化的根发布产生 1,000,000 次 `nodes.get`、666,600 次 `nodes.source` 和 60,000 次 Turn source 读取，总计约 43.07 ms。摘要 UI 是按需打开的，所以成本仅发生于会话摘要内容挂载期间；对大量节点的长会话仍是确定的线性热路径。
2. **长时间单笔手绘具有 O(P²) 的累计点复制与序列化。** 每个 pointermove 都复制全部历史点，活动笔迹 SVG 也重绘全部点。1,000 次移动复制/遍历约 501,500 个点；2,000 次则为 2,003,000 个点。它只影响用户打开图片批注并正在绘制时，不是普通聊天流式输出成本。
3. **思考标题 detach 后可能被强 Set 滞留。** 整个祖先子树被移除时，observer 回调只检查 mutation target 与 addedNodes，不扫描 removedNodes；已装饰 header 留在强引用 Set 中，直到 visibility resume 或插件卸载。VM 最小复现确认移除后仍保留 detached header。未测实际 heap 大小和积累速率。
4. **侧栏导航观察范围大于工作范围。** 整个 sidebar 子树的 childList/characterData/aria-label 变化均会排 RAF，并重新扫描 panellist、重写标记与测量位置。已有 RAF 合帧及 cleanup；实际触发频率和耗时尚未量化，排在前三项之后。

优化决策应按用户能感知的真实场景排序：先修思考标题强引用生命周期；再消除摘要的每 token 能力重扫；再优化批注绘制；随后再评估导航触发过滤。不要先上通用全局 Hook、接管 React/Host，或一次性打包一个“全局 Sodium 引擎”。

## 2. 性能问题的第一性原理

“卡顿”不是一个单独的算法，而是每次输入/DOM 更新沿数据链被放大的累计工作。渲染主线程需要完成脚本、样式计算、布局、绘制和合成；目标是在 60 Hz 屏幕上把关键帧工作留在约 16.7 ms 帧预算内。若高频事件触发全量扫描、全量快照重建或旧 DOM 长驻，即使每次工作很小，仍会造成长任务、丢帧和内存压力。

可以把可优化工作粗略拆为：

`每次输入成本 × 事件频率 × 被波及的节点/订阅者数量 + 无效工作 + 未释放资源`

插件只能直接降低它拥有的部分：订阅范围、派生数据、DOM 观察、按 key 更新、算法复杂度、代码求值和插件自己的资源释放。Host stream、React root、消息列表布局、LLM 等待与工具执行都属于不同边界；混在一起做全局节流会把成本转移成延迟或语义错误。

### 跨领域可借鉴模型

- **操作系统中断合并：**正文 MutationBus 把多个观察者收到的同一 DOM 批次聚合，再按记录类型分发，避免重复扫描。
- **数据库增量物化视图：**摘要 facts 和图片 store 只在相关 key 改变时更新视图，并保持稳定快照身份。
- **游戏引擎活跃场景/脏标记：**隐藏面板暂停订阅；只在需要时更新可见状态。
- **算法摊还分析：**手绘当前每个点都复制既有所有点，单次越来越贵，累计呈平方增长；以批次提交或增量缓存让成本回到近似线性。
- **资源所有权/RAII：**DOM 装饰一旦脱离可见树，就及时解除索引强引用，避免延迟到整页恢复或整个插件卸载。

## 3. 审计范围与可复核证据

### 3.1 Git、构建和测试

- 仓库 clean；HEAD 与远端 main 相同；性能治理相关提交均是当前 HEAD 的祖先。没有产品源码改动。
- `npm run build && npm test`：构建成功，689 tests 中 438 pass、0 fail、251 skip；该轮未设置 `DSH_ASAR`，不能作为完整真实宿主验证。
- 随后用安装版 DSH `app.asar`、本机 Playwright 和 Chrome 重新运行全套：**698 pass，0 fail，0 skipped，368,039.9927 ms**。日志：[`性能审计全量测试日志`](../.investigation/performance-audit-2026-12-12-suite.log)。该日志在 `.investigation`（被忽略目录），不进入发行包。
- 全量构建/测试之后复核 `git status --short --branch`、`git diff --check` 和相对 HEAD 的文件名差异：产品工作树干净。

### 3.2 已存在的性能实现（不重复推荐）

性能改造执行记录见 [`2026-12-11 性能治理实施计划`](superpowers/plans/2026-12-11-codex-runtime-performance-governance-implementation-plan.md)，设计基线见 [`运行时性能治理设计`](superpowers/specs/2026-12-11-codex-runtime-performance-governance-design.md)。主要代码：

- [`src/body.js`](../src/body.js:356)：共享 MutationBus；`mountCodexBody` 中正文平滑、思考标题、工具标题和消息折叠使用同一个 body 级 observer。它不代表整个插件只有一个 MutationObserver；菜单、overlay 和局部等待器仍各有观察器。
- [`src/client.js`](../src/client.js:93)：stable derived/active source；通知角标避免订阅完整列表。
- [`src/chrome.js`](../src/chrome.js:659)：完整通知列表在通知面板打开时才挂载；inbox 和 pending 互动状态仍按需常驻以保证正确性。
- [`src/client.js`](../src/client.js:1137)：侧栏标题共享 ResizeObserver 总线；每标题仍保留两项测量目标，减少的是 observer 实例，而非标题测量语义。
- [`src/session-summary.js`](../src/session-summary.js:343)：摘要 Node/Turn 事实增量投影；无关 Assistant token 更新不发布 facts。
- [`src/image-annotations.js`](../src/image-annotations.js:50) 与 [`src/image-annotations-integration.js`](../src/image-annotations-integration.js:358)：图片批注按 attachment key 定向失效。

历史性能对照（实施计划第 2303–2309 行）：4x CPU 节流，20 个可见行、120 次状态更新，Chrome headless 三次取中位数；long task 数 2→2、总长任务 306→296 ms、最大 193→184 ms；帧间隔中位数 16.7 ms、p95 16.8 ms、>50 ms 帧 1→1。结论仅是该 synthetic workload 未回归，不能推导本机日常 DSH 帧率提升百分比。

该轮 client bundle 记录为 1,033,097→1,057,781 bytes、gzip 260,291→265,736 bytes；当前 HEAD 构建后 bundle 为 1,057,781 bytes。Node zlib 对当前完整 bundle 测量：gzip level 6 为 268,223 bytes、level 9 为 267,400 bytes（level 1 为 323,099 bytes）。压缩格式、SDK交付路径和 Host 是否已压缩需分别确认；这不是单独采用 minify 的实测收益。

## 4. 根因与风险排序

| 优先级 | 发现 | 证据等级 | 适用场景/边界 | 建议 |
|---|---|---|---|---|
| P1 | 摘要 projector 根发布能力扫描 O(N+T) | 可复现调用计数与耗时 | 会话摘要内容挂载期间；大 Chat、流式 token 高频根更新时 | 依赖官方 keyed source 稳定身份契约，把能力验证移到结构/source 身份变化点；旧 Host 显式 fallback |
| P2 | 思考标题 detach 后强引用滞留 | VM 生命周期复现 | 正文思考标签被父级整体移除后，前台持续运行 | 处理 removed subtree 或只在含 element removal 的批次清理 disconnected Set entries |
| P2 | 长笔迹点数组复制与 SVG 序列化 O(P²) | 结构复杂度 + Mini React 计数 | 图片 viewer 中长时间自由绘制 | 保留每个原始点，RAF 合并 UI 提交，pointerup flush；缓存已完成 stroke 的序列化 |
| P3 | 侧栏导航 observer 宽触发 | 源码链路审计 | 整个 sidebar 任意文字/子树/aria-label 更新 | 加 record 目标过滤，稳定后收窄观察范围；需要量化后才投入 |
| P3 实验 | 宿主昂贵 CSS selector 精确等价重写 | 行业方案 + 第三方声称；本项目未验证 | 特定 DSH release、特定 style sheet 完全可读写 | 仅 prototype、feature flag、版本/规则指纹、原子回滚、真实 style-recalc 对照 |
| P4 | 插件 minify、插件冷代码 `require.async` 分块 | 当前 bundle 体积已测；生产解析/交互收益缺少 after 证据 | 冷启动或未使用功能代码 | 后续独立评估，绝不延迟可见交互和首帧 |

### 4.1 摘要投影能力扫描（P1）

代码位于 [`src/session-summary.js`](../src/session-summary.js:537)：

- `turnSourceMissing(next)` 遍历 `turns.values()`，逐个取得 deliverables source 并验证其 API。
- `nodeSourceMissing(next)` 遍历所有 `next.order`，取得节点，对 user/steering/tool-call 再取 keyed source 并验证。
- `update()` 在第 585–590 行每次 root notification 都先计算 `supported`，之后才在第 591–594 行根据 `order`/`turnOrder` 引用身份早退。

因此当前增量投影保证的是“无关 token 不重新聚合 facts、不通知 React”，不是“无关 token 是 O(1)”。可复现脚本的规模和结果：

```text
fixture: 5,000 nodes / 300 turns / 200 pure token root publications
extra node get:       1,000,000  (5,000 / publication)
extra node source:      666,600  (3,333 / publication)
extra turn source:       60,000  (300 / publication)
elapsed:                 43.07 ms (aggregate, same local Node process)
facts publications:      0 (existing contract)
```

43 ms 是整组 200 次 synthetic VM/Node 测量，不能当作每帧 43 ms，也不能直接换算 FPS；准确结论是“能力检查每次线性跑，200 次累计调用与耗时如上”。受影响面可能包括摘要当前打开时的 token 更新，即使那次 token 并不改变任何摘要字段。

**宿主契约支持安全优化。**当前安装版官方 Chat contract 将 `ChatSnapshot` 定义为 immutable order + stable live keyed readers，`nodes.source(key)` identity-stable；Turn data keyed source 同样稳定。因此可把 API 检查缓存到结构与 source 身份变更点，不需在每次 Chat token 根发布中重验整个图。兼容策略是：首见新 Chat binding/新 order/turnOrder 时验证 keyed 能力；成功后依据稳定 source 身份增量更新；旧版或不满足契约的 target 使用完整 fallback。保留一个非常便宜的 source family/version capability 标志；不要每 token 扫全量 arrays。

兼容 caveat：JS 第三方 malformed adapter 可以在嵌套对象原地撤掉 API，但 Host 不发送 root notification 时投影器本来也不能获知。若 root 通知发生，当前实现会扫描并检测缺失能力。官方 contract 不允许把同 key source 替换成另一个 source identity 又保持结构引用不变视为常规更新；报告不将这种边界情况称为已证实 Host bug。

### 4.2 思考标题生命周期（P2）

[`mountBodyThinkingHeader`](../src/body.js:1156) 把已装饰 header 放进强 `Set`。MutationBus 回调（第 1205–1220 行）检查 record target 的 owner 和 `addedNodes`，不检查 `removedNodes`。当思考 flow 从外层容器整体删除时，record target 是外层仍存活节点，header 不被加入 candidates；VM 复现的 `retainedHeaders` 在 ancestor removed 后仍为 1，直到 visibility resume 才为 0。

最低风险修复：对存在 `childList` 且 `removedNodes` 含 Element 的记录，仅遍历 detached Set 并 `forget(header)` 已断开的项；或以 removed subtree 与登记 header 的包含关系做定向清理。不能每个 `characterData` token 更新都全扫 Set。功能测试应保证恢复原有 `aria-label` 和 `data-dsc-body-thinking-detail` 属性，无视觉变化。

### 4.3 手绘笔迹（P2）

[`moveMarkupPointer`](../src/image-annotations.js:1256) 每次 pointermove 先 push 新点，再对全部点 `slice()`；[`renderDrawing`](../src/image-annotations.js:1564) 又将点数组完整 `map().join(' ')` 生成 polyline。整个 viewer state 变化还会重新映射已完成 `marks`（见 `renderMarkElement`，约 1490 行）。

结构工作量为 P 点的累计平方增长。外部只读微基准用当前小型测试运行时对数组元素处理次数计数：1,000 次移动为 501,500；2,000 次为 2,003,000。它证明复杂度，不是毫秒/FPS。既有批注 UI 的测试只覆盖两次移动、undo/redo 功能，没有长笔迹的工作预算断言。

最低风险的完整保真方案：

1. pointer capture 期间把完整点序列放在 ref/mutable gesture buffer，不在每个事件里复制全部既有点。
2. 用单个 RAF 只合并 React 显示提交的频率，不丢弃、简化或抽稀输入点；绘制过程每一帧渲染当时完整点序列，确保视觉路径不依赖丢点。
3. pointerup/cancel 前同步 flush 最后一个事件，再用完整 buffer 生成最终 mark、持久状态和导出数据。
4. 对已完成且 identity 不变的 mark 缓存 SVG 坐标字符串，缓存跟随 marks immutable identity 清理；活动笔迹不重用旧缓存。
5. 可在 pointerdown 捕获 image rect，在 zoom/pan/resize 或源图尺寸变化时使 rect 失效；先 benchmark `getBoundingClientRect()` 是否昂贵，再选择是否做。

这把 React/render 端提交从每个硬件事件改为最多每显示帧一次，交互视觉仍受现有动画/帧率限制；完整数据和 pointerup 最终图像保留所有事件坐标。验证要对比最终 exported image 像素/现有点数组、undo/redo、取消、pointer capture loss、快速退出和 image resize。

### 4.4 侧栏导航宽观察（P3）

[`src/chrome.js`](../src/chrome.js:111)：`useNativeExtensionNavigation()` 用 MutationObserver 观察整个 `[data-slot="sidebar"]` 子树，接收 childList、characterData 和 aria-label 属性变化后统一排 RAF。`sync()` 会重新查询所有 panellist glyphs/buttons、匹配行、写属性并测量定位 anchor（第 150–214 行）。它对任意 sidebar 后代内容变化缺少 record-level 过滤。

风险边界：它有 RAF 合帧、有 ResizeObserver，observer 会在 effect cleanup 断开，因此不是无限循环或已证明长任务。还没有安装版 trace 证明 sidebar 高频记录有多少与导航无关，也没有单独测出扫描毫秒。优化前应在测试夹具临时计数：无关子树 mutation 是否触发 sync、每秒 sync 数、sync script/layout duration、测量读写次数；在生产 profile 抽样时谨慎加入短期 diagnostics。

低风险路线：先用 MutationRecord 检查 record target/add/remove 是否在既有 nav 内；只有导航节点或含 panellist slot 的 subtree 变化时才 schedule。发现/替换 nav 的能力保留轻量 observer，nav 绑定后把文字和 aria-label 观察缩到 nav。测试动态 row add/remove、label rename、pin/unpin、nav replacement、unmount attribute/style 恢复。

## 5. Sodium 与“全局 Harness 优化插件”的真实边界

### 能做的

一个普通插件可以减少自己注册的 React/DOM、observer、subscriber 和样式规则成本。DOM/CSSOM 也意味着它理论上能影响页面全局 CSS selector matching；针对受控 DSH 发行版，可考虑把**特定宿主选择器**做精确、版本门控、可回滚的 CSSOM 等价优化。

Sodium 作为跨领域灵感的有效部分，是“精确识别瓶颈 → 改写生成规则/批处理工作 → 与兼容层共同验证”的方法；Minecraft Sodium 是 Minecraft 客户端 rendering engine optimization 模组，目标 GPU/world chunk/model 等工作，不能直接移植到 DOM/React。可参见 [CaffeineMC Sodium 文档摘要](https://github.com/CaffeineMC/sodium)（原仓库），以及 [DSH Claude Style 项目页面](https://github.com/Nwflower/dsh-claude-style) 提到的同名插件优化引擎。外部搜索还命中一篇第三方文章宣称 600 条消息 style calculation 236.9 ms→92.8 ms，但它不是本插件、没有本项目运行环境与可复核基准，因此不作为收益证据。

CSS selector rewrite 不是“只改写不改样式”就自然安全。`:is()` specificity 由参数最高 specificity 决定；展开为多条规则可能改变优先级。`:has()` 改为数据属性则把匹配成本转移到 observer 和同步写属性，扩大 DOM 写入和维护复杂度。规则要验证 source order、specificity、动态伪类、继承、自定义属性、动画、ARIA、focus/scroll 和 theme 切换。

### 不能做的

安装版 DSH 0.2.2-rc.5 官方 `web-client` 文档把职责划分给 Host/Client Model/UI renderer；首个 React root 与 `useSyncExternalStore` adapter 由 Host 统一持有，启动前要等完整 entry roster。单独的主题/界面插件没有协议接管 Host boot 名册、React root/scheduler、Chat source builder、Session stream、IPC/Remote 或 model backend。

在全局注入 React scheduler、patch `requestAnimationFrame`/`setTimeout`、重写 Host stream 发布节奏会改变插件顺序、首帧/焦点/滚动时序，且副作用会跨模块传染。不能把全局调度 Hook 当作本插件的低风险优化。

### 其他路线的取舍

- **Minify：**主要缩小插件传输、解析和物化；不会消除 observer、layout 或 stream 每 token 工作。历史方案估算 bundle eval 约十余毫秒，需以可重复的真实启动 trace 证明其为关键路径再采用。禁止 unsafe property mangling 影响 Host schema/slot/locale/CSS identifiers。
- **`require.async` 分块：**官方包模块系统支持包内 self-contained chunk，但 renderer 首帧仍等待完整 plugin entry roster。只可能降低插件冷功能代码，不会缩短 host roster gate。会新增 chunk 请求、加载失败、取消、卸载和 cold-open 竞态；图片编辑/技能详情等冷功能可单独试验，不能产生可见 loading 或首触延迟。
- **虚拟化：**主 Chat 需要查找、键盘、焦点、选择、history paging、折叠动画、scroll anchoring 和 keyed store。Host 自己在适合的 navigation rail 已做 virtualization。第三方主题插件不应改造主 Chat root；只对插件自有长列表评估。
- **Worker：**Worker 不可直接操作 DOM/React，复杂 snapshot 需要 clone/serialize；适合确认过的插件纯 CPU 大计算，不能为了名义“并行”把每 token 小数据来回传。先压低算法复杂度和不必要工作。
- **Idle：**适合预热未打开的冷面板或可取消索引，不能推迟首帧、焦点反馈、动画帧或实际 Host 动作。idle 忙时可能永不到，需业务上有显式优先级、取消与新版本防护。
- **缓存：**只缓存稳定派生结果，按 session/source identity 和生命周期清理；不得缓存为 Host 另一份权威状态。插件也不能控制 Host 已请求 bundle/chunk 的内部缓存释放。

## 6. 二阶、三阶影响

| 改动 | 直接收益 | 二阶影响 | 三阶/维护影响 | 护栏 |
|---|---|---|---|---|
| 摘要能力复查从 token 路径移除 | token root update 不再遍历所有 Node/Turn | 旧 Host fallback 的错误可能更晚暴露；source 身份误假设会造成事实过期 | 兼容分支/测试矩阵复杂度增加，官方契约升级时要重新审视 | 精确依据 Host identity-stable 合同；能力检查只在结构/绑定替换；旧 API 直接 fallback；测试 root token、结构追加、删除、替换、legacy |
| Set detach 及时清理 | detached thinking DOM 更快可收集 | restore 原 ARIA 时会产生 mutation；MutationBus 可能再次回调 | 若每 mutation 全量扫 Set，会把小清理变 O(H) 高频开销 | 只在 element removal 批次清理；幂等 `forget()`；恢复只发生一次且测试无 observer 自激 |
| RAF 合并手绘更新 | 大笔迹下 pointer handler 不再复制全历史/每事件提交 React | 最后一帧和 pointerup 顺序必须一致；取消/页面隐藏必须 flush/cancel | gesture ref 与 render snapshot 双状态可能复杂，需唯一 commit helper | 单 writer、pointerup flush、保留每个真实点；old behavior visual/export differential |
| 缓存已完成 stroke points | 移动其他笔迹时不重新串行化静态 stroke | cache 占用额外内存，旧 mark stale risk | cache invalidation 是长期维护点 | key 使用 mark immutable identity；数量跟随 viewer 生命周期，强制上限/清理 |
| 导航 observer 过滤 | 无关 sidebar mutation 不触发全量 sync | 新增节点发现仍须可靠，避免漏更新 nav | 需要跨 host DOM 版本测试选择器和 fallback | 保留轻量全 sidebar replacement detector，nav 内部由窄 observer 管理 |
| CSSOM 精确 rewrite | 有机会降低 Host style matching | 来源顺序、specificity 或无法访问 stylesheet 会导致视觉差异 | 每个 DSH release 要重新指纹并维护白名单；其他主题插件冲突 | 默认关闭、精确版本、全量原子回滚、真实 screenshot/pixel + performance trace |
| bundle minify/chunk | 插件冷解析/传输可能降低 | chunk 增加 request/cache/cold open latency | source map、构建链、故障排障和卸载状态更复杂 | 仅以启动数据证明收益；无 loading UI、no first interaction delay |

最重要的系统复杂度原则：每加一个全局层（全局 CSS rewrite、全局 scheduler、通用观测框架），其收益会跨模块，故回归矩阵与升级维护成本也跨模块。优先在单一 feature owner 里优化复杂度和资源生命周期，只有数据证明局部优化不足时，才扩大作用域。

## 7. 建议实施路线（批准后按阶段执行）

### Stage 0：保持可重复性能基线

正式开发前将当前用来量摘要、长笔迹、detach 和导航路径的夹具抽成 `scripts/bench-runtime-performance.mjs`，只测试/开发脚本，不进入生产分支。至少记录：运行 Node/Chromium/DSH release、Host ASAR hash、长会话 Node/Turn 数、根发布频率、浏览器 CPU slowdown、median/p95/max 与样本数。增加真实长会话录制流程：冷启动、5–10 分钟流式回答、切换 5 个长会话、摘要开/关、图片长笔迹。生产采集必须 opt-in、低扰动，不读消息内容，不网络回传。

### Stage 1：修 detached header Set 生命周期（最低兼容风险）

- 增加测试：挂载/装饰 header → ancestor 从 still-connected parent 移除 → 下一次 MutationObserver batch 后 Set 不再持有、ARIALABEL 恢复。
- 对 `removedNodes` element batch 做定向处理，不在字符流 mutation 上扫描全树/调用 querySelectorAll。
- 确认 hidden resume、插件 dispose、header 从一个容器移动到另一个（仍 connected）时不提前忘记。

### Stage 2：摘要 projector 真正走 O(delta) 根更新

- 根据已核实的官方 ChatSnapshot/Turn data contract 建立 binding capability record：source kind/build generation、`order` identity、`turnOrder` identity 与必要的 structure/store identity。
- 新 binding 或结构引用变化时验证 keyed API 并 reconcile；token-only root publish 且 identity 稳定时直接更新当前 chat reference，return，不扫 Node/Turn arrays。
- 仍支持旧宿主：首次发现 keyed API 缺失时进入原 full fallback、释放所有 keyed subscriptions；结构能力变化才再次判断兼容模式。
- 保留 source 的身份一致性检查，不允许“值 API 看似存在但 source identity 被换掉”时旧订阅继续绑定错误对象；如果 contract 要求 source stable，则在开发/测试 fixture 断言，生产保持 O(1) 检查。
- 加规模测试：5k Node/300 Turn 下 1k token-only root publish，Node/Turn ability access 调用数应为 0（结构变更时仍线性一次）；facts publish 和 React notify 应为 0。
- 增加旧 host、混合能力、结构追加/删除/重排、turn deliverables update、解除摘要 mount 的 lifecycle 对照。

### Stage 3：批注路径线性化

- 先扩充现有 browser/Mini React fixture：1k/2k/5k pointer points 的处理计数曲线、最终 marks 的数据相等、导出图片差异、pointerup/cancel、undo/redo、resize。
- 用 refs 收集完整点，不复制全历史；最多每帧提交一次完整当前笔迹到绘制层；完成 gesture 时单次不可变 commit。
- 只缓存完成笔迹的 `points` 字符串，缓存随 mark identity 和 viewer disposal 清理。
- 对低于一帧的超短 gesture，保证 pointerup flush；隐藏页面/取消 capture 要走明确 commit/cancel 语义。

### Stage 4：导航 observer 精准触发

- 临时加计数证实典型页面中无关 mutation 比例与全量 sync duration。
- 若可测收益明显：record.target 在 nav 外、added/removed subtree 不包含 panellist 和 nav wrapper 时跳过同步；保留 host sidebar replacement 发现器和 RAF 合并。
- 验证在右侧目录按钮、pin、插件列表更新、宿主 aria-label 变更、nav 替换和展开/收起后定位一致。

### Stage 5：独立实验（不进默认路径，除非证据足够）

1. Host CSS selector exact whitelist prototype，默认 off，版本指纹与 UI/performance trace 比较。
2. 插件 bundle minify：只对比 parse/evaluate、启动 long tasks、gzip 和 devtools 可读性；不改 property names。
3. `require.async` 插件冷模块：先证明它不是首帧必需并测首开 p95；冷开变慢/加载状态可见时撤销。

## 8. 验收指标和回退门槛

### 必须保持的语义

- 外观截图（light/dark、active/inactive、正文/工具/图片/overlay）没有差异；CSS 和动画声明无变化。
- 现有交互、DOM 关键结构、ARIA、键盘、焦点、滚动、history/paging 和 Host API 调用次数/顺序保持不变。
- 图片最终笔迹点与导出图不丢点、不发生坐标偏移。
- 所有 observer、subscription、RAF、timer 在 hide/unmount/session switch/disable 生命周期释放。

### 性能目标（以当前审计基线为比较面）

- 摘要 token-only root publish 的能力扫描：从 5k `nodes.get` + 3,333 keyed `nodes.source` + 300 turn source / publication 降至常数 0；facts publish 仍为 0。新增/移除 Node/Turn 才进行 O(N_delta) reconcile（初次绑定可为 O(N)）。
- 思考 header detached cleanup：在一次 element removal observer batch 后强 Set 中无 detached registered node；字符文本 token 更新不新增全 Set scan。
- 1k/2k/5k 点的工作量随点数近线性增长，不出现 `slice` 全量历史点；输出 marks 和图像完全一致。
- 导航：先记录现状，只有无关 mutation 占比高且确实触发可测量工作时实施；行为用例零退化。
- 性能结论使用相同硬件/Chrome/ASAR/会话 fixture，至少 5 次取中位数并报告 p50/p95/max；长任务 >50 ms 数、frame interval p95/max、CPU time 与 heap after GC 分别记录。不能只报告“FPS感觉更好”。

若任何优化增加可见延迟、改变动画/焦点/滚动/绘图结果、出现 stale summary 或 Host call 变化，该阶段回退；不要捆绑多个阶段，以免无法定位回归来源。

## 9. 方案结论

第一性原因不是“主题 CSS 一定拖慢整个 Harness”，而是更新事件被反复扩散到不相关的数据和节点、每帧工作规模不受控、少数长操作逐事件重算历史全量数据，以及 detached DOM 强引用未及时清理。0.5.17 已处理了多个根因，但还没有把所有高频路径变成 O(delta)。

最优解是先修确定的局部算法/生命周期问题，再在官方 stable keyed source 契约上消除摘要 token 路径的能力重扫；真实样式计算若仍是长会话主要耗时，再实验性评估精确 CSSOM 白名单。这个顺序覆盖直接效果和下游复杂度：局部数据流优化可减少主线程工作且维护边界清楚；全局 CSS 或 scheduler 改写可能扩展收益，也同样扩展 UI 回归和跨版本维护成本。

## 10. 外部参考

- [Electron 性能指南](https://www.electronjs.org/docs/latest/tutorial/performance)：主线程阻塞、明确测量瓶颈与资源使用的通用原则；DSH 本身虽是 Electron app，这些一般原则可作背景，不能替代本项目实测。
- [CaffeineMC Sodium](https://github.com/CaffeineMC/sodium)：Minecraft 高性能渲染优化模组，是跨领域命名/优化方法的参考，不是本项目代码/宿主边界的直接实现。
- [DSH Claude Style](https://github.com/Nwflower/dsh-claude-style)：另一个 DSH 风格插件，公开说明提到 Sodium 名称与独立优化组件；不使用其宣称的数字作为本项目收益。
