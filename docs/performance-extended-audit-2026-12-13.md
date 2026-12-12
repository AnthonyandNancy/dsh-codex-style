# DSH Codex Style 扩展性能自检：代码、动画周边、算法与按需加载

- **日期：**2026-12-13，Asia/Singapore。
- **用户要求：**还不执行；在不改动画、功能、界面和样式的前提下，继续检查代码/算法优化、按需加载和其他空间。
- **本轮边界：**只读产品与安装宿主；只在 `.investigation/extended-check-*` 内编写诊断、记录结果，新增本文。不改源码、正式测试、CSS、lib、动画参数、文案、DOM、交互、焦点/滚动、配置/profile；不 build、不提交、不安装、不发布，不连接真实会话。
- **基线：**`main`，HEAD `2b64c3ce0dadd0e9831d21d52c45bc96037f793b`，插件 `0.5.17`。
- **范围关系：**补充[上轮四模块根因自检](superpowers/plans/2026-12-13-codex-performance-plan-self-check.md)，不把已知 A 思考标题清理、B 摘要扫描、C 活动笔迹、D 导航观察过滤再次计作新增发现。A/C 尚未实施；B/D 原有产品 HOLD 不解除。

## 1. 三个问题的直接答案

1. **代码、动画周边与算法还有空间。**新增四项有工作量依据的候选：工具入场动画 owner 的无关 Text-removal 清理扫描、排序 comparator 重复转换时间戳、图片 recall 的全 targets 关联查找、导航历史在后置去重之前的无效数组复制。优化对象是辅助工作，不是删动画、减帧或改视觉。它们仍是待设计/验收候选，不是已修复产品。
2. **真正按需加载在当前宿主上技术可行。**安装随附公开 `ClientBundleRequire.async()`，并有 chunk 路由、缓存和 revision 失效实现；不是必须依赖私有 hack。但当前插件是单文件拼接、共享词法作用域，不能直接剪文件。首次点击才加载会引入异步等待和新的失败点，因此不能宣称满足“首用响应、错误行为、功能和动画触发完全不变”。严格零变化下，不直接采用 click-to-load。
3. **还有冷启动体积、共享订阅等条件空间，但不宜盲目做。**可先审纯 JS 构建压缩/资源布局，保持解码后的 CSS 内容与插入顺序不变；同 session 多处出现的订阅共享仅为低优先级条件候选。没有生产 trace，不给总体提速百分比或 FPS 承诺。

**建议的优先级不是执行授权：**先研究低耦合的本地重复工作，再研究 recall 索引和导航内部分配；真实代码拆块单独设计、单独验收。保留现有已惰性机制，不为“按需”暂停后台通知、延后缩略图或改变状态恢复。

## 2. 证据等级与未测范围

| 等级 | 含义 | 本轮例子 |
|---|---|---|
| S | 当前源码/公开合同能直接确认机制 | comparator 内时间转换、公开 `require.async`、bundle 全文拼接 |
| V | 原函数在隔离 VM 中有确定性工作量计数/对照 | 40,000 次无关清理访问、107,902 次时间键读取、recall N² 检查 |
| C | 仅内存候选通过特定行为对照，不是产品补丁 | 工具入场清理 gate、单次排序时间键 |
| H | 缺少收益或等价依据，暂不推荐落地 | 通用 derived memo、文本 Range 缓存、共享订阅生命周期 |

本轮没有浏览器真实布局/动画轨迹、生产长会话 trace、heap、网络传输测量或首开响应测量。VM 中的 DOM/React/transport 均为隔离夹具；宿主 loader 使用安装包编译产物，但 `loadBundle` 是假的。操作计数不能直接兑换 CPU、FPS 或启动时间。

## 3. 新增四项有依据的候选

### E1. 动画不改，减少工具入场 owner 的无关清理扫描（S/V/C）

**源码链：**`src/body.js:1347–1390`。`:1352` 对任意 `removedNodes.length > 0` 设置 `checkDecorated`；`:1366` 虽排除 streaming 正文的候选发现，`:1388–1390` 仍遍历全部 `decorated`/`pending`，判断 label 连接状态/选择器及 group 连接状态。正文 `textContent` 替换产生 Text removal 时，也可能触发这段清理。

**直接计数：**未修改的 `mountBodyToolEntrance()`，fake DOM/MutationRecord shape：40 个已登记 label，1000 次 streaming 正文 Text 替换批次，得到 **40,000 次 decorated key 访问**；元素移除对照仍访问40次并清掉 detached label。

**局部探索：**只在内存将清理触发缩为“存在 Element removal，或 attributes record”；不改变候选发现、group 登记、播放、动画监听、RAF 或任何 CSS。4 个 decorated + 1 个 pending 的对照结果：

| 事件 | 原实现访问 decorated/pending | 内存候选 | 可观察写入 |
|---|---:|---:|---|
| 纯 Text removal | 4 / 1 | 0 / 0 | 都无写入 |
| attributes | 4 / 1 | 4 / 1 | 对照一致 |
| 同批移除+加入且最终 connected | 4 / 1 | 4 / 1 | 对照一致 |
| Element detach | 4 / 1 | 4 / 1 | 相同移除 intro，pending 断开 |
| animationend / animationcancel | 0 / 0 | 0 / 0 | 相同 shown / 清除序列 |

最终 registry 与属性写入序列一致，但这不是原生 MutationObserver/可见动画证明。正式门禁应补真实 MO 混合批次、工具组/节点复用、隐藏恢复和卸载；不改 animationend/cancel 的处理范围。

**收益边界：**只把无关批次的清理从 O(K+P) 降为检查该批 removal；K/P 是当前登记的 label/等待组，不是整个会话历史。工具结束、暂停、卸载会清理，实际 K 可能很小，不能凭40×1000构造推断生产贡献。

**证据：**`.investigation/extended-check-animation/{count-workload,compare-controls}.mjs`；主代理复跑 `extended-check-common/animation-rechecked.log`、`animation-controls-rechecked.log`。

### E2. 排序期间每条记录只转换一次时间戳（S/V/C）

**源码链：**`src/client.js:1334–1335` 的 `sessionUpdatedAt()` 保留 `Number(value) || Date.parse(value) || 0`；`:1419,1446,1450` 在 comparator 中反复调用；`:1848–1851,1876–1886` 派生最近会话/项目成员顺序。已有 `useMemo`，不是每 token 必做：相应 catalog/归属/排序输入失效才重算。

**计数对照：**5000 条打乱的普通 ISO 时间戳记录，原 `sortProjectMembers()` 调用时间键函数 **107,902 次**；只在本次派生内预计算键 **5000 次**，完整 ID 顺序一致。

**可审方向：**在已知普通数据快照调用点做单次派生的 decorate-sort-undecorate/局部 Map；不跨快照按对象引用缓存，不修改行对象、公共数据结构或通用 `updatedAtOf` 回调合同。

**门禁：**numeric string/ISO/非法值/零值沿用原转换；相同时间保持稳定顺序，不加新 tie-breaker；覆盖置顶、归档、手动顺序、重复成员、输入不修改。getter、Proxy 或有副作用的 callback 是提前求值不普遍等价的反例，不能把该优化泛化到所有输入。

**收益边界：**只减少重复转换，不减少排序比较数、行创建、DOM 或事件频率；增加一个本次派生临时索引。字符串日期受益可能较大，纯数值/小目录收益可能很小，未测真实耗时。

**证据：**`extended-check-algorithms/probe.mjs`、`evidence.json`、`findings.md`；主代理复跑 `extended-check-common/algorithms-success.log`。

### E3. 图片 recall 用 `(sessionId,token)` 关联索引代替全 targets 扫描（S/V，索引候选未实现）

**源码链：**`src/image-annotations-integration.js:494–504` 每次 hydrate 遍历 `runtime.targets.values()`，再按 session/token/hydrated 过滤；`:511–513` ready cache 命中也扫描；`:536–537` RPC 成功亦扫描。`:1485–1489` 历史图片 cell 挂载就安排 recall，**无需先打开 viewer**。

**原函数计数：**fixture 中先建 N 个不同 token 的 target，再让每个 token 恢复。网络 mock 每 token 恰一次，ready 后重访不新增 RPC；本地检查仍如下：

| N | 首轮 target 检查 | ready 后再次全部调用的额外检查 |
|---:|---:|---:|
| 10 | 100 | 100 |
| 100 | 10,000 | 10,000 |
| 1000 | 1,000,000 | 1,000,000 |

一般为每 hydrate O(M)、N 次 O(NM)，该构造 M=N。网络去重已经有，不应再报告为“重复请求”。

**可审方向：**运行时私有 `recallKey → Set<target>` 反向索引，只访问对应 bucket。不能是单 target：同 token 可出现在多个 draft/history target；也不能因现有 ready 状态就完全跳过 hydrate，新建 target 仍需同步。

**必须守门：**创建/重绑路径 `:590–719`、同步改 token `:1010`、clear 改 token `:1077`；同 session/同 token 多目标、不同 session 同 token、本地编辑保护、ready 重挂、异步回复与停用交叉、clear 成功/失败。可关联 `:1072–1075` 的 clear 查找，但不改变其副作用/调用时序。

原有 `runtime.dispose():406–425` 清 targets/recallStates/promises；fixture 清理后三者均为0，新增索引也必须清。**不借此 LRU、不随 cell unmount 删除原 targets/recallState、未同步批注或原图 bytes。**索引会增加一些引用/维护成本，本轮未实现索引，也未完成其等价验收。

**证据：**`extended-check-inactive/count.mjs`、`results.json`；主代理复跑 `extended-check-common/inactive-rechecked.log`。没有实际耗时或生产泄漏结论。

### E4. 导航内部先做轻量状态判断，避免随后被丢弃的历史复制（S/V，合同需设计）

此处是 `src/navigation.js` 的内存历史模型，不是上轮 D 的 `src/chrome.js` 原生 nav observer 过滤。

**源码链：**`:47–54` 每次 publish 先 `entries.slice()`；`:69–74` route 相同也在独立 flush 后 publish；`:280–288` 挂载层比较标量/历史长度，常常将结果丢弃；`:298–299` layout/sessions 变化驱动 refresh。同一轮微任务合批已存在。

**原函数计数：**历史 H=1000，200 次不同 flush、route 不变的 refresh，仍 **200 次 slice、复制200,000个 entry 引用、200次 onState**。不是把同一同步 burst 假设成200次执行。

**可审方向：**仅让挂载内部通道使用轻量 metadata/按需 materialization，让既有 gate 不必先复制整个历史。不得缓存复用公开 mutable `entries`；`getState()` 继续防御性复制。

**门禁：**generic `onState` 回调次数本来可观察，不能直接全局去重；保留 route 读取/调度节奏、busy始末、失败恢复、过期目标跳过、forward分支截断/同长度替换、dispose。若无法保持现有内部/公共合同，则不做。

**收益边界：**减少被丢弃的 O(H) 分配和引用复制，不减少真实导航动作或 route 查找；短历史收益小，本轮没有候选产品验收。

## 4. 动画与界面哪些不动，哪些已优化

### 4.1 不以“优化”为由改变动画

不改 duration、easing、delay、相位零点、播放/取消时机、帧节奏；不减帧、节流可见动画、不移除 blur/shadow/mask、不额外暂停当前可见动画、不用虚拟化/content-visibility 替换现有 DOM 行为、不常驻增加 `will-change`。

`src/body.js` 已有 token队列复用、dirty root、paintKey/clipValue去重、mask同值写保护、queuedLength失效缓存、idle wake、144Hz相位预算；`src/client.js:1137–1204` 已用共享标题 RO、同批entry去重和隐藏暂停。`src/style.css:806–809` 的标题滚动效果及 spinner 页内零点同步不得因减监听而改变。

**可以研究的是为相同输出少做辅助工作**，E1正属此类，而不是“把动画关掉会更快”。

### 4.2 两项暂不落地的动画周边假设

- `src/client.js:1215–1219` 每 measure 都写 overflow 和两个 CSS变量。可探索按当前 DOM值跳过同值写，但保留测量读/时机；尚未计数或证明对 observer、hover/focus 动画 startTime/currentTime 完全等价。不是已确认收益项。
- `src/body.js:295–315` 字符 Range 从首 Text 节点 walker，`:637–647` 会调用；理论上可建文本前缀索引。但 textContent替换、inline变化、缩短、Markdown/container重建会使节点/偏移失效，空白fallback和实际字符Range必须完全一致。paintKey已挡同字符重测，没有生产trace前不增加此缓存，**HOLD**。

## 5. 按需加载：当前技术合同支持，但严格零变化有门槛

### 5.1 区分三层，不把已有惰性当成代码拆块

| 层次 | 含义 | 当前情况 |
|---|---|---|
| 组件按需挂载 | 关闭时不建重视图/副作用 | viewer、通知面板、摘要正文已有；不减少入口下载/解析 |
| runtime/feature按需初始化 | 开关或服务可用才建scope/订阅 | 图片/导航等组件开关已有真实装卸；不减少单bundle体积 |
| 代码按需加载 | 重代码不在入口，使用时通过异步chunk取回 | 当前插件没有；宿主公开支持，但需新构建/边界设计 |

只分多个源码文件、factory内嵌一个大函数、React条件渲染，均不等于减少已下载入口字节。延后 `apply()` 也不等于避免入口 script 解析。

### 5.2 当前宿主的公开依据

安装包：`D:/Program Files/DeepSeekHarness/resources/app.asar`，209,083,007 bytes，SHA256 `83056cd15d2bd3d42c076362dfb07d2c4b920d579f1c374680dd34bbf2a2877d`。

以下路径均为 ASAR 内 `dsh/node_modules/@deepseek-ai/dsh-client-modules/` 下的成员：

| 成员与行号 | 核实内容 |
|---|---|
| `src/client/manifest.ts:349–373` | 公开 `ClientBundleRequire.async(specifier): Promise<unknown>`；注册支持 `chunk`；factory materialization时运行一次 |
| `README.md:43,77,85` | 说明 source `import()` 编译成 `require.async("./client.<name>.js")`；块必须self-contained，不允许同步require sibling client chunk |
| `src/client/system.ts:51–64,341–380` | 合法chunk名称、revision URL、并发promise去重、factory求值/返回exports、stale generation拒绝 |
| `src/client/system.ts:472–487` | owner失效清相应chunk factories/cache并推进generation |
| `src/index.ts:1161–1211` | Host route校验chunk名/当前revision，拒绝client.node类资源，从入口真实目录的sibling路径按需readFile并缓存response |
| `src/index.ts:1267–1292` | response选择及未知资源404边界 |

**新结论：无需因“没有公开 chunk API”而 HOLD。**它确实存在于本次安装，不能从旧审计的未知推断为不支持。也不意味着所有旧宿主版本都支持；未来需声明兼容/回退策略。

**直接执行 loader 验证：**从安装ASAR提取的 `lib/client.js` 在 VM 执行真实 `ClientModuleSystem`，仅 transport为mock、无网络：

- 注册入口不求值factory；import入口不请求chunk。
- 两次并发open只1次请求/1次chunk factory；重复open复用exports。
- 返回chunk exports，**不会自动调用插件apply**（activations=0）。
- 非法 `./viewer.js` 拒绝；transport失败可重试，未污染owner importError。
- invalidate到r2后清块并使用r2 URL。

这证明loader行为，不是插件拆块成功，也不是浏览器/CSP/实际路由端到端测试。不用eval、新Function、自建script标签或私有loader旁路。

### 5.3 当前插件为何不能直接剪成块

`scripts/build.mjs:7–56` 读取并拼接同一factory（`:57–75` 校验/写出产物）；各模块直接共享 `h`、hooks、Icon、sources、runtime helpers、CSS常量等。`./image-annotations` 等 package export 有的还是独立 **Host** 入口，不是可被浏览器直接按需require的viewer chunk。

候选必须先形成显式依赖边界和self-contained exports，保持React/服务singleton不重复打包，并在真正需要时调用公开async API。不能把同一批大字符串再嵌回入口，声称完成code splitting。

### 5.4 拆哪些、留哪些

| 范围 | 可行路线与限制 | 当前判断 |
|---|---|---|
| 图片重viewer、绘制/导出计算 | 缩略图/草稿桥、批注恢复与原有轻量入口留在原scope；重视图可能独立chunk；不推迟cell缩略图授权/recall | 技术候选；首开与异步失效门禁 |
| Skills详情/重内容视图 | 注册、导航入口/控制器留eager；catalog/content原本已按active/detail请求，不假报为新增 | 技术候选；这部分JS仅约25.7KB源文件，不能高估收益 |
| 摘要重视图 | 按钮/座位/定位桥保留；只拆重内容视图需保持source、display、焦点和面板出现时机 | 技术候选；不涉及解除B projector HOLD |
| 主主题、首屏CSS、布局/locale/slots/快捷键桥 | 保持原内容、顺序、注册与首次可用时点；图片禁用时原有CSS装卸保持 | 不为追求字节而延迟 |
| 通知后台pending、更新入口 | 它们影响未开面板期间的真实状态/通知、更新指示 | 不按面板可见性暂停 |

### 5.5 首次使用与生命周期：不回避的代价

纯click-to-load存在一个不可消除的事实：本地JS未到位时，用户的第一次动作需要等待异步transport/factory。即使不画loading UI，等待、焦点、菜单关闭、动画起点、失败/重试仍可能改变。**所以不能同时无条件承诺“首次点击才加载”与“首次响应/错误行为完全不变”。**

hover/focus/idle预取可以提高命中率，但键盘直接激活、程序导航、冷启动立即点击、慢机/传输失败仍会miss；预取未完成不能视作0延迟fallback。若启动时把所有chunk预取并求值，通常只是换请求/求值方式，不再是同等意义的下载/解析节省，且可能增加请求。

未来若研究拆块，需单独设计：加载promise复用、owner/feature generation、卸载前后取消应用、ctx.effect的同步disposer保持、服务注入后才使用、停用后不晚挂slots/CSS、失败重试、HMR/revision、升级回退、资源发布清单。异步promise不能直接当同步effect disposer。

**构建特别门禁：**`README.md:85` 规定共享preset在所有输出写完后stamp入口，使chunk-only变更推进owner revision。Host在 `src/index.ts:1098–1113` 读取入口元数据形成revision；自制build也必须保证这一点，否则旧入口rev可能缓存新旧chunk。该stamp结论一部分来自正式README，**本轮未逐行检查shared preset实现**。

因此本轮结论是：**技术上能做；目前严格约束下不直接实施真正首开异步加载。优先保留/补强按需挂载和局部算法，chunk另开收益与等价研究。**

## 6. 体积和其他空间

### 6.1 当前体积是可测的，不等于已经慢

`lib/client.js`：**1,057,781 bytes**（约1.06MB，十进制），SHA256 `789f8af9e97b9e726c399fe35596d3d6df125f3a04ff348261929c44c21754fd`。

- 离线gzip 268,223 bytes，Brotli 205,744 bytes；**不是实际Content-Encoding/网络流量测量，也不授权改Host压缩配置**。
- 7个CSS字符串literal合计275,912 bytes，占入口约26.1%；内容包括主主题、body、header、导航、图片、技能、摘要。它们本轮完全不改。
- 图片两份JS源码合计161,025 bytes，摘要72,481 bytes，skills25,667 bytes。模块共享作用域，**不能把源码体积直接当成可安全拆除的入口收益**。
- brand base64 literal 8408 bytes，图标literal23152 bytes；很小，不值得为几KB引入首屏额外请求、失败路径或视觉延迟。
- mock依赖下仅执行入口factory（不apply）：只创建2个snapshot store；不能因bundle里有很多函数就说它们全部在后台运行。

5个全新Node进程中 `vm.Script` 冷编译该文件，记录median约11.54ms、p95/max约11.84ms，排除文件读取；这仅是该机器Node probe，不是浏览器启动、完整解析执行或用户等待。早期同进程重复compile命中V8缓存，已明确排除，不用后几次接近零的值推导冷成本。

### 6.2 JS构建压缩值得先评估，不是直接改CSS

当前build主要全文拼接，没有minify阶段。可审单独的JS minification/source map路线，**不变CSS解码后字节、选择器/顺序、keyframes及style插入位置**，也不使用激进property mangling/不安全pure假设。不把删除注释/格式化视作已经证明的用户收益。

需要安装/版本/构建依赖另行授权；本机项目未安装terser/esbuild等，本轮不安装、不做产品产物。需覆盖函数/类名依赖、跨模块全局、source map、签名/源码提取测试、运行时和错误堆栈。保守压缩更接近无交互变化的体积路线，但仍需设计和完整验收。

### 6.3 同session多处状态订阅共享：低优先级HOLD

`src/client.js:1590–1593,2079–2085,2321–2338`：每个row occurrence各自派生同一status源。合成500个ID×3处显示、200次发布，产生1500个上游listener、300,000次get/select；卸载后listener为0。可研究插件内按source+sessionId retain/release的共享source，但未实现生命周期。

默认最近20条、项目分批及重复率会限制实际R；最多减少 occurrence/unique-ID 的重复倍数，仍需每次publication检查每个唯一ID。必须先验证真实重复率/成本，再处理StrictMode/并发render、source替换、active混用、旧cleanup、最后listener释放。**不改Host、不把它和通用memo混为一谈。**

### 6.4 明确排除的“优化”

- **通用derived按引用缓存：HOLD。**`src/client.js:99–120` 的200次getSnapshot确实执行200次select，但同引用Map静默set后现实现立即可见。只按引用/发布缓存会返回旧值；行selector本来O(1)。不重演B的兼容风险。
- **通知pending关面板就暂停：不做。**`src/notifications.js:318–347` 全Map扫描真实：1000session初始/一次发布各1000次读取；它记录后台待处理并在reset重投。关面板暂停会改变功能；OS toast开关不等于禁用持久收件箱。
- **图片随卸载LRU：不做。**可能丢本地编辑/恢复状态/原字节；引用增长不是未经验证的生产泄漏结论。
- **Skills inactive扫描：仅条件观察。**直接调用 `SkillsPage(active=false)` 时仍3个source、100skills分组，但0 catalog RPC；未证明宿主实际保留inactive main页挂载，不能报告为常驻热点。
- **延后图片缩略图加载：不做。**历史cell原有loadImage用于显示缩略图，不是只有viewer打开才可见；延后会改变加载/错误/显示时序。
- **CSSOM全局改写、选择器重排、样式purge、Host全局scheduler/补丁：不做。**无法按本轮证据保证其他插件/宿主布局、动画与级联不变。
- **泛化小循环优化：无证据不做。**面板find/includes、todo/composer的小列表没有规模/频率依据；queue memo和注册微任务合批已有。

## 7. 已有按需机制，不重复计算收益

| 机制 | 依据 | 保留理由 |
|---|---|---|
| viewer未开不挂完整编辑器 | `image-annotations-integration.js:1628–1642` | 关闭时无viewer对应resize/wheel/焦点副作用 |
| 图片feature禁用真dispose | `body.js:1741–1752`；图片CSS `image-annotations-integration.js:1796` | 禁用不等于代码字节不下载，但运行资源已释放 |
| 通知完整面板仅inboxOpen | `chrome.js:754,960–965`；`notifications.js:480–534,567–572` | IO、预览、abort随面板生命周期 |
| derived最后listener脱订 | `client.js:122–135` | 无需为已有释放机制新建全局缓存 |
| 摘要正文仅打开/有display | `session-summary.js:1460–1535` | 不把宿主target projection误作摘要常驻 |
| Skills catalog/detail/Markdown按需 | `skills.js:229–249,266–272,364–365` | 目录不读全部Markdown正文 |
| 原图bytes/canvas导出按action | `image-annotations-integration.js:885–974,1104–1119` | 不是关闭viewer后仍在逐帧导出 |
| update单次carrier/status，无轮询 | `client.js:2966–2970`、`update.js:18–26` | 不能把移除状态订阅当无损优化 |

## 8. 验证、复跑与交付

### 8.1 本轮已运行，不冒充候选产品验收

- 原版导航/技能/侧栏focused tests合计 **94 pass / 0 fail / 0 skip**。
- 共享标题bus/旧cleanup及derived focused tests **3 pass / 0 fail / 0 skip**。
- 原函数动画清理计数和内存候选事件序列对照；原函数算法/recall计数；真实安装loader+mock transport对照均成功复跑。
- 未跑build、全量npm test、浏览器视觉/动画对照、真实路由网络、生产trace或heap。历史698/698仅历史，不是本轮结果。
- 审计开始保存 `src/assets/scripts/lib/locale` 及manifest等 **105个文件**、此前 **8份审计/计划文档**的SHA256；最终逐个哈希与产品文件清单复核均未变，tracked/staged diff为空。新文档与scratch不代表产品实施。
- 独立只读复核结论：**无可操作事实问题**。已核对四项源码/计数、公开chunk合同、资源数字、97项测试日志、相对链接和复跑路径；复核者未重跑测试，也未将合成计数当成生产性能或浏览器等价证明。

诊断中的首次算法scratch少提取 `sameNavigationRoute` 报ReferenceError，已修夹具成功复跑，失败日志保留；动画controls曾缺fake label方法，修夹具后通过。不将夹具错误说成产品缺陷。

### 8.2 可复跑命令（仓库根目录、只写scratch结果）

```bash
set -euo pipefail
node .investigation/extended-check-common/resource-audit.mjs
node .investigation/extended-check-animation/count-workload.mjs
node .investigation/extended-check-animation/compare-controls.mjs
node .investigation/extended-check-algorithms/probe.mjs
node .investigation/extended-check-inactive/count.mjs
node .investigation/extended-check-lazy-host/inspect.mjs
node .investigation/extended-check-lazy-host/more.mjs
node .investigation/extended-check-lazy-host/mock-loader.mjs
node --test scripts/test-navigation.mjs scripts/test-skills.mjs scripts/test-sidebar-recents.mjs
node --test --test-name-pattern='^runtime derived source|^title measurement (bus|stale)' scripts/test-client.mjs
```

loader提取脚本依赖本文指定安装ASAR和仓库已有提取helper，未来安装改变后须重新核实；离线证据包不含宿主副本。上面VM检查无需Playwright，不会连接真实会话。资源审计可复跑但compile样本会抖动，以新结果为准，不据毫秒噪声设产品门槛。

### 8.3 后续建议（仅讨论，不执行）

1. E1/E2先做小范围等价设计，随后才考虑正式TDD/实施授权；不是现在开始改代码。
2. E3补token状态转移/多目标模型，E4补内部与公开callback/数组合同，再决定是否值得维护索引/接口。
3. 如果仍坚持首用与错误行为完全零变化，保留已有按需挂载；若未来研究chunk，把冷启动/首用/失败/升级的可接受边界单独确认，不能默认放宽约束。
4. 最后才考虑共享订阅或更复杂缓存。取得明确生产采样授权后，以无内容、低扰动trace确认实际占比；本轮不自动采集。

**本轮结论不是“全部都能无损提速”，而是“有四项可核查的新增局部空间；按需加载有公开能力，但零首用变化仍需门禁；其余项要按收益和等价证据筛选”。**
