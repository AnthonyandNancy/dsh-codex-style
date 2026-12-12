# DSH Codex Style 四模块计划自检与根因证据

- **日期：**2026-12-13，Asia/Singapore。
- **用户授权：**自检计划、确认四个子任务的依据并查找根因；不等于授权实施产品修改。
- **方法：**依照 Superpowers 的 systematic-debugging、writing-plans、dispatching-parallel-agents、verification-before-completion；分模块调查，主代理复跑关键证据，再修订文档。
- **产品基线：**`main` / `2b64c3ce0dadd0e9831d21d52c45bc96037f793b`，`@anthony/dsh-codex-style@0.5.17`；Node `v24.19.0`，Windows x64。
- **宿主基线：**安装 ASAR 中 Chat / Conversation / Modules 均为 `0.2.2-rc.5`。ASAR SHA256：`83056cd15d2bd3d42c076362dfb07d2c4b920d579f1c374680dd34bbf2a2877d`。
- **边界：**只改审计、规格和计划文档；诊断脚本、提取副本和日志置于忽略的 `.investigation/root-check-*/`。没有改产品源码/正式测试/CSS/lib，没有 build、提交、安装、发布或操作 DSH profile；没有读取真实会话或启动真实 DSH。导航使用临时 Chrome 隔离夹具。

## 1. 总结：四项都有依据，但不等于四项都能立即改产品

| 模块 | 根因/机制是否找到 | 本次实证 | 计划判断 | 产品执行状态 |
|---|---|---|---|---|
| A 思考标题生命周期 | **是**：subscriber 忽略祖先 removal，强 Set 未及时释放 | 真实 bus + fake observer；原实现 Set=1，计划回调内存反事实 Set=0，原 ARIA/detail 恢复 | 最小修复方向有依据；补 hidden/resume 边界 | **可进入执行审批，未实施** |
| B 摘要能力扫描 | **是**：root update 先做全量能力检查，之后才同结构早退 | 5k nodes/300 turns/200 次配对；有 root 扫描、node-only 无全图扫描；核验安装宿主发布链 | 补触发范围、配对对照；当前扫描同时承担旧 target 兼容检测 | **诊断/兼容依据成立；fast path HOLD** |
| C 图片长笔迹 | **是**：每 move slice 历史点，每活动 render 全量格式化 | 原30项 + 计划6项在内存候选中36 pass；1000/2000 moves 计数、pending snapshot/undo/export 对照 | 正常前向固定尺寸的优化成立；保留静态 mutable marks 和 retry 限制 | **可进入执行审批，未实施** |
| D 原生导航观察 | **是**：whole-sidebar MO → RAF → 全量 sync；某些外部变化也是必要几何信号 | 原文 browser 3 pass/0 fail/0 skip；位置变、尺寸不变时 MO1/RO0；有真实 pendingRAF 取消证据 | 测量/合同计划成立，不支持直接过滤 nav 外记录 | **诊断/合同依据成立；过滤 HOLD** |

**自检结论：四项不是凭空列出的优化点；A/C 有可复现的问题与最小候选，B/D 有可复现成本和不能贸然删除它的合同理由。** 未采集生产 trace，不能说这四项已解释用户机器上全部卡顿，亦不能把合成累计耗时换算成 FPS 或实际 CPU 降幅。

入口：[总索引](2026-12-13-codex-performance-followup-index.md)；设计：[后续规格](../specs/2026-12-13-codex-performance-followup-design.md)。下文 `src` / `scripts` 行号对应上述未变产品基线；安装包成员统一以前缀 `dsh/node_modules/@deepseek-ai/` 表示。

## 2. A：思考标题强引用生命周期遗漏

### 2.1 从事件到滞留的因果链

1. `src/body.js:356–395` 的 `createMutationBus` 观察 body subtree 的 childList/characterData/指定属性。
2. `371–383` 将筛选后的**原 record**直接交给 subscriber；不会丢 `removedNodes`。
3. `1156–1195` 的 `mountBodyThinkingHeader` 初次扫描，把已装饰 header 加入 `decorated` 强 Set。`forget()` 在 `1180–1187` 移出 Set、删除 detail 并恢复 prior `aria-label`。
4. `1205–1220` 的当前回调只检查 `record.target` 和 `addedNodes`。整个 ancestor 移出时，target 是 ancestor 原父节点，位于 header 外；addedNodes 为空，故没有 candidate，`forget()` 不执行。
5. `1196–1200,1224–1227` 的 resume/dispose 会清理，但前台持续时不会凭空触发 resume。

所以根因不在 observer 数量、不在 bus 未传数据，而在 **owner 的 removal 生命周期分支缺失**。

### 2.2 最小反事实

`node .investigation/root-check-thinking/removed-ancestor-check.mjs` 使用现有 `lib/client.js` 中的真实 bus/owner，FakeMutationObserver 回调传入 `target=body, removedNodes=[ancestor]`，header 最终 disconnected：

| 状态 | decorated.size | aria-label | detail 属性 |
|---|---:|---|---|
| 原实现 delivery 后 | 1 | `正在思考 detail` | `' detail'` |
| 仅内存采用计划 onRecords 后 | 0 | `original` | null |

probe 另断言 bus 收到的是同一 record 引用，且仍含同一 ancestor。这把问题定位到 subscriber，而非只证明“某个测试期望失败”。

本次还重跑原文契约测试：detach 回归在原实现按预期 RED；token-only workload `tokenScans=0`。计划仅在批次含 Element removal 时扫描登记 Set，保留同批 reparent 后 connected 的 header，不让文本/token 更新多一次全登记遍历。

### 2.3 局限与执行 gate

- Fake observer 不是原生浏览器 MutationObserver；本次没有 heap snapshot、真实 GC 或积累速率证据。
- 页面 hidden 时 bus 会暂停 observer（`405–416`）；隐藏期间的移除仍等 resume/dispose 才清理，计划不改变此现状。
- 最终执行仍需原文 TDD、原生 DOM/ARIA、共享 observer、卸载/可见性回归与全量集成；内存候选不是已交付产品修复。

对应：[A 计划](2026-12-13-codex-thinking-header-lifecycle.md)。证据：`.investigation/root-check-common/thinking-rechecked.log`、`document-snippets-success.log`。

## 3. B：摘要 root publication 能力扫描

### 3.1 根因是能力核验，不是 facts 重建

- `src/session-summary.js:621–622`：root subscription 调 `update`。
- `586–590`：先计算 `supported`，其中调用 `nodeSourceMissing(next)` 和 `turnSourceMissing(next)`。
- `553–565`：遍历 order，对全部 N 个节点 `nodes.get`，对相关 R 个节点再读 keyed source。
- `537–550`：遍历 Turn reader，逐个检查 deliverables source。
- `591–594`：**之后**才根据 order/turnOrder 引用早退；避免 reconcile/build，不避免前述扫描。
- `357–359`：facts 相同不通知，不能证明没有做前置工作。

当前约束保留未知/旧 target 的同引用能力降级检测。`scripts/test-client.mjs:15312–15318` 明确要求它在本次 root 就进入 full fallback 并释放 keyed subscriptions；不能只搬早退、删断言或永久信任一次 duck typing。

### 3.2 配对实验：只改变是否发布 root

初始化/首订阅后清零。每组5次独立 fixture；5000 nodes（3333相关、1667 assistant）/300 turns/200次更新。有 root 和 assistant-node-only 两组都真正替换 assistant 文本并发布其 node source，唯一差异是是否再发布保持结构/readers 引用的 root。

| 每200次更新的工作量 | assistant node + root | assistant node-only | relevant node-only，贡献不变 |
|---|---:|---:|---:|
| nodeGet | 1,000,000 | 0 | 200 |
| nodeSource | 666,600 | 0 | 0 |
| turnValues | 200 | 0 | 0 |
| turnSource | 60,000 | 0 | 0 |
| nodeValues / turnGet | 0 / 0 | 0 / 0 | 0 / 0 |
| facts 通知 | 0 | 0 | 0 |
| facts identity | 保持 | 保持 | 保持 |

主代理复跑同一配对脚本的累计 elapsed（ms）：root 组 median **52.2608**、p95/max **62.2955**；assistant-only **0.0435 / 0.0443 / 0.0443**；relevant-only **0.2311 / 0.4581 / 0.4581**。p95 采用 nearest-rank，5样本时等于max；这是**合成 Node/VM 窗口**，不是每帧时间，不能与先前43.07ms或另一次49.956ms混作同一采样。

Node/Turn 同引用降级各自与 full oracle 一致并释放全部 keyed listeners；主代理新鲜重跑现有摘要回归 **7 pass/0 fail/0 skip**。新增配对 snippet 也已在原 HEAD 内存执行通过。

### 3.3 宿主已合批，不能称“每 token 必发”

新鲜提取安装 ASAR：

| 成员与行号 | 查到的机制 |
|---|---|
| `dsh-client-ui-chat/src/client/conversation-nodes/assistant.ts:332–336` | step/start 为 none；live usage/finish 为 none；其他 live chunk 为 animation-frame；非 live 可 immediate |
| `dsh-client-ui-conversation/src/client/conversation/assembly.ts:141–157` | animation-frame 已 pending 时直接返回；跨三次 rAF 才 flush；none 不立即发；immediate 取消待处理帧后 flush；无 rAF 直接 flush |
| `.../assembler.ts:448–466,1001–1033` | active target 有 upserts/timelineDirty 才驱动 builder、安装 snapshot，再发布 local sources |
| `dsh-client-ui-chat/src/client/conversation-nodes/chat-snapshot-builder.ts:1164–1167,1189–1212` | 非结构更新可保留 order/readers，返回新 Chat wrapper，故 same-ref 结构 root 更新确能发生 |
| `.../conversation/assembly.ts:83–88,183–185` | target source 订阅 bound conversation snapshot；只有 changed 才 snapshot.set |

执行实际提取的 `BoundConversation` 类，仅 mock feed/assembler/rAF：200个 animation-frame feed changes 同队列时 drain前0 flush/0 root；三次 rAF 后1 flush/1 root；无rAF时200/200。它验证调度代码，不是生产 cadence 的观测；没有给实际 Hz、token/root 比率或其他 target 贡献下结论。

### 3.4 Scope：摘要入口不等于常驻 facts

- `src/session-summary.js:1431–1433` 只给当前 mounted session 渲染 Seat。
- `1465–1484,1528` 仅 `wantsOpen && display` 挂 Content；facts hook 在 Content `1165–1167`，首 listener 启动、末 listener 清理见 `618–645`。
- `src/body.js:1734,1754–1756` 初始 open=false 会被设置更新；本次未读 profile，不能推断用户实际默认开关。
- 宿主 `assembly.ts:44–46`、`assembler.ts:476–484` 的 target 激活持续 session lifetime；**宿主 projection 继续，不代表已关闭摘要仍有插件 facts listener**。

### 3.5 为什么仍 HOLD

官方 Chat/Turn 的 stable source 合同真实存在：`snapshot.ts:32–37,110–118`；`conversation.ts:37–52,104–112,281–285`。但同文件 `316–333` 的 Definition 没有 provider provenance/capability；`definition-registry.ts:17–23` 的 entries 不给来源；Modules `manifest.ts:85–99,135–145,433–439` 只证明 Host release，不证明当前 target binding 持续由官方 builder 提供。Chat `client/index.ts:1–69` 不公开内部 builder definition。

对可在同结构引用内任意撤销一个 nested source 能力的未知 target，若仍要求本次 root 同步检测，没有可靠变更信号，就没有已证明的普遍 O(1) 等价核验。轮转、节流、release白名单都会改变覆盖/延迟；局部循环优化只可能降常数，本轮没有收益证据。

解除门禁须取得公开、廉价、可撤销且绑定实际 Definition/binding 的来源合同，或用户重新批准兼容范围变化并评审新规格。**诊断成立，不等于 fast path 获批。**

对应：[B 计划](2026-12-13-codex-summary-capability-scan.md)。证据：`.investigation/root-check-summary/root-cause.md`、`host-extract.log`、`identity.json`；主代理日志 `.investigation/root-check-common/summary-paired-rechecked.log`、`host-cadence-rechecked.log`、`summary-existing-rechecked.log`。

## 4. C：长笔迹平方历史处理与候选边界

### 4.1 根因与公式

`src/image-annotations.js:1256–1267` 每 move `push` 后 `slice` 全点历史；`1564–1568` 每活动 render 全 `map().join()`；静态 mark 路径 `1490–1508` 也仍遍历已完成笔迹。

令 m=moves、N=m+1，在无已有 mark、固定 base dimensions、正常前向渲染的计数窗口：

- 原 move slice：`Σ(k=2..N)k = m(m+3)/2` 个点。
- 原活动 map：`Σ(k=1..N)k = N(N+1)/2` 个点。
- 原 during 坐标读取：`N(N+1)`；候选增量格式化只读 `2N`。
- 候选完成时 fixed-prefix 一次复制再读 `2N`，累计 `4N`；不是“最终不复制”。

| during 工作量 | 原1000 moves | 内存候选1000 | 原2000 moves | 内存候选2000 |
|---|---:|---:|---:|---:|
| slice copied | 501,500 | 0 | 2,003,000 | 0 |
| map mapped | 501,501 | 0 | 2,003,001 | 0 |
| coordinateReads | 1,003,002 | 2,002 | 4,006,002 | 4,002 |
| 完成后 coordinateReads | 1,005,004 | 4,004 | 4,010,004 | 8,004 |

### 4.2 已做的反事实，不是产品实现

只将文档 snippets 通过字符串变换插入**内存源码**和 VM fixture：

- 现有原始单元 **30 pass/0 fail/0 skip**；原活动预算按预期 RED（copied501500）。
- 缺 helper 的 RED 原因为指定 helper 未定义；仅内存加入 helper 后2项 GREEN。
- 完整内存候选跑原30项 + 计划6项：**36 pass/0 fail**；原 down/move点序列、up不采点、single-point/cancel、undo/redo、mutable marks与Canvas oracle不变。
- 1000/2000 moves 的 committed mark 交给原 `imageAnnotationDrawMarks`，得到1001/2001条正确有序 moveTo/lineTo 指令。
- hold-render 对照原/候选 Viewer：已render2点、后续2个move pending再up，两者都只提交已render2点；cancel→up、未render down→up都不提交。没有偷换为 buffer 全长提交。

### 4.3 不能扩大承诺

Mini fixture 的 setter 同步 render，`svgPoint:321–325` 本身不额外render；effects不运行，up在store.set前先setDrawing(null)，因此up后静态 mapped=0、显式rerender后mapped=N的计划预算正确，但不能外推真实 React batching/concurrency/订阅次数。

旧prefix回退或反复尺寸切换会重建cache：P=1000/2000，各反复P次得到2,000,000/8,000,000次坐标读取。计划已经限制“正常单向、固定尺寸”，没有证明任意 retry 都线性。公开 mark/points 可原地修改，静态 identity cache继续HOLD。

未证明字符串 flatten/分配、React比较、SVG points解析/paint、GC、真实像素和FPS；无已有mark的预算不代表旧静态marks成本消失。真实React、切图/卸载与全量集成仍须在实施后验收。

对应：[C 计划](2026-12-13-codex-image-stroke-work.md)。证据：`.investigation/root-check-strokes/verify.mjs`；主代理 `.investigation/root-check-common/strokes-existing-rechecked.log`、`strokes-candidate-rechecked.log`；原baseline `.investigation/root-check-common/stroke-baseline.log`。

## 5. D：宽 MO 的重复工作与必要几何信号

### 5.1 原文 browser snippets 已跑，不再只是语法审查

复用 `clientComponentFixture`、安装ASAR的React/Host资源与指定Chrome；截断真实desktop boot、拦截夹具资源，不连接真实会话。`src/chrome.js:111–235` 的hook与现有bundle完全一致，无需build。

原文四个执行单元（helper + workload + position + cleanup，分布于3个JS fence）实际 **3 tests/3 pass/0 fail/0 skip**。另有navreplace/五次计数、局部信号各1 pass。

### 5.2 信号链实测

`src/chrome.js:217–220` 对整个 sidebar 观察 childList/characterData/aria-label；`216` 的 RAF gate 排 full sync（`150–214`），最后测 target rect并写4变量。

| 本机案例 | updates | MO回调 | RO回调 | schedule | RAF请求 / sync | geometry reads / style writes |
|---|---:|---:|---:|---:|---:|---:|
| 固定尺寸噪声同步burst | 1000 | 1 | 0 | 1 | 1 / 1 | 1 / 4 |
| 同噪声跨frame更新 | 30 | 30 | 0 | 30 | 15 / 15 | 15 / 60 |
| 外文字仅移动target位置 | 1 | 1 | 0 | 1 | 1 / 1 | 1 / 4 |

五次工作量 counts 一致；MO/RO/RAF细分来自fixture所服务的**内存bundle局部插桩**，不是全局prototype patch。15/30是该机实际调度结果，不是可移植断言。同步burst已经合帧，不能说1000条记录必定1000次sync。

关键反例：外文字变长使 target `{left:0,top:154,width:64,height:180}` → `{left:0,top:334,width:64,height:180}`；CSS top=334px，focus/scroll保持。target RO为0，MO是本次必要的位置重测信号。因此“nav外记录一律过滤”不安全。

主代理复跑5次wall-time统计：burst median约49.90ms、p95/max50.00ms；跨frame median约549.90ms、p95/max550.10ms。包含等待rAF，不是脚本/layout CPU时间或性能改善。

### 5.3 Cleanup/replacement 与未证明的范围

- mutation后微任务：MO1/已请求RAF1/sync0；unmount确认pending=true，之后三RAF仍sync/read/write全0。
- 相关attributes、4CSS变量及priority恢复，包括初始 `11px !important`。
- navreplace重新标记row/title/top；旧5类listener移除，新nav绑定同5类；fresh nav另计4次CSS写，不能把包在旧nav上的计数0误读为无写入。
- 额外更严格的outerHTML等式探针失败：清变量后原本无style的fresh nav留下 `style=""`。失败日志保留，**不是原文snapshot合同失败，也不代表已证明严格DOM全等**；这是现有实现边界，本轮不修它、不把它算入本次优化。
- 夹具不加载插件CSS；未证明生产完整样式/像素、aria-label布局无关性、复杂pin/unpin、同名panel或长侧栏CPU/layout收益。

因此D计划适合交付测量/几何/清理合同，过滤继续HOLD。未来具体scope确有layout-inert证据时才另开设计，不能把本机噪声构造泛化成所有外部节点。

对应：[D 计划](2026-12-13-codex-native-nav-observation.md)。证据：`.investigation/root-check-nav/{evidence.json,signals.json,verification.json,outerhtml-probe-failed.log}`；主代理 `.investigation/root-check-common/nav-{original,evidence,signals,verification}-rechecked.log`。

## 6. 自检发现并修订的计划缺口

| 项目 | 原缺口/误读风险 | 本次文档修订 |
|---|---|---|
| 共用输出路径 | 子计划先写 `*-after.json`，集成又写同路径；runner的wx将正确报EEXIST | 集成改 `*-integrated.json`，分列before/after/integrated；重跑另开目录，不覆盖证据 |
| shell失败传播 | 只有`set -o pipefail`，失败pipeline后仍可能继续命令并以最后成功掩盖 | baseline/final命令块从开头用`set -euo pipefail`；统计与完整日志仍须人工检查 |
| 统计测试 | 原5点样本不能区分nearest-rank p95与max，也没测偶数median | 加4点偶数median、20点p95=19/max=20与Infinity拒绝 |
| 摘要归因 | 无node-only配对；“token成本”易混作实际发布频率/常驻订阅 | 加一个完整配对test，明确root/Content scope，记录三rAF/none/immediate；runner仍只发一条workload diagnostic |
| A生命周期口径 | 前台移除与hidden暂停的清理时点容易混淆 | 补hidden时等resume/dispose，未扩改可见性策略 |
| C证据状态 | 只有baseline/helper验证容易被误认为完整修复或全部线性 | 补内存36项、pending-prefix对照与retry反例，不承诺端到端或任意retry线性 |
| D证据状态 | 旧总索引还说新夹具只过语法审查 | 更新为实际browser3项通过，保留CSS/DOM严格等式边界和过滤HOLD |
| 旧审计建议 | 原RAF/cancel flush/静态缓存/nav外过滤不满足后续零语义合同 | 在原审计顶部加日期更正，明确后续规格/计划优先；原审计历史测量未冒充本轮结果 |

共用runner文档代码在独立scratch**合成子进程**中复核15项：统计、4个case各5次diagnostic、skip/fail/missing/duplicate/nonfinite/unmatched拒绝、wx拒绝覆盖、新integrated路径以及shell失败传播。它证明编排工具，不是四模块的生产性能测试。Node v24的unmatched selection可报告“文件容器pass1”，runner仍因缺diagnostic拒绝，不能只看exit0/pass1。

诊断开发过程也发生过scratch错误：Windows路径规范化、replace replacement中`$'`语义、unmatched预期错误类型，以及首次TS strip-only不支持parameter property；均未改产品，修正后复跑。保留原失败日志与最终成功日志，不用失败探针冒充产品问题。

## 7. 复现、证据包与验收边界

### 7.1 最小复跑（仓库根，Git Bash，前条成功再继续）

```bash
set -euo pipefail
node .investigation/validate-performance-plan-snippets.mjs
node .investigation/root-check-thinking/removed-ancestor-check.mjs
node .investigation/root-check-summary/causal-probe-paired.mjs
node .investigation/root-check-summary/host-cadence-probe.mjs
node --test --test-name-pattern='^summary (facts projector|source fallback|projector tolerates|lifecycle)' scripts/test-client.mjs
node --test scripts/test-image-annotations.mjs
node .investigation/root-check-strokes/verify.mjs
node .investigation/root-check-common/validate-runner.mjs
node .investigation/root-check-nav/prepare.cjs
node --test --test-name-pattern='^native nav ' .investigation/root-check-nav/run.mjs
node --test --test-name-pattern='^scratch nav evidence ' .investigation/root-check-nav/run.mjs
node .investigation/root-check-nav/prepare-signals.cjs
node --test --test-name-pattern='^scratch nav local bundle ' .investigation/root-check-nav/signals.mjs
```

导航prepare自设本文规定的ASAR/Playwright/Chrome环境，临时文件局限scratch；不能在缺依赖时把skip当通过。host cadence探针需先运行 `root-check-summary/host-extract.mjs` 提取对应安装包成员；它只读安装包，副本不进入提交/分发包。保留本地提取副本用于本次溯源，不能把缓存当未来安装版权威。

### 7.2 交付与状态

本轮修订原审计、后续规格、总索引和四计划，新增本文；所有任务checkbox保持未实施状态。修订版ZIP与诊断证据包独立提供；证据包含脚本、必要日志和SHA256清单，不分发宿主ASAR/源码副本、产品bundle或浏览器临时profile。源码仍从当前仓库读，安装宿主仍由用户本地提供。

最终文档验收须覆盖所有相对链接/代码围栏、JS与shell片段语法、修订后的snippets实际行为、产品/正式测试哈希及tracked零差异。**本轮没有新鲜build和全量npm test，历史698/698仅是历史记录。** 计划全文存在不代表产品兼容/视觉/性能已完成验收。

### 7.3 后续仍需授权的动作

1. 用户明确批准实施A/C后，先建立执行基线/隔离worktree，再按计划TDD、最小修改、独立审查/提交、完整安装ASAR集成和行为/视觉验证；本轮不自动开始。
2. B继续诊断/合同记录；公开provider门禁缺失前不落产品fast path，不弱化旧target同引用降级检测。
3. D继续诊断/合同记录；无可验证几何等价前不落record过滤。
4. 只有获新的采样授权并取得合适生产trace，才能量化实际卡顿贡献；不凭本次合成计数承诺总体提速百分比。
