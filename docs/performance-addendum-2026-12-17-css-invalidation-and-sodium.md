# DSH Codex Style 性能根因补充与「自钠 + 宿主钠」解决方案

- **日期：** 2026-12-17（Asia/Singapore）
- **状态：** 调研与方案完成，未修改产品源码、构建产物、CSS、测试或 DSH profile。
- **目标插件：** `@anthony/dsh-codex-style` `0.6.0`（当前 `main` 构建产物）。
- **实机宿主：** 本机安装版 DSH Desktop `0.3.0-rc.3`（`D:/Program Files/DeepSeekHarness/resources/app.asar`）；仓库既有正式门禁固定在 `0.3.0-rc.2`。本文把两者严格区分，不把 rc.2 的结论外推到 rc.3，也不把 rc.3 的临时诊断数字当作上线承诺。
- **硬约束：** 不改变现有动画、逻辑、功能、界面、样式、文案、焦点顺序、滚动、快捷键、ARIA 与宿主调用语义；不新增可见设置项或 loading 状态；不以删动画、降帧、节流语义事件、虚拟化宿主聊天行、全局 monkey patch 换取数字。
- **定位：** 本文是面向上述硬约束的独立性能补充方案，重点覆盖此前审计尚未闭环的 **CSS 失效图、portal 所有权、读写相位** 三类根因。它不替代既有性能治理与本地渲染设计文档；如果另有工作集治理或揭示模式方案并行推进，本文的 P0～P3 可作为其前置或并行工作，不需要改接口，也不与其冲突。

---

## 0. 结论速览

1. **当前最大的可消除成本，不是 JS 算法，也不是 bundle 解析，而是插件自己注入的 CSS `:has()` 造成的样式失效放大；其中 4 条以 `body` 为主语的规则贡献最大。**
   - 插件注入的 CSS 中共有 **96 条含 `:has()` 的规则**：`style.css` 46 条、`body.css` 15 条、`header.css` 3 条、`host-windows.css` 32 条（另有若干规则含多条选择器，原始 `:has(` 出现 151 次）。
   - 在 rc.3 实机 ASAR 夹具的 180 次流式文本更新（3,600 字符）中，诊断性消除全部插件 `:has()` 后：
     - `RecalcStyleDuration` 中位数：**3,649.9 ms → 245.8 ms（−93.3%）**
     - 主线程 `TaskDuration`：**4,221.1 ms → 722.6 ms（−82.9%）**
     - 帧间隔 P95：**45 ms → 20 ms**；>25 ms 慢帧：**56.5 → 0**
   - 仅消除 4 条 `body:has()` 规则，上述样式时间即降到 **1,330.2 ms（−63.6%）**，P95 降到 **23 ms**，>25 ms 慢帧 **56.5 → 4.5**；继续消除 `body.css` 的 15 条规则后降到 **454.9 ms / P95 19.5 ms**。
   - 这是**归因上限**：诊断用 `:not(*)` 中和了规则，会破坏原样式匹配；真正方案必须用等价状态标记或按需规则挂载，逐条证明匹配集合、特异性、级联顺序、更新时点完全一致，绝不直接删规则。
2. **第二个确定性根因是 DOM/portal 所有权错位。** 每个会话行操作都常驻一个 `RowTooltip` portal 到 `document.body`；夹具中 25 行产生 50 个隐藏 tooltip 直接挂在 body 下。24 次会话换序时观测到 **48 次 tooltip 移除 + 48 次插入、96 条 body 直接子节点变更**。在已消除插件 `:has()` 的条件下，仅把关闭态 tooltip 不挂载这一诊断改动，就使换序样式时间从 **360.8 ms 降到 84.8 ms**、Task 从 **514.4 ms 降到 216.0 ms**。生产方案必须保留原 transition 节点生命周期，改为集中、稳定 key 排序的 tooltip 层，而不是关闭动画或每次 hover 重建节点。
3. **第三个根因是读写交错造成的强制同步布局。**
   - 用户消息折叠在 `scanAll()` / `ResizeObserver` 回调中按行执行 `getComputedStyle` + `scrollHeight` 读，再 `apply()` 写属性/插按钮，下一行立刻再读。诊断性关闭该模块后，侧栏开合场景 P95 从 **31 ms 降到 25 ms**，>25 ms 慢帧从 **16 降到 4.5**，Task 从 **659.6 ms 降到 591.6 ms**。
   - 标题测量在挂载、恢复和 ResizeObserver 批次中逐条「读宽度 → 写 dataset/CSS 变量 → 下一条再读」，且不判断同值。诊断性跳过初始/恢复测量可再省约 40 ms Task、14 ms 样式时间。
4. **宿主 CSS 也有大量 `:has()`，但它应在「自钠」之后处理，且不应做一个全量重写器。**
   - 夹具中宿主样式表共有 **108 条含 `:has()` 的规则**：`MarkdownText` 40、`JsonTree` 18、`ChatView` 14、`SidebarRoot` 12、`Menu` 8、`WorkspaceBrowser` 6、`MessageIconActions` 4、`Tooltip` 2、`Checkbox` 2、`Rows` 2。
   - 在插件 `:has()` 未解决时，只关闭宿主 ChatView 间距规则收益很小（样式时间约 −12～45 ms，而插件自身 `body:has()` 可造成 2,000 ms 以上样式时间）；先做宿主改写是典型的 Amdahl 次序错误。
   - 宿主层若要做，应采用「钠 / Sodium」式方法：只对经过 profile 选出的少量昂贵规则做**精确模式匹配、原位 CSSOM 改写、特异性保持、缺席休眠、可回滚**；匹配不到就保留宿主原规则。**不要照抄 `dsh-claude-style` 的 Sodium 代码：该部分为 PolyForm Shield 1.0.0，不是 MIT**；需要 clean-room 实现、依赖它或推动宿主上游修正。
5. **建议实施顺序（零可见变化前提）：**
   - **P0：** 4 条 `body:has()` 规则改为插件自有状态标记/按需规则，保持选择器位置与特异性。
   - **P1：** 消除 `body.css`、`style.css`、`header.css` 中热路径 `:has()`；建立构建期/测试期 CSS 守卫；`host-windows.css` 只在宿主版本标记匹配时加载。
   - **P2：** tooltip portal 集中化与稳定排序，消除 body 子节点抖动；保留常驻节点和原过渡。
   - **P3：** 消息折叠、标题测量的只读批处理与同值写保护，风险批次回退原逐行路径。
   - **P4：** 长会话结构性治理（每轮 `<style>` 注入改单条标记规则、摘要能力扫描缓存、排序时间戳单次转换、图片 recall 索引、完成跟踪器增量、共享时钟按需）。
   - **P5（条件）：** 经 profile 证明宿主样式仍占主导后，再实现 clean-room 宿主 Sodium 桥接层；能推动 DSH 上游把 `:has()` 改成显式状态属性时优先上游修复。
6. **本方案不采用：** 全局 React/rAF/MutationObserver 补丁、虚拟化或 `content-visibility` 宿主聊天行、削弱/删除动画、全站 CSS 暴力覆盖、全局节流首帧、把宿主 CSS 全部重写、新增设置开关。这些要么改变可见语义/所有权，要么把局部收益变成跨模块维护债。

---

## 1. 约束、环境与证据等级

### 1.1 硬约束

- 不修改任何 CSS 声明值、关键帧、transition 时长/缓动/延迟、`prefers-reduced-motion`、主题色、尺寸和布局外观。
- 不修改可见 DOM 顺序、类名、文案、ARIA、焦点顺序、滚动锚点、输入法、点击命中、拖放目标、快捷键或宿主调用次数/参数/顺序。
- 不新增界面、设置项、loading、骨架屏、错误提示或可见状态；不为优化改变功能默认值。
- 更新时点保持用户可感知等价：必须在本帧绘制前生效的状态，不得推迟到下一帧；可见动画在相同时间戳下必须产生相同几何与 opacity/transform。
- 所有优化必须独立可验收、可回退；未知宿主结构时 fail-closed，保留原路径。

### 1.2 环境与测量口径

| 项目 | 值 |
|---|---|
| 本机安装宿主 | DSH Desktop `0.3.0-rc.3`（ASAR 内 `dsh-client-modules` 等均为 `0.3.0-rc.3`） |
| 仓库既有门禁目标 | DSH `0.3.0-rc.2`（`src/host-windows.css`、`HOST_WINDOWS_RELEASE` 与旧夹具仍以 rc.2 为标记） |
| 插件构建 | `lib/client.js` 1,188,699 bytes；主 CSS 字符串 180,519 bytes，`body.css` 29,854 bytes，`header.css` 12,710 bytes |
| 浏览器 | Chrome 158（Playwright，真实安装 ASAR 提取的 DSH 客户端包，隔离夹具） |
| 夹具规模 | 180 sessions、12 projects、40 轮历史对话；含长/短消息、侧栏树、真实 host React/Markdown/CSS |
| 流式压力场景 | 180 次文本更新，每次 +20 字符，约 16 ms 间隔，共 3,600 字符；记录更新期指标与排空尾段 |
| 交互场景 | `panel`（8 次面板切换）、`menu`（24 次 body 级菜单节点增删）、`sidebar`（4 次侧栏开合）、`reorder`（24 次会话换序）、`inbox`（6 次通知面板开合），均每次新开页面 |
| 样本量 | 诊断阶段每项 2～3 次中位数；仅用于归因排序，不能替代 ≥20 对随机化/A-A 的正式门槛 |

**关键口径说明：**

1. 本文的消融实验是**因果归因**，不是可上线补丁。例如 `no-has` 把 `:has(...)` 替换为 `:not(*)`，会让相关规则不再匹配，从而破坏视觉/布局。它回答的是「这块机制最多贡献多少成本」，真实实现必须恢复相同匹配结果。
2. CDP `TaskDuration`、`RecalcStyleDuration` 是场景累计值，只用于归因；最终 GO 必须使用单次动作「click → 首帧可见 → 动画稳定」、帧间隔分布、长任务和内存/资源计数。
3. 本地夹具的原生对照组没有插件自绘的完整侧栏树，因此「原生 vs 插件总耗时」只能说明量级，不能直接换算线上 FPS；**插件自身各消融组之间的同环境对比**才是主要证据。
4. 本机 profile 中同时存在其他主题/优化插件（包括启用 Sodium 的 `dsh-claude-style-lite` 配置项）。这既说明宿主样式可能已被第三方部分改写，也说明任何第二个宿主 CSS 改写器都必须处理所有权冲突。

### 1.3 证据等级

| 等级 | 含义 | 本文示例 |
|---|---|---|
| **S** | 源码/构建产物直接确认的机制 | 96 条插件 `:has()` 规则；4 条 `body:has()`；`RowTooltip` 无条件 portal；`decide()` 读写交错 |
| **V** | 隔离夹具中重复得到的确定性计数/耗时方向 | 180 次流式更新消融；24 次换序 tooltip 48 次增删；消息折叠消融 |
| **C** | 有限样本或特定场景下的相关性 | 宿主 CSS 全量中和的上限收益；单次性能数字的绝对值 |
| **H** | 尚需真实动作级证据的设计假设 | 宿主 Sodium 特定适配器在 rc.3 的净收益；共享时钟对真实空闲 CPU 的收益 |

---

## 2. 第一性原理：真正的成本在哪里

### 2.1 成本模型

```text
一次用户可见更新的主线程成本
≈ Σ (被触达节点数 × 每条规则/订阅的判定成本 × 更新频率)
  + 强制样式/布局刷新次数 × 每次刷新覆盖的节点数
  + React 协调与 DOM 写入
  + GC / 资源保留 / 后台定时器

用户感知
≈ 输入到首个可见反馈的延迟
  + 流式期间帧间隔尾部（p95/p99、>25ms、>50ms）
  + 滚动跟随/动画稳定性
  + 长会话内存与切换响应
```

这里有两个与直觉不同的结论：

- **局部写入不一定只有局部成本。** 向 `body` 插入一个节点、改一个 inline style，或在聊天子树里增加一个文本节点，如果样式表中存在祖先/兄弟 `:has()`，浏览器的「失效图」会沿反向依赖边把大量祖先和兄弟拉入重算。成本由**失效域**而不是「你改了几个节点」决定。
- **React 没重渲染，不代表浏览器没成本；JS 时间短，不代表帧不会掉。** 本次流式消融中，消除 `:has()` 前脚本时间只有约 58 ms，但样式重算累计 3,650 ms，帧 P95 45 ms、57 帧超过 25 ms。只盯着 JS 算法会找错主要矛盾。

### 2.2 根因一：祖先/根级 `:has()` 把局部更新放大为全页/大子树重算

浏览器为选择器维护反向失效关系。`A:has(B)` 意味着 **B 的子树变化可能改变 A 是否匹配**，因此 A 的所有祖先/相关兄弟都可能需要重新判定；当 A 是 `body` 时，任何后代 DOM 变化都可能把 `body` 标脏，继而重算整棵文档的样式。`body` 下有两千多个元素、五千多条 CSS 规则时，每次 token/DOM 批处理都要为这几条「只与 tooltip/提示条有关」的规则支付整页代价。

插件当前注入的 `:has()` 分布（按规则数）：

| 文件/来源 | 含 `:has()` 的规则数 | 典型主语/用途 | hot 判断 |
|---|---:|---|---|
| `src/style.css` | 46 | `body:has(...)` 4 条；composer/hero/dock 状态；侧栏/通知/menu 焦点与动作；frame/centerCol 相位；scroll-to-bottom | **高**：body 级 + 常驻聊天/侧栏子树 |
| `src/body.css` | 15 | thinking/tool/运行态 `:has([data-shimmer])`；运行 turn 隐藏 `[data-chat-running]`；代码块 banner/content；disclosure 焦点 | **最高**：流式 token 直接改聊天子树 |
| `src/header.css` | 3 | header leading / conversation content 内的 chat flow | 中低（标题/布局变化时） |
| `src/host-windows.css` | 32 | rc.2 模态/设置/向导等窗口表面 | 当前 rc.3 上因版本标记不匹配**全部不生效**，但规则仍被注入 |
| 合计 | **96** | `:has(` 原始出现 151 次 | — |

#### 4 条 `body:has()` 规则（P0）

1. `src/style.css:355`（默认/深色规则）与 `src/style.css:1878`（浅色覆盖规则）：
   `body[data-dsh-codex-style][...]:has([data-slot="conversation.composer.bar"] [data-composer-card] button[aria-haspopup="listbox"]:is(:hover,:focus-visible):not(:disabled)) [role="tooltip"]:not(:where(.dsc-composer-context-preview))`
   目的只是：当输入区模型选择按钮被 hover/键盘聚焦时，把 body portal 中的 tooltip 配色改成深/浅高对比。
2. `src/style.css:571–572`：
   `body[data-dsh-codex-style]:has(.dsc-archive-notice) [role="alert"]:has([data-dsc-archive-confirm-failure])`
   目的只是：归档撤销提示出现且确认失败 Toast 同时存在时，把失败 Toast 移到底部避免遮挡。
3. `src/style.css:738`：
   `body[data-dsh-codex-chrome]:has(.dsc-desktop-update) .dsc-independent-rail`
   目的只是：桌面更新入口存在时给左侧导航栏增加底部留白。

这 4 条规则的业务条件都很窄，却都让 `body` 成为全文档 DOM 变化的依赖者。只要它们留在主样式表中，用户正常流式输出时，每个 token 批次都可能触发整页样式重算。

#### 流式实测（当前构建，rc.3 夹具，180 次更新，2 次中位数）

| 变体（均为诊断消融） | Task (ms) | Script (ms) | Style (ms) | Layout (ms) | 帧 P95 (ms) | >25ms 帧 | 排空 Task (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| 插件原样 | 4,221.1 | 57.9 | 3,649.9 | 116.7 | 45 | 56.5 | 438.8 |
| 只中和 4 条 `body:has` | 1,809.0 | 63.4 | 1,330.2 | 119.2 | 23 | 4.5 | 318.6 |
| 再中和 `body.css` 15 条 `:has` | 922.0 | 65.7 | 454.9 | 117.2 | 19.5 | 0.5 | 163.9 |
| 中和全部插件 `:has` | 722.6 | 65.3 | 245.8 | 120.1 | 20 | 0 | 71.2 |

> 结论：4 条 `body:has` 约占流式样式放大成本的 64%，`body.css` 再占约 24%，`style.css` 其余非 body 规则与 `header.css` 合计约 5%，当前 rc.3 上已失效的 `host-windows` 规则约 0.3%。优先级非常清晰。
> 注意：脚本时间反而略有上升（57.9 → 65.3 ms），因为样式引擎不再长时间阻塞渲染调度、JS 回调次数更稳定；不能因为 JS 数字变大就误判回归。最终仍以动作首帧/p95/长任务综合判定。

#### 非流式交互实测（最终同轮消融，2 次中位数）

| 场景 | 指标 | 原样 | 只去 4 条 `body:has` | 全部插件 `:has` 中和 | 再去 tooltip | 再去消息折叠 |
|---|---|---:|---:|---:|---:|---:|
| panel（8 次切换） | Task / Style / P95 | 732.9 / 545.8 / 99 | 416.8 / 244.7 / 48 | 341.2 / 173.9 / 37 | 335.5 / 171.0 / 37 | 307.1 / 156.3 / 40 |
| menu（24 次 body 节点增删） | Task / Style / P95 | 507.7 / 395.4 / 40 | 116.6 / 20.8 / 25 | 102.7 / 18.8 / 26 | 87.1 / 17.5 / 29 | 89.6 / 17.4 / 25 |
| reorder（24 次换序） | Task / Style / P95 | 1,018.5 / 834.7 / 52 | 570.6 / 408.9 / 29 | 514.4 / 360.8 / 25 | **216.0 / 84.8 / 18** | 224.0 / 86.9 / 19 |
| sidebar（4 次开合） | Task / Style / P95 / >25ms | 793.7 / 238.9 / 38 / 15 | 654.9 / 149.9 / 30 / 13.5 | 615.4 / 100.6 / 31 / 14.5 | 659.6 / 108.1 / 31 / 16 | **591.6 / 108.8 / 25 / 4.5** |
| inbox（6 次开合） | Task / Style / P95 / 首可见 | 413.0 / 278.0 / 48 / 79.1 ms | 227.7 / 111.1 / 28 / 43.3 ms | 224.0 / 106.9 / 29 / 41.9 ms | 228.6 / 110.1 / 30 / 42.1 ms | 222.9 / 108.1 / 29 / 41.8 ms |

> 表中各列不是同一轮独立实验的总和，不能相加；每列的「原样 → 变体」是同轮对照。`再去 tooltip` 与 `再去消息折叠` 都是诊断性关闭，不是生产修复。inbox 的 `首可见` 是夹具中的 click→可见反馈毫秒中位数（样本小），只说明方向。

#### 为什么不能只靠现有 Sodium / 只改宿主规则

- 如果另一个插件（例如 Sodium 开启的 `dsh-claude-style`）已经改写了部分宿主规则，它只能减少宿主 CSS 的份额；本插件自己的 4 条 `body:has` 和 15 条 `body.css :has` 仍会随每次 token 触发整页/聊天子树重算。
- 本次同轮实验：在插件 `:has()` 仍在时，单独关闭宿主 ChatView 间距规则只减少约 12～45 ms 样式时间；而消除插件 `body:has` 能减少 2,000 ms 以上。先做宿主 Sodium 会付出复杂度却拿不到主要收益。
- 反过来，等插件自身 `:has()` 清零后，宿主 108 条 `:has()` 的剩余成本才开始显现（见 §5.6 的条件实验）。因此正确顺序是 **Self-Sodium（P0/P1）→ DOM/读写治理（P2/P3）→ 再评估 Host Sodium（P5）**。

### 2.3 根因二：portal 所有权错位导致换序时 body 级 DOM 抖动

`src/client.js:1233` 的 `RowTooltip` 无论 `open` 与否都 `createPortal(..., document.body)`；`ThreadAction`（`src/client.js:1249–1260`）每个行操作都包一层，`renderRow` 每行渲染两个动作（置顶、归档，`src/client.js:2118–2119`）。

后果：

- 25 个可见会话行 → 50 个常驻隐藏 tooltip 节点直接挂在 `body` 下，`document.body.children` 从 8 增至 58。
- React 行 key 变化/跨分组重挂时，行内的 portal 也会被销毁重建。24 次会话换序（`reorder` 场景）观测到：`bodyChildList` 记录 **96**、tooltip 移除 **48**、插入 **48**；24 次更新后当前仍有 50 个 tooltip。
- 每次 body 直接子节点增删都会重新进入样式失效流程；即使插件 `:has()` 已中和，换序 Task 仍为 514.4 ms / Style 360.8 ms。诊断性让关闭态不挂 tooltip 后降为 **216.0 ms / 84.8 ms**，P95 从 25 降到 18 ms，>25 ms 帧清零。
- 该成本还会出现在：会话置顶/归档、最近列表与项目列表之间移动、面板切换导致 `WorkspaceTree` 卸载重挂、搜索结果刷新等真实用户路径中。它不改变逻辑也能被放大成可见卡顿。

### 2.4 根因三：读写交错（强制同步布局）

#### 消息折叠（`src/body.js:1439–1706`）

- `scanAll()` 对 `document.querySelectorAll('[data-chat-flow-kind="user"], [data-submission-echo]')` 的每一行调用 `settleRow → bubbleOf → decide → apply`。
- `decide()` 调 `getComputedStyle(bubble)` 读 CSS 变量并读 `bubble.scrollHeight`；`apply()` 随即可能写 `data-dsc-body-message-fold`、插入/更新按钮；下一行 `decide()` 再读，迫使浏览器在每行之间完成一次样式/布局刷新。
- ResizeObserver 同时观察每个用户行与每个气泡；侧栏宽度变化时，每一帧都可能清理 `decided` 并重新测量全部气泡。
- 更细的问题：`bubbleOf()` 在发现旧气泡失效时会 `release()`（删除属性/按钮、取消观察），这是**写操作**，却被夹在下一行的读取之前；直接批处理必须先把所有权清理与测量分开，否则会把写-读冲突原样保留。
- 消融结果（见上表 sidebar）：关闭该模块后 P95 31→25 ms、>25 ms 帧 16→4.5、Task −68 ms、Layout −5.6 ms；`panel` 场景 Task −28 ms、Layout 18→13 ms。

#### 标题测量（`src/client.js:1139–1227`）

- `createTitleMeasurementBus.add()` 在挂载时立即 `measure()`；`setActive(true)` 在侧栏恢复时对每个已登记标题依次 `observe → entry.measure()`。
- `measure()` 每次都读取 `label.scrollWidth` 与 `view.clientWidth`，再无条件写 `dataset.overflow`、`--dsc-title-shift`、`--dsc-title-duration`。因此 N 个标题恢复时会形成 N 次「读布局 → 写样式 → 下一次读强制刷新」。
- 诊断性跳过初始/恢复测量，在 sidebar 场景省约 40 ms Task、14 ms Style、7 ms Layout；单看总数不大，但它发生在打开侧栏/切会话这一输入到首帧路径上，且外推到更长列表会线性增长。

### 2.5 根因四：长会话结构性增长与剩余热点

这些问题在 40 轮小夹具里不一定主导，但会随真实使用时长/会话数增长：

1. **每折叠一轮注入一个 `<style>`。** `src/body.js:5–9,52` 的 `CodexTurnProcess` 在 `canCollapse && !open` 时渲染 `<style>{bodyCollapsedReplyCss(turn,...)}</style>`。每个 `<style>` 含一条带 `:has()` 的动态规则，且按轮次编号生成；100 个折叠轮次就是 100 个样式节点 + 100 条规则，永久参与样式表管理。即使简单独立探针没有测出明显耗时，这也是明确的 O(turns) 结构债，且会在长会话/切会话时放大样式失效与解析成本。
2. **`host-windows.css` 无条件占位。** 当前安装宿主是 rc.3，`body` 上没有 `data-dsc-host-windows`，因此 32 条 `:has()` 模态规则全部不匹配，却仍被拼进主 CSS 并在每次样式计算时被加载。修复方式不是贸然把版本号改成 rc.3（那会改变当前界面表现），而是仅在宿主标记等于已支持版本时才挂载对应样式表。
3. **摘要事实投影器的 O(N+T) 能力扫描。** 既有审计在 5,000 Node / 300 Turn / 200 次纯 token 根发布上记录 1,000,000 次 `nodes.get`、666,600 次 `nodes.source`、60,000 次 Turn source 读取（VM 总计约 43 ms）。此前因缺少公开 provider provenance 合同保持 HOLD；若已具备可信门禁，应在 binding/order/turnOrder 结构变化时才校验能力，token-only 根发布保持 O(1)，否则保留旧宿主 fallback。
4. **排序/派生/召回等重复扫描。** `sortProjectMembers()` 在比较器中反复调用 `sessionUpdatedAt()`（5,000 条乱序记录 107,902 次时间转换）；图片批注 `hydrateRecall` 每次遍历全部 `runtime.targets`（N 个目标时 N 次 hydrate 为 O(N²)）；完成跟踪器 `reconcile()` 每次对全部 session 做 `new Set([...catalog.ids, ...status.keys()])` 与 `find`；导航历史在去重门之前先 `entries.slice()`。这些不是当前卡顿首要来源，但属于「长会话/多图/大目录」的确定性增量空间。
5. **空闲 CPU 在本次夹具中不是主要问题。** 空闲 1.5 s 对照：原生 Task≈19.4 ms、插件≈20.1 ms，样式/布局均为 0。因此不要先做全局定时器/动画降级；只有在真实长会话多运行会话/摘要面板计时器并存时，测得明确空闲成本后再合并 1 s 时钟。

### 2.6 已排除或降级的假设

| 假设 | 本轮证据/判断 |
|---|---|
| 「主要是 bundle 太大、解析太慢」 | 主包约 1.19 MB，历史实测冷编译约 10–12 ms；与单次流式场景 3.6 s 样式成本差两个数量级。最后再做保守压缩，不做首触懒加载。 |
| 「主要是动画/平滑本身太贵」 | 在 `:has()` 清除后，裁剪平滑只比关闭平滑多约 84 ms Task/180 次更新，P95 19.5 vs 19 ms；主要成本是动画写入触发全局样式失效。严格约束下不应先改揭示语义或删动画。 |
| 「HTML/JS 主线程以外的问题（GPU/其他插件）」 | 本机 profile 确有可能叠加其他插件，但插件自身 CSS 的失效域问题已足以单独制造 45 ms P95、56 个慢帧；先消除它再评估残余。 |
| 「只要加一个全局 rAF 调度器/React.memo 就好」 | 调度器不减少浏览器因 `:has()` 产生的样式失效；不完整依赖的 memo 还可能吞掉必要更新。先改失效图与 DOM 所有权，再考虑局部帧相位。 |
| 「宿主已有虚拟化/合批，插件无需管」 | 宿主确实对流式发布做三次 rAF 合批，Markdown/高亮有增量实现；但插件自身的 `:has()`、portal 与同步布局仍会在宿主每次 flush 后放大成本。 |

---

## 3. 跨领域对照：最优解为什么是「缩小失效域 + 所有权归位」

| 领域 | 类似问题 | 可迁移原则 | 落到本插件 |
|---|---|---|---|
| **Minecraft Sodium / 游戏渲染优化** | 不是逐条 draw call 微调，而是重构渲染路径：剔除、批处理、避免重复状态切换与全场景扫描 | 先改变数据流和渲染阶段，再做局部微优化；移除虚假的全局依赖 | `:has()` 失效图就是 DOM 的「渲染依赖图」；`body:has` 相当于每帧强制全场景同步；先拆掉全局反向依赖，再谈算法微调 |
| **响应式依赖图 / 增量计算（Adapton、Salsa、构建系统）** | 一个输入变化牵连无关节点重算 | 只保留真实依赖边；派生节点缓存，输出不变不传播 | `body:has` 给全文档每条 DOM 变化加了一条到 body 的反向边；改为由真正知道状态的 owner 写入标记，依赖边收缩到单个元素 |
| **数据库物化视图 / 增量视图维护** | 每次根更新重扫全部表 | 按主键增量维护；输入未变保持快照身份 | 侧栏/摘要能力/图片 recall 只按变化 key 更新；结构未变时 O(1) 返回 |
| **GPU 命令缓冲与同步屏障** | 写入后立即读取迫使管线 flush | 统一读阶段、统一写阶段，减少隐式同步 | 消息折叠/标题测量/平滑：先收集全部读取，再统一写入；不要每行读-写-读 |
| **CPU 缓存一致性与伪共享** | 多个核心写同一缓存行导致一致性风暴 | 划分数据所有权与失效域，避免共享热点 | 每行 tooltip 挂到全局 body 并在行重排时抖动，类似伪共享；收拢到稳定层，按稳定 key 排序 |
| **操作系统中断合并 / 流量整形** | 高频事件逐条处理、无界队列导致延迟累积 | 合并同类工作、限定每帧预算、丢弃/延后非关键装饰 | 保留宿主已有三 rAF 合批，不为非关键装饰增加固定延迟；只在插件自有派生/测量上做增量与按需 |
| **编译器优化 passes** | 冗余判定、重复求值、死代码 | 代数化简（子组合子已蕴含的条件）、强度削减（全局匹配 → O(1) 标记）、部分求值（在 React owner 处预计算）、死代码消除（失效规则不挂载） | 删除「子元素已保证」的冗余 `:has(> child)`；把 `:has` 判定前移到 owner；条件样式按存在性挂载 |
| **资源治理 / RAII / 租约** | 资源生命周期长于使用期、无界缓存 | 最窄所有者、确定性释放、上界、代次校验 | `host-windows` 样式只在版本匹配时挂载；tooltip/观察器/样式随对应 owner 释放；图片缓存有界 |
| **控制论 / 背压** | 输入速率超过处理能力时队列无界增长 | 有界队列、可预测降级、滞回，不能把语义事件放入可丢弃队列 | 严格约束下只对装饰性工作做预算；点击/错误/审批/完成/输入永不延迟或丢帧 |

**最优解定义：** 在不改变任何可见行为的前提下，把插件从「在全局 DOM 上持续试探的样式叠加层」改造成「只在真实状态变化时写最窄标记、只在稳定所有权节点渲染、按帧分离读写」的系统。宿主 CSS 的 Sodium 改写是第二层性能桥接，不是第一层；任何通用调度器/虚拟化在硬约束下都不是优先项。

---

## 4. 目标架构

```mermaid
flowchart TB
  Host[宿主 React / 流式 token / DOM] --> Bus[插件观察总线<br/>按真实目标裁剪]
  Host --> Projectors[宿主 DOM 状态投影器<br/>仅在输入变化时运行]
  PluginState[插件自有 React 状态<br/>hover/focus/notice/update/折叠] --> Markers[最窄状态标记<br/>data-dsc-*]
  Projectors --> Markers
  Markers --> CSS[插件 CSS<br/>无 body/根级 :has<br/>无热路径 :has]
  Bus --> Frame[局部读→写阶段<br/>消息折叠 / 标题测量 / 平滑]
  PluginState --> Portal[稳定 Portal 层<br/>tooltip 按稳定 key 排序]
  CSS --> Paint[浏览器样式/布局/绘制]
  Portals --> Paint
  Frame --> Paint
  HostCSS[宿主样式表] -. P5 条件层 .-> Sodium[Clean-room Sodium 桥接<br/>精确匹配/原位改写/休眠/回滚]
  Sodium --> Paint
```

### 4.1 五条架构不变量

1. **失效域不变量：** 任何常驻规则不得以 `html`/`body` 为主语使用 `:has()`；聊天/侧栏/输入区高频变化的规则不得通过 `:has()` 观察无关祖先/兄弟。每个样式条件只依赖它真正需要的最小元素状态。
2. **状态所有权不变量：** 插件能直接知道的状态（notice 存在、update 入口存在、折叠状态、菜单键、通知动作数、thinking detail、运行 turn）必须在拥有它的组件/投影器处生成标记；不要为它让浏览器在全页反向查询。宿主拥有的瞬时 DOM 状态（`data-shimmer`、code-block 子节点、回到底部按钮）由单一投影器按增量维护，不重复建多个全量观察器。
3. **等价性不变量：** 任何选择器改写必须保持：匹配集合、CSS 特异性、级联顺序、伪类/焦点/禁用语义、更新时点（修改前或绘制前）。规则声明值、keyframes、transition 一律不动。
4. **DOM/Portal 所有权不变量：** 高频重排的列表行只拥有行内 DOM；挂到 `body` 的浮层由稳定层按稳定 key 管理，不随行重挂而抖动。保留原节点生命周期以满足 CSS 进入/退出过渡。
5. **帧相位不变量：** 同一批稳定工作先完成全部布局读取，再完成全部写入；必须在本帧生效的状态在读取前完成，不能为批处理推迟到下一帧。有滚动条/节点所有权风险的批次走原逐行回退路径。

### 4.2 CSS 特异性与等价改写规则

这是本方案容易被低估的工程难点。`:has()` 的特异性等于其参数中最高特异性复合选择器；把它换成 `data-dsc-*` 标记时，如果不补特异性，可能被宿主或其他插件中特异性更低的规则反超，产生「颜色偶尔变错」这类难查回归。

示例（`src/body.css:102`）：

```css
/* 原始：(0,4,1)，:has(> [data-shimmer]) 提供了 1 个属性特异性 */
body[data-dsc-codex-body] [data-process-activity="thinking"]:has(> [data-shimmer]) > [data-shimmer] { ... }

/* 等价：子组合子 > [data-shimmer] 已保证存在，重复属性补足特异性，匹配集合不变 */
body[data-dsc-codex-body] [data-process-activity="thinking"][data-process-activity="thinking"] > [data-shimmer] { ... }
```

- 已在 Chrome 158 验证：重复属性选择器 `[data-x][data-x]` 合法、匹配同一元素，并按两个属性计特异性。
- 若被删除的 `:has()` 还贡献了元素类型特异性（例如参数含 `button`），可用不改变匹配集合的 `:is()`/祖先复合选择器或构建期 specificity pad 补齐；例如 `body:is(body)`、`html body` 可补元素计数（前提是文档中必然存在该祖先）。
- **不要手工零散补。** 建议构建阶段提供 `rewriteSelector(original, replacementSpec)` 校验：计算原始与替换特异性元组 `(id, class/attr/pseudo-class, type)` 相等；规则位置保持在原 CSS 中原处不变；每条改写配一条「选择器等价性」测试。
- **等价性 oracle：** 同一 DOM/状态脚本分别跑旧 CSS 与新 CSS（两页或隔离 shadow/iframe），在每个状态步比较所有元素的计算样式（或至少白名单属性全集）、匹配集合（通过 `element.matches(selector)`/`querySelectorAll` 对照原始选择器）、`getBoundingClientRect`、动画列表与焦点。任何差异阻断。

---

## 5. 详细方案

### P0：消除 4 条 `body:has()` 规则（最高 ROI，零可见变化）

**目标：** 让 `body` 不再是 tooltip、归档提示条、桌面更新入口的全文档依赖者；同时完全保持原配色、几何、动画与焦点行为。

#### 5.1 深色/浅色 tooltip 配色（`style.css:355`、`style.css:1878`）

原规则只做一件事：当聊天输入卡里的 `button[aria-haspopup="listbox"]:not(:disabled)` 处于 `:hover` 或 `:focus-visible` 时，给挂在 body 下的 `[role="tooltip"]` 换深/浅高对比底色与文字色。

**首选方案 A：按需挂载原规则（保留原选择器语义，零状态镜像误差）**

- 这 2 条规则只有在页面存在 `[role="tooltip"]:not(.dsc-composer-context-preview)` 时才有可能匹配；没有 tooltip 时规则是死规则。
- 用一个极小的 body childList 观察（可并入既有 `MutationBus` 的独立订阅，或只观察 `body` 直接子节点，不观察聊天子树）追踪 host tooltip 的出现与移除；有 tooltip 时把这两条规则放入 `<style data-dsc-composer-tooltip-tint>`，无 tooltip 时移除。
- 规则文本、选择器、特异性、声明完全不变；tooltip 存在期间 `body:has(...)` 仍按原语义实时响应 hover/focus/disabled；tooltip 移除后样式表移除，流式/面板/换序期间不再有 `body:has`。
- 时序：React 在 commit 中把 tooltip 插入 body，MutationObserver 回调在微任务末尾、浏览器绘制前执行，且宿主 Tooltip 在首次定位前本身先 `visibility:hidden`，再经 ResizeObserver 显示；在回调中同步挂入样式表可保证首个可见帧样式正确。必须用真实 Tooltip 组件验证无闪色。
- 级联顺序：原规则位于主样式表中段，单独样式表追加到 `<head>` 末尾可能在同特异性冲突时改变优先顺序。上线前必须做级联冲突检测（与 host tooltip 背景规则和插件其他 tooltip 规则逐一比较）；若存在同特异性依赖顺序的冲突，则改用方案 B，或用构建拆分保持样式表顺序。

**备选方案 B：body 标记 + 原位置改写（级联顺序完全不变）**

- 在 `src/composer-context.js`（已有 composer card/dock 观察器）或独立的小型 composer 状态投影器中，通过事件委托追踪范围严格限定在 `[data-slot="conversation.composer.bar"] [data-composer-card] button[aria-haspopup="listbox"]` 的 hover/focus-visible 状态，维护 `data-dsc-composer-listbox-tint` 于 body。
- 需要覆盖的状态转移：pointerover/out（含子节点间移动）、focusin/out、`focus-visible` 模态变化、按钮 `disabled` 动态变化、按钮/卡片/输入区挂载卸载、窗口失焦。不要在高频 pointermove 上做工作；只在可能改变布尔条件的边界事件上 re-evaluate。
- CSS 在原位置替换为 `body[data-dsh-codex-style][data-dsc-composer-listbox-tint] [role="tooltip"]...` 并用 specificity pad 补足原 `:has()` 参数的特异性（原规则约为 `(0,7,2)`，浅色版 `(0,8,2)`）。`data-dsc-*` 不在 body 的通用观察属性中，不会自激。
- **风险：** 用 JS 镜像 `:hover`/`:focus-visible` 有边界情况；若不能通过状态矩阵等价测试，应退回方案 A（按需挂载原规则），不要在近似状态上妥协。

#### 5.2 归档失败 Toast 位置（`style.css:571–572`）

- `.dsc-archive-notice` 与失败图标 `[data-dsc-archive-confirm-failure]` 都是插件自己渲染的内容；条件出现时间短（提示条生命周期几秒）。
- 方案 A（最小状态）：`ArchiveNotice` 在 `useLayoutEffect` 中根据 `current` 是否存在设置 body 标记 `data-dsc-archive-notice`，清理时移除；失败 Toast 的图标通过 ref 在 `useLayoutEffect` 中给最近 `[role="alert"]` 加 `data-dsc-archive-failure-alert` 并在卸载时恢复原值。
- 原位置 CSS 改为 `body[data-dsh-codex-style][data-dsc-archive-notice] [role="alert"][data-dsc-archive-failure-alert]` 并补特异性（原约 `(0,4,1)`；同时去掉 `:has([data-dsc-archive-confirm-failure])` 带来的特异性）。
- 时点：两者都在 React layout effect 中设置，早于绘制；不依赖异步微任务。若 Toast host 的 portal/ref 时序不稳定，可用同一个 body `MutationBus` 做微任务级投影，并验证不闪位。
- 备选按需规则：仅在 `.dsc-archive-notice` 存在时挂载原规则；注意级联顺序与 `[role="alert"]` 位置规则冲突，需先验证。

#### 5.3 桌面更新入口左侧栏留白（`style.css:738`）

- `.dsc-desktop-update` 是插件自己的 `DesktopUpdateRailButton` 内容，位于 `shell.overlay` portal；`.dsc-independent-rail` 是插件自己的导航栏。
- 最干净的所有权修复：在 `DesktopUpdateRailButton` 的 `useLayoutEffect` 中根据其是否挂载给 body 加 `data-dsc-desktop-update`（或在 NavigationRail 的共享状态中直接派生），卸载移除。
- 原规则改为 `body[data-dsh-codex-chrome][data-dsc-desktop-update] .dsc-independent-rail` + specificity pad（原约 `(0,3,1)`）。
- 若更新入口长期存在，body 标记会一直存在；但该规则不再含 `:has`，不会随每次 DOM 变化做全页匹配，只是普通属性后代选择器，成本可忽略。

#### P0 验收与回退

- 计算样式矩阵：明/暗主题 × tooltip 打开/关闭/固定 × 鼠标 hover/键盘 focus-visible/鼠标点击后焦点/disabled × 归档提示出现/离开/撤销失败/成功 × 更新入口出现/消失 × 窗口失焦；旧/新 CSS 计算结果必须逐属性一致，几何与动画时长一致。
- 失效跟踪（Chrome trace `StyleRecalcInvalidationTracking`）：在无 tooltip/无归档提示/无更新的正常流式和面板切换中，不得再出现由这 4 条规则引起的 `BODY` 子树失效。
- 性能：重跑 §2.2 的流式、panel、menu、inbox 场景，确认样式时间与 P95 改善、负对照不退化。
- 回退：每条规则独立恢复原文；body 标记/按需样式表是瞬时运行态，无需数据迁移。

---

### P1：消除插件其余热路径 `:has()`，并建立 CSS 防回归

**目标：** 把插件自有 CSS 的 `:has()` 从 96 条（在 rc.3 上因版本门仍会进入主样式表的 64 条）降到可解释的极小集合或 0；所有规则保持原位、原声明、原特异性、原动画。

#### 5.4 分类改写策略

| 类别 | 典型规则 | 改写策略 | 风险/门禁 |
|---|---|---|---|
| **A. 冗余子存在判定**（子组合子已蕴含） | `body.css:102–114,306` thinking `:has(> [data-shimmer]) > [data-shimmer]` | 代数消去 `:has`，在主语上复用已有属性补特异性（见 §4.2） | 逐条检查最终选择路径是否确实要求该子节点；几何/动画快照 |
| **B. 插件自有装饰状态** | thinking detail（`:130`）；运行 turn（`:98`）；代码块 banner/content（`:352–368`）；折叠回复；composer/hero 标记；Option 菜单键；通知动作 | 在拥有状态的 React 组件/现有投影器中写 `data-dsc-*`；CSS 原位改属性选择器并补特异性 | 标记必须在同步布局读取前写入（layout effect）；卸载/替换时清理；不得让 React 覆盖标记 |
| **C. 宿主拥有的瞬时状态** | `data-shimmer` 后代（`:144–149`）；`[data-disclosure-row] :focus-visible`（`:188`）；scroller 内「回到底部」按钮（`style.css:1880–1881`）；frame/center column 相位（`style.css:1775–1813`） | 单一投影器按增量维护标记：复用 `MutationBus` 记录，只在目标子树/属性变化时更新；focus 用 `focusin/focusout` 边界事件；不为每个 token 全扫 | 宿主节点被替换/重挂时标记清理；微任务更新仅用于视觉属性，布局/显隐相关尽量由 owner layout effect 或按需规则保证同帧 |
| **D. 冷/缺席表面** | `host-windows.css` 32 条（仅 rc.2 窗口）；模态/菜单/设置规则在组件不存在时 | 条件挂载：只在宿主版本标记匹配时注入 host-windows CSS；对插件自有缺席表面可按存在性挂载；不要默认把规则改写成 `:not(*)` 后留在表里 | rc.3 当前无该标记，不能静默把版本改成 rc.3 改变界面；版本矩阵单独评审 |
| **E. 暂不能证明等价** | frame `:has` 跨多列的布局相位等 | 先保留原规则；用 selector stats/失效 trace 量化其贡献；若确有成本，再设计 owner 标记 | 宁可不改，也不引入视觉/级联差异 |

**重点示例：**

- `body.css:98`：
  `... :is([data-chat-flow], [data-slot="conversation.chat.flow"]):has(.dsc-body-turn[data-dsc-body-running]) > [data-chat-running]`
  `.dsc-body-turn[data-dsc-body-running]` 由插件 `CodexTurnProcess` 渲染。在 turn 进入/退出 running 时，由 `CodexTurnProcess` 的 layout effect 对所属 flow 维护引用计数属性 `data-dsc-body-has-running-turn`；CSS 改为 flow 属性选择器 + 补特异性。多个并发 running turn 用 `WeakMap<flow, count>` 保证最后一个结束才清除。
- `body.css:130`：
  依赖 header 内已存在 `[data-dsc-body-thinking-detail]`。`decorate(header)` / `forget(header)` 本来就管理该属性，可同时给 header 加/删 `data-dsc-thinking-detail`，CSS 直接用属性。
- `body.css:144–149`：
  依赖 `[data-process-activity]` / `[data-variant]` / `[data-tool]` 内是否存在 `[data-shimmer]`。由一个 `shimmerPresence` 投影器在 `data-shimmer` 节点新增/移除/属性翻转时，只更新受影响祖先的 `data-dsc-has-shimmer`；`data-shimmer` 是宿主运行态属性，更新频率远低于 token，且只涉及少量节点。不要每个 token 全树扫描。
- `body.css:352–368`：
  代码块规则只应在 `.md-code-block` 同时存在 `[data-code-block-content]` 与 `* > [data-code-block-banner]` 时生效。宿主 Markdown 增量更新会产生/替换这些子节点；可复用 `MutationBus` 在 `.md-code-block` 子节点变化时给容器写 `data-dsc-code-block`（banner/content 位图），或仅在该规则实际产生可测样式成本时再投入。若成本不高，此组可留在 E 类观察名单。
- `src/style.css` 的 composer/hero 大段 `:has` 链：
  - 这些表面由宿主 slot 结构 + 插件 `composer-context.js` 管理（`data-dsc-context-retired` 等已存在）。优先把条件收敛为 composer 容器上的少量派生属性（如 `data-dsc-dock-empty-visible`、`data-dsc-card-has-controls`），**在原位置替换**整段嵌套 `:has`，避免多层 `:has(:has(...))` 继续扩大失效域。
  - 如果某个条件只在 hero 或输入卡挂载时才有意义，可用插件现有的按需样式/条件渲染机制，不要新增独立全局观察器。
- 侧栏/通知/菜单（`style.css:861–877,1039–1047,1118`）：
  - `.dsc-thread:has(:focus-visible)`、`.dsc-project:has(:focus-visible)`：用侧栏根上的 `focusin/focusout` 委托，在目标行上按 `event.target.matches(':focus-visible')` 维护 `data-dsc-keyboard-focus`；`focus-visible` 是键盘模态语义，不能简单换成 `:focus-within`。
  - `.dsc-notification-entry:has(.dsc-notification-row-actions)` / `.dsc-option:has(> ...)`：节点由插件 JSX 创建，直接在 JSX 写 `data-dsc-*` 属性即可，零观察器。
- `style.css:1880–1881` 回到底部按钮居中：
  - 只观察 `[data-conversation-scroll]` 的直接子节点变化，给 scroller 维护 `data-dsc-has-back-to-bottom`；按钮由宿主挂载/卸载，不在 token 流中变化。
- `header.css` 3 条：
  - `header:has(> [data-conversation-header-leading])` 等可由 header 树投影器维护存在标记；成本中低，按实际 trace 决定优先级。

#### 5.5 构建/测试期 CSS 防线

- 增加静态扫描测试（不依赖浏览器）：
  - 禁止任何选择器以 `html`/`body` 为主语并含 `:has(`；
  - 禁止 `src/body.css`、`src/style.css` 热路径区、`src/header.css` 新增 `:has(`；任何例外必须落在显式 allowlist 并写明理由/测得的成本；
  - 对每条改写后的选择器断言特异性等于原选择器，且声明体、规则顺序、@media/关键帧未变。
- 构建不引入 postcss/第三方依赖的必要性不高；可用轻量解析/正则 + 现有浏览器等价性测试即可。若后续引入处理链，必须保证输出 CSS 解码文本与原声明不变、不重排层叠顺序。
- 条件样式表：
  - 将 `host-windows.css` 从主 `CSS_TEXT` 中拆出为独立字符串/样式表；仅当 `document.body.getAttribute('data-dsc-host-windows')` 等于支持版本且页面需窗口时挂载，否则不注入。当前 rc.3 不匹配时 32 条死规则不再进入样式系统；不改变当前任何元素的计算样式。
  - 注意：这与「让 rc.3 也套用窗口样式」是两件事；后者会改变当前界面，需单独授权。

#### P1 验收与影响

- 逐组关闭/改写验证：每条规则改写前后，在全状态矩阵下 `getComputedStyle` 与 `getBoundingClientRect` 差异为 0；动画 `getAnimations()` 的名称/时长/缓动/延迟/相位一致。
- 失效/性能：流式 180 次更新、panel、menu、reorder、inbox 场景中，插件自有 `:has()` 规则数为 0（或仅剩经证冷规则）；样式重算时间目标是接近无插件 CSS 时的基线，而不是只减少调用次数。
- 二阶/三阶影响见 §6；关键是状态标记增加了 JS/CSS 契约与失效测试成本，但换来浏览器失效图的根本收缩。必须把标记集中登记，禁止各模块各自扫描全树写标记。

---

### P2：tooltip portal 集中化，消除 body 级 DOM 抖动

**目标：** 保持每个 tooltip 的原生节点生命周期与 CSS transition 不变，消除行重排/重挂造成的大量 body 直接子节点增删。

#### 5.6 现状与约束

- 现有 `ThreadAction` 使用本地 `hovered/focused` 状态驱动 `RowTooltip` 的 `open`；`RowTooltip` 常驻 portal 到 body，靠 `data-open` 触发 CSS：
  - 基础态 opacity 0 / visibility hidden / translateY(4px)，关闭过渡 80ms；
  - 打开态 `transition: opacity 120ms ease 500ms, transform 120ms ease 500ms, visibility 0s 500ms`。
- 因此**不能**改成「只在 open 时挂载」：新节点直接以 `data-open=true` 插入，会丢失从关闭态到打开态的 500ms 延迟过渡。需保留「节点先存在，随后 data-open 翻转」的语义。

#### 5.7 目标设计：稳定 key 的共享 TooltipLayer

1. **稳定注册表**：
   - 每个 `ThreadAction` 以稳定 occurrence key 注册自己（例如 `sidebar-thread:${sessionId}:${action}:${occurrenceSlot}`；同一 session 在最近/项目/置顶/搜索多处出现时 key 必须包含出现位置/父分组，不能只用 `sessionId`，否则会丢失重复 tooltip）。
   - `ThreadAction` 保留本地 hover/focus 逻辑，通过一个极小的 per-key external store 发布 `{open, label, anchorRef}`；不要每次 hover 重渲染整棵 WorkspaceTree。
2. **单一 `TooltipLayer` portal**：
   - 在 `SidebarChrome`/应用外壳只渲染一个 `TooltipLayer`，通过 `createPortal` 挂到 body。内层按**稳定 key 字典序/注册序号**排序，绝不按当前会话排序或行出现顺序排序——这样会话换序/列表移动时，其余 tooltip DOM 节点不会在 body 中被重排。
   - 每个 tooltip 节点保持常驻（只要其 occurrence 还挂载），继续用 `data-open` 翻转触发原有 CSS transition；关闭时不清空节点。只在 occurrence 真正卸载时移除对应节点。
   - 每个 tooltip 独立订阅自己的 key；hover/focus 只重渲染对应 tooltip 的 `data-open/position`，不触发列表或整个层重渲染。
3. **外层隔离**：
   - 使用一个固定存在的层容器（如 `<div data-dsc-tooltip-layer style="display:contents">`）承载 tooltip 节点，使单个 tooltip 的移除/加入发生在层容器内部，而不是 `body.children`；同时绝不改变 `.dsc-row-tooltip` 的 CSS 与定位。
   - 必须验证 `display:contents` 不会改变 `position:fixed` 的包含块/层叠顺序、可访问性树和 `aria-hidden` 语义；如果宿主或测试对 body 直接子节点有假设，先跑完整快照/选择器审计。若不能加包装层，至少通过单 portal 稳定排序避免未变化节点移动；但同类增删仍会造成 body childList，需要数据证明可接受。
4. **定位与数据更新**：
   - 保持现有逻辑：open 时在 layout effect 读 anchor 与 tooltip 的 `getBoundingClientRect()`，设置相同的 `left/top` 公式；label 变化时重算；窗口 resize/scroll 的 `onClose` 语义不变。
   - 旧 `RowTooltip` 的 `aria-hidden={!open}`、`role="tooltip"`、文案与样式类名不变；不给按钮新增 aria-describedby（原实现没有）。
5. **清理与边界**：
   - occurrence 卸载时同步注销；若 tooltip 正 open，按原逻辑随行一并消失。
   - React StrictMode 下注册/注销必须幂等；同一 key 重复注册要明确覆盖/引用计数，防止重挂残留。
   - 侧栏卸载/面板切换时不改变 tooltip 的关闭时序（active=false 时原逻辑会 close）。

#### 验收与影响

- 计时矩阵：hover 500ms 后打开、离开/失焦 80ms 关闭、焦点保持但鼠标离开、从 A 行直接移到 B 行、行在列表中换序、行跨分组移动/卸载、Escape/滚动/resize 关闭；`data-open` 翻转与 transition 开始时间、最终位置、样式与旧实现一致。
- DOM/性能：24 次 reorder 中 body 直接子节点增删不得由 tooltip 引起；tooltip 节点的创建/销毁只发生在 occurrence 真正增减时；body 子节点数不随历史行复利增长。
- 风险：层容器的层叠/可访问性、稳定 key 设计错误导致串行/重复 tooltip、旧过渡被重置；必须为每个 action 类型与重复出现场景写测试。二阶收益是 portal 所有权集中，后续其他浮层可复用；三阶成本是多一个轻量 store/layer 模块。

---

### P3：读写相位分离（不改变动画与更新时点）

#### 5.8 消息折叠（`src/body.js`）

**当前成本：** 每行「读 CSS 变量/scrollHeight → 写属性/按钮」交错；ResizeObserver 在侧栏宽度变化时每帧重测全部行；`scanAll` 查询整份文档。

**方案：**

1. **缓存折叠常量**：`--dsc-body-message-fold-cap` 与 `--dsc-body-message-fold-fade` 定义在 `body[data-dsc-codex-body]` 上（`body.css:3–10`），当前所有气泡相同。每个测量批次只从正文根读取一次，不再每个气泡 `getComputedStyle`。主题/样式变更时使缓存失效（监听 body 的 `data-dsc-color-scheme`/样式节点替换或批次版本号）。
2. **两阶段批处理（安全批次）**：
   - **阶段 1（清理/所有权判定）**：确定每个待处理行的 bubble 归属，收集失效旧 bubble 的 release 操作但不立即写 DOM；遇到旧气泡被替换、行属性不确定等复杂情况，直接回退原逐行路径。
   - **阶段 2（只读）**：对全部有效 bubble 读取 `scrollHeight`，与缓存阈值比较，得到 `measured: [bubble, tall][]`；此时没有任何 DOM 写入。
   - **阶段 3（只写）**：按原行顺序对 `measured` 应用 `apply(bubble,tall)`；只在状态/文案变化时写属性、插/删按钮。
3. **滚动条耦合保护**：
   - 若折叠状态变化可能导致滚动条出现/消失，进而改变后续行宽与换行，则**不能盲目批处理**。批处理前检查 scroller 的滚动条宽度/是否接近溢出临界；无法证明本批独立时退回原逐行路径。另一种可验证策略是批处理后检测 scroller 滚动条宽度是否变化，若变化则按原顺序补一次校正（仍在同一任务内，不跨帧），但必须证明最终 DOM 与逐行路径完全一致；拿不准就回退。
4. **观察与增量**：
   - 用 `ResizeObserver` 回调带来的 entries 直接构造待测集合，避免每帧 `scanAll()` 全文档 `querySelectorAll`；初始化与恢复时再做一次全量扫描。
   - 对同一批多 entry 去重；`bubble` 尺寸/宽度变化才删除缓存；短内容行也可以维持现有缓存策略，不为省一次读取引入复杂度。
5. **保持动画**：折叠/展开的类名切换、max-height/mask 过渡、按钮文案与插入位置均保持原样；不改变状态切换时点。

**验收：**

- 差分矩阵：短/临界（cap+fade−1、cap+fade、cap+fade+1）/长消息、多行混合、展开后缩窗、滚动条从无到有/从有到无、气泡被宿主替换、归档/置顶/切换会话、侧栏拖拽中间帧。比较最终 `data-dsc-body-message-fold`、按钮数量/位置/文案、scroller `scrollTop/scrollHeight/clientWidth` 与旧实现逐项一致。
- 强制布局计数：在稳定批次内从 O(rows) 降到 O(1) 个样式/布局周期；ResizeObserver 连续帧不能反复迫使整树重算。P95/>25ms 帧相对基线改善，负对照不退化。
- 回退：复杂/临界批次继续走原逐行路径；如整体无稳定用户可见收益，不保留批处理分支。

#### 5.9 标题测量（`src/client.js:1139–1227`）

**方案：**

1. **读写分离**：
   - ResizeObserver 回调先对去重后的 entry 列表调用 `read`（`scrollWidth - clientWidth`），收集 `{entry, overflow}`；全部读完后统一 `write`。
   - `setActive(true)` 恢复时同样先读全部已登记标题，再统一写。
   - 初始挂载：不让每个 `ThreadTitle` 的 layout effect 各自写；由 `WorkspaceTree` 在子组件布局 effect 之后调用一次 `bus.flush()`，在全页绘制前完成一批读→写。若总线也可能被独立使用，保留单独的微任务/同步 flush 路径并测试。
2. **同值不写**：比较 `view.dataset.overflow`、当前 inline CSS 自定义属性值与目标值；仅变化时写。注意读取 inline style 的 `getPropertyValue` 不会强制布局。
3. **保持动画**：`overflow > 1` 阈值、负位移像素值、`overflow / 30 + 's'` 时长、CSS 变量名、更新时点（首帧前）与隐藏暂停/恢复语义不变；字体晚到、重命名、侧栏宽度变化继续由 RO/字体 ready 触发。
4. **隐藏恢复**：`active=false` 时仍断开共享 observer，保留条目；恢复时一次批处理，不逐个测量。

**验收：** 标题溢出标记/变量在初次绘制前已正确；挂载/重命名/字重/宽度/字体加载/隐藏恢复后的值与旧实现一致；动画相位与时长一致；观察器实例数仍为 1、目标数不变。回退为原逐条测量函数。

#### 5.10 其余测量/写入点与平滑（降低优先级）

- **导航/页头/页脚 presenter：** 已有 rAF 合帧，多数通过 `applyProperty` 做同值保护；但 `src/chrome.js:135–140` 的 `property()` 目前无条件 `node.style.setProperty`，同步循环末尾又 `getBoundingClientRect`。可将 `property()` 也做同值比较，并在 `restore(true)` 时只处理 dirty/disconnected 节点（此前根因文档已给方案）。改动前用 trace 证明其进入关键帧，否则不做。
- **正文平滑：** 在严格不改动画的前提下，当前主要成本来自 `body:has` 放大；清除后平滑本身只比关闭多约 84 ms Task/180 次更新，P95 差异 <1 ms。仅当清除 CSS 后的 OFF 路径 profile 仍显示长段落每帧 `dscBodyCharRect` 明显时，才做局部增量优化：
  - 每个单元缓存文本长度与文本节点前缀索引，字符变化时增量更新，避免每帧 `TreeWalker` 从头遍历与整段 `textContent` 读取；
  - 同一字内推进只改遮罩 `transform`，跨行才更新 `max-height`；
  - 所有读取在写入前；按原始时间戳计算同一 cursor，不改变动画输出。
  - 不增加额外 rAF、不引入慢帧降级改变可见节奏（除非另行授权）。

---

### P4：长会话结构性治理与资源生命周期

#### 5.11 每轮 `<style>` → 单条静态标记规则

- `CodexTurnProcess` 当前每折叠一轮渲染一个 `<style>`，规则带 `data-chat-turn="${turn}"` 和 `:has()`。改为：
  1. `CodexTurnProcess` 在自己的 DOM 上保留已有 `aria-expanded`、`data-dsc-body-running`，并在折叠时写 `data-dsc-turn-folded`（或由投影器读取 `aria-expanded=false`）；同时在 React 渲染中写入 `data-dsc-turn-has-answer` 表达原 `turnProcess.spec.answerStep != null`（不需要新增可见内容）。
  2. 一个轻量 `turnFoldProjector` 在正文 flow 内维护后续 `[data-chat-turn]` assistant-step 兄弟的 `data-dsc-turn-hidden`：
     - `hasAnswer=true` 时隐藏所有非最后一条匹配回复（等价于原 `~ reply:has(~ reply)`）；
     - `hasAnswer=false` 时隐藏全部匹配回复；
     - 只在受影响 turn 的 `aria-expanded`/`data-dsc-turn-folded`、flow 子节点增删、会话/flow 替换时重算该 turn 的兄弟，不扫全部历史。
  3. CSS 只保留一条简单静态规则（如 `body[data-dsc-codex-body] [data-dsc-turn-hidden] { display: none; }`），彻底去掉按 turn 数量的 style 节点与 `:has()`。
  4. 折叠/展开时由 `CodexTurnProcess` 的 layout effect 同步调用投影器，保证与原 `<style>` 同 commit 生效、不闪一轮。
- 验收：逐轮折叠/展开、全部折叠、长会话新增回复、宿主复用节点、切换会话、卸载清理后属性不残留；可见性/高度/滚动位置与旧实现一致。若宿主 DOM 结构不能稳定归属 turn，保留原路径。

#### 5.12 条件加载 `host-windows.css`

- 当前 `host-windows.css` 32 条 `:has()` 规则拼入主 CSS，但仅在 `body[data-dsc-host-windows="0.3.0-rc.2"]` 下匹配；本机 rc.3 没有该属性。
- 拆成独立样式表，仅在 `data-dsc-host-windows` 匹配支持的宿主版本且确有该表面时挂载；不匹配时零规则进入样式系统。
- 不修改支持版本号以“顺便支持 rc.3”——那会改变当前窗口样式，需单独兼容性决策；本项只消除死规则。

#### 5.13 增量算法与资源上限

| 项 | 现状 | 目标 | 约束 |
|---|---|---|---|
| 摘要 projector 能力校验 | 每次 Chat 根发布遍历所有 Node/Turn 查 source API；5k/300/200 次发布约 100 万次 get/source | 在 binding/order/turnOrder 结构变化时校验一次；token-only 根发布只做 O(1) 身份检查；旧/不满足合同宿主回退全量 | 需公开 provenance/稳定 source 合同；否则保持 HOLD，不引入私有签名白名单 |
| 项目成员排序 | 比较器中反复 `sessionUpdatedAt`（5,000 条 107,902 次） | 单次派生内先算数值键数组再排序（decorate-sort-undecorate），保留原值转换/稳定顺序；不改输入对象 | 覆盖数字/ISO/非法值/相同时间/置顶/归档/手动顺序；注意 getter/Proxy 提前求值不等价，仅用于已核实的普通快照 |
| 图片 recall | 每次 hydrate 遍历全部 runtime.targets；N 目标 O(N²) | 私有 `(sessionId,token) → Set<target>` 反向索引，创建/重绑/clear/dispose 同步维护；不缩减未同步批注/原图状态 | 同 token 多 target、跨 session 同 token、本地编辑保护、异步返回代次全部测试 |
| 图片内存/加载 | 历史 cell 挂载即 loadImage；baseBytes/object URL/recallStates 缺少会话上限 | 按视口缓冲懒加载、同 key 单飞、会话级引用计数/LRU、关闭/切会话释放原图与 URL、失败退避 | 不得改变可见图片加载/错误状态、占位尺寸、查看器导出结果；缓存需有界 |
| 完成跟踪器 | `reconcile()` 每次对 catalog+status 全量建 Set/find | 以版本/变更键增量更新；窗口/面板信息只在其相关字段变化时扫描 | 未读完成/焦点恢复语义不变 |
| 运行时间/摘要时钟 | 每组件一个 `setInterval` | 若真实空闲 profile 显示多实例成本，再合并为按可见性暂停的共享 1s 时钟；否则不做 | 文本秒级显示语义、假时钟测试、页面隐藏停表 |
| 手绘/图片批注 | 活动笔迹曾 O(P²)，已有部分只读缓存 | 保留每事件点与 pointerup 最终数据；活动缓冲 append-only，坐标串按需增量；静态 stroke 缓存仅在身份稳定时 | 不丢点、不增 RAF、undo/redo/导出像素一致 |

#### 5.14 bundle 与加载

- `lib/client.js` 约 1.19 MB，主 CSS 字符串约 284 KB；当前求值约十毫秒级，不是首要矛盾。
- 先拆出死样式（host-windows），减少解析/规则数但不改 CSS 语义。
- 只有在正式冷启动 trace 证明解析/求值进入关键路径后才评估保守 minify + source map；不做激进属性名混淆（会破坏 host schema/CSS/本地化标识）。
- 不做按点击懒加载重 UI 代码：DSH 启动等待完整插件 entry roster，异步 chunk 会引入首次交互等待/失败/取消/陈旧 revision 语义；与「零可见变化」冲突。

---

### P5（条件）：Clean-room「宿主钠」CSS 改写桥接层

**触发条件：** P0～P4 完成后，在 rc.3（以及仍支持的 rc.2）真实夹具/动作 trace 中，宿主 CSS（尤其 ChatView 间距、MarkdownText 等）仍是剩余样式时间的主导项，且预计收益明显超过适配器维护成本。

**不要做的事：** 不把所有 `:has()` 规则泛化替换；不全局注入覆盖规则；不改宿主 CSS 声明；不读宿主版本号猜规则；不复制 PolyForm Shield 代码。

#### 5.15 参考机制与许可边界

`Nwflower/dsh-claude-style` 的 Sodium 引擎（ADR D114/D117）已经证明以下机制在 DSH 上可行：

- **原位改写**：通过 CSSOM 只改 `CSSStyleRule.selectorText`，规则位置、声明、层叠顺序不变；停止时写回。
- **整条选择器模式匹配**：按宿主 loader 标在 `<style data-plugin data-path>` 上的包名/路径定位样式表；模板中的哈希类名以角色占位，首次捕获后要求一致性；差一个字符就不匹配，原宿主规则保持不动。
- **特异性保持**：将并列否定条件合并到同一个 `:not()`，必要时补特异性，确保改写前后同树命中同一元素集合且级联权重相同。
- **缺席休眠**：对只在特定宿主组件存在时才可能命中的复杂规则（菜单、会话面板、设置卡等），当根类不在文档中时，把整条规则临时改为要求该类且永不匹配（如 `.{root}:not(*)`），组件重新出现时恢复原文。这样未挂载区域的结构选择器不会参与聊天更新的失效检查。
- **标记兜底**：改写后的规则按宿主已经写在元素上的键分桶（如 `data-chat-flow-key`、`data-chat-running`、`data-submission-echo`、`data-pending-steering` 等）；未知子类由插件在一个按容器维护的 childList 观察中写 fallback 属性，变化回调在宿主插入节点的同一任务/绘制前送达，保证同一帧内宿主同步读布局也看到正确间距。
- **所有权与恢复**：若规则文本已被第三方修改，不覆盖、不写回；样式表节点被宿主替换时旧条目随旧 sheet 失效，`<head>` 观察器对新 sheet 重新识别；停止/插件卸载时全部恢复并撤下自有标记。

**重要许可事实：** `dsh-claude-style` 的 Sodium 引擎相关文件（`packages/client/src/features/sodium/` 与 `packages/engine/src/sheet-rewrite.ts`）采用 **PolyForm Shield 1.0.0**，不是仓库其余部分的 MIT；README 也单独注明。不要复制其代码进入 MIT 授权的本插件。可行路径：
1. 按上述公开 ADR/机制做 clean-room 独立实现，不复制源码/注释/数据结构；
2. 把宿主优化作为独立的可选依赖/伴随插件并遵守其许可；
3. 最优长期方案是推动 DSH 上游把热点 `:has()` 改为显式状态属性，届时删除本层。

#### 5.16 Clean-room 引擎的最小设计

- **输入**：`{sheetOwner, sheetPath, matcher, rewrite, maintain?, dormant?}` 适配项表；只注册经过 profile 证明的少量规则。
- **发现**：只扫描宿主导入的 `<style data-plugin data-path>`（不扫描插件自己或其他构造样式表）；一次启动 + `<head>` 变动时增量刷新；不轮询。
- **计划/应用**：
  - 逐条规则读取 `selectorText`；用整条模板（角色捕获哈希类）匹配原始宿主选择器；不匹配则跳过。
  - 生成等价的属性分桶选择器；计算并断言特异性相等；写入前保存 `{rule, original, rewritten, captured, sheet, release}`。
  - 只改 `selectorText`，不删除/插入规则、不改声明、不重排。
  - 失败时把本次已写规则原子回滚，保留宿主原文。
- **标记/休眠维护**：
  - 只在需要的子树（chat column/flow 容器）上观察 childList，不观察整个 body；新子节点补 fallback 属性；插件停用时从所有已跟踪容器移除属性。
  - dormant 规则由一个很小的根类存在性观察控制：有实例则恢复原规则，最后一个移除则切到 `.{root}:not(*)`；恢复发生在 mutation 回调、绘制前，且仅用于装饰/不参与同任务同步测量的规则。
- **冲突处理**：
  - 若目标规则已不是已知原文（可能被另一 Sodium/主题插件改写），记录并跳过；不要同时写标记。
  - 若检测到其他 Sodium 所有者标记，优先让出该样式表或整个宿主层，避免“一方停止恢复原文、另一方仍以为自己生效”的交叉状态。
  - 所有自有标记使用 `data-dsc-*` 独立前缀，绝不与 `dsh-claude-style` 的 `data-dsh-claude-flow-child` 等混用。
- **回滚/退出**：
  - 仅当 `rule.selectorText` 仍等于自己写入的值时才写回原文；被第三方改过的规则留在第三方状态并报告内部错误；
  - 样式表失联/重注入、插件重启、宿主升级匹配失败时自动安全退回原规则（性能可能回退，但界面不变）；
  - 上游修复后按清理条件删除适配项与整个模块。

#### 5.17 候选适配范围

基于 rc.3 源码/夹具审计，优先候选是：

1. **ChatView 间距规则**：`:is(.column, [data-slot="conversation.chat.flow"]) > ... :has(node:empty) ...` 及其 response/turn-process 变体（rc.3 `ChatView.module.css` 约 14 条）。宿主源码注释本身就写明祖先 `:has()` 会因无关后代编辑而使历史失效。
2. **缺席组件休眠规则**：Menu、SessionPanel、GeneralSection 等只在特定弹层/面板存在时才可能匹配的跨区域结构规则；组件未挂载时不应继续参与聊天失效。
3. **MarkdownText 的 40 条 `:has()`**：需先用 selector stats/局部 trace 证明哪些规则在实际流式/滚动中贡献显著；不要因数量多就全部改写。它们直接位于流式 Markdown 子树，可能是最有价值的一组，但语义各异（标题后接列表、紧凑代码块、KaTeX 等），适配/等价测试成本高。

#### 5.18 宿主 Sodium 的验收

- **等价性**：对每个适配项，在真实宿主 DOM + 生成状态（空项/隐藏/运行/流式/steering/折叠/多子节点/替换）上比较原选择器与改写选择器的匹配集合、特异性、计算样式、几何间距与动画；缺一不可。
- **生命周期**：样式表重注入、第三方改规则、启停/重启、卸载清理、与其他 Sodium 插件并存、宿主 rc.3 与 rc.2 支持矩阵。
- **性能**：用 DOM/样式失效 trace 和动作级指标证明目标场景改善且负对照无回归；宿主失效时只是性能回退，不能产生视觉错乱。
- **维护评估**：每适配一条规则，登记宿主构建指纹/选择器角色与负责测试人；若每次宿主升级都需重写大量适配且收益不稳定，删除本层，优先上游修复。

---

## 6. 二阶、三阶影响与系统取舍

| 机制 | 一阶效果 | 二阶影响（跨模块 / 用户行为） | 三阶影响（系统复杂度 / 长期维护） | 回退 |
|---|---|---|---|---|
| **P0：4 条 `body:has` → 标记/按需规则** | 移除全文档反向依赖；流式/面板/菜单/换序样式重算大幅下降 | 状态投影若漏掉 hover/focus-visible/disabled/挂载时序，tooltip 配色或提示条位置会短暂错；按需样式表可能影响级联顺序 | CSS 与 JS 多一层状态契约；需要自动等价测试守住特异性/顺序；但依赖图从全页收缩到单元素，长期浏览器升级更稳 | 恢复原文；标记为瞬时运行态，无迁移 |
| **P1：其余插件 `:has` 清零 + CSS 守卫** | 聊天子树/侧栏失效不再扩散；规则数下降 | 宿主节点标记若清理不及时会在重挂/切换会话时残留；布局/显隐类标记错时比颜色错影响大，必须 owner 同步更新 | 增加标记登记表与 lint；集中投影器防止“多个小观察器重建同一放大效应”；代码可读性要求提高 | 逐规则恢复；按需样式表可整体不加载 |
| **P2：Tooltip 稳定层** | 行换序/重挂不再抖动 body DOM；换序样式/任务大降 | 层容器/稳定排序影响浮层层叠与可访问性；key 设计不当会导致重复或串位；必须保留常驻节点才能不改过渡 | 新增一个共享浮层所有权模块；后续浮层可复用，但所有 tooltip 生命周期集中于此，需防过度泛化 | 恢复每行 portal；无持久状态 |
| **P3：消息折叠读写批处理** | 侧栏拖拽/开合、初始化扫描强制布局下降；P95 与慢帧改善 | 滚动条出现/消失会改变后续行宽；错误批处理会让折叠判定偏离原逐行语义，导致内容多藏/少藏；节点清理必须拆出读阶段 | 增加安全批次判定与回退分支，测试矩阵变大；若没有稳定用户可见收益应删除分支 | 复杂/临界批次回退原逐行路径；整体开关 |
| **P3：标题测量批处理** | 恢复/首批标题测量由 N 次强制布局降为 1 次读+1 次写 | 若延迟到绘制后，标题滚动动画起点/静态裁切会晚一帧；字体/重命名/隐藏恢复仍需精确触发 | 总线增加 flush 契约；组件挂载顺序与父级 layout effect 耦合需要测试 | 恢复每条目 measure；保留同值写保护 |
| **P4：每轮 `<style>` → 静态标记规则** | 样式规则从 O(turns) 降为 O(1)，长会话更稳 | 投影器必须正确对应宿主回复分组与最后答案保留语义，否则折叠后显示/隐藏错误；宿主 DOM 复用需重算 | 多一个 turn-fold 投影器；宿主 ChatView 结构变更时需适配；长期减少动态样式节点 | 恢复原 per-turn style（作为非常规 fallback） |
| **P4：条件加载 `host-windows.css`** | 当前 rc.3 少注入 32 条无效 `:has` 规则；解析/规则表更小 | 不改变当前匹配元素；若错误地把版本门放宽到 rc.3 会改变界面，必须保持门控显式 | 宿主版本支持矩阵显式化；每支持一个版本需要独立样式与回归 | 始终注入原样式表 |
| **P4：摘要/排序/图片/跟踪器增量** | 长会话 O(N)/O(N²) 路径下降 | 缓存失效/所有权错误会造成摘要 stale、图片裂图或内存泄漏；摘要依赖宿主合同，无 provenance 时只能 HOLD | 缓存键、代次、释放与回退测试成为长期负担；每加一层缓存必须证明命中率/收益 | 保留旧全量回退；缓存全部可丢弃 |
| **P4：共享时钟（条件）** | 多运行会话/摘要时减少定时器唤醒 | 可能改变时长文本的相位/刷新秒边界；隐藏恢复需同步最新时间 | 中央调度器成为依赖；当前夹具空闲成本接近 0，没有证据不要做 | 恢复每组件 interval |
| **P5：Host Sodium 桥接** | 进一步削减宿主 CSS `:has` 失效，尤其聊天间距/缺席面板 | 宿主升级导致哈希类/规则变化时适配失配：安全但性能回退；若部分匹配错误会造成间距/模态视觉错乱；与其它 Sodium 插件存在所有权冲突 | 每宿主版本维护适配表 + 等价/生命周期测试；这是高维护桥接层，不是长期架构；上游修复后应删除 | 自动失配跳过/整体停止并写回原文；无需用户配置 |
| **P4：minify / 懒分块** | 可能降低冷求值/传输 | chunk 会引入首次点击等待、失败/重试/取消、旧 revision；minify 影响堆栈与调试 | 构建链/源映射/发布清单复杂；相对当前样式成本收益很小 | 保留未压缩单文件入口 |

### 6.1 跨模块联动与冲突

- **Self-Sodium × Host Sodium：** 先保证插件自身规则不再被 `:has()` 放大；否则宿主改写收益会被掩盖。宿主 Sodium 不得改写插件注入的样式表；插件也不得改写其他主题插件的样式表。
- **工具提示层 × 行折叠/展开：** 行卸载时 tooltip occurrence 必须同步注销；活动 tooltip 的锚点若被移除，应立即消失（与原行为一致），不能因层集中而悬挂。
- **消息折叠 × 滚动条/滚动锚定 × 标题测量：** 折叠批量写可能改变 scroller 尺寸；标题测量同样依赖宽度。批处理必须同任务/同帧内收敛，不得把可见布局变化推到下一帧。
- **Body 状态标记 × 初始样式/主题切换：** `data-dsc-*` 标记若放在 body 上，变化本身会让 body 匹配的规则重算；频率必须限定为用户状态切换（hover/focus/notice/update），绝不能放到 token/滚动帧路径。标记尽量落在实际元素上；只有确实跨 portal 时才用 body。
- **React 局部 memo（若后续做） × 最新动作对象：** 先完成 CSS/DOM/读写治理，再评估 `SidebarChrome → WorkspaceTree` 的残余重渲染；必须稳定所有回调依赖并测试“父级重渲染后立即键盘置顶/归档/拖放使用最新行对象”。不要用只比 ID 的 memo。
- **宿主升级：** 任何对宿主 `:has`/DOM 标记/哈希类的依赖都必须 fail-closed。rc.2 与 rc.3 的结果不能混写；版本门和夹具先对齐。
- **其他插件：** 若用户同时安装 Sodium 开启的 `dsh-claude-style`，其宿主规则改写可能与本插件 P5 重叠；在 P5 落地前必须实现“检测到已有改写/标记则跳过/让出”。本插件 P0～P4 不依赖也未修改对方。

---

## 7. 验收指标、测量协议与门槛

### 7.1 行为/视觉/动画等价门（先于性能门）

1. **CSS 选择器等价：**
   - 对每条改写规则，比较原选择器与替换选择器在同一 DOM 上的匹配集合；覆盖正例、近失配例、空项、隐藏、动态伪类（hover/focus/focus-visible）、disabled、属性增删和节点替换。
   - 特异性元组完全相等；规则声明、顺序、@media、`prefers-reduced-motion` 文本不变。
   - 两页差分：旧 CSS vs 新 CSS，每步比较全部元素的关键计算样式与几何；差异必须为 0。
2. **可见界面与交互：**
   - 明/暗主题、侧栏收起/浮动/停靠/拖拽、搜索、通知、菜单、归档、置顶/排序/拖放、编辑/移除对话框、权限/模型选择器、图片批注、摘要面板、窗口表面（支持版本内）全部既有测试通过。
   - DOM 顺序/类名/文案/ARIA/焦点/选择/滚动位置/键盘 Escape/快捷键不变；只允许内部 `data-dsc-*` 标记且在卸载后清理。
3. **动画：**
   - 对 tooltip、归档提示条、消息折叠、标题滚动、运行 spinner、思考/工具入场、平滑揭示逐项比较 `getAnimations()` 的名称、时长、缓动、延迟、开始相位；在相等动画进度采样计算样式与几何。
   - `prefers-reduced-motion: reduce` 下行为一致；不能为性能改变动画总时长或跳过中间状态。
4. **生命周期：**
   - 反复打开/关闭/切会话/隐藏恢复/卸载 100 次后，插件新增的监听器、观察器、定时器、内联标记、tooltip/portal、DOM 节点计数回到基线；heap snapshot 中 detached 节点不随循环线性增长。
5. **旧宿主/未知宿主：**
   - 版本/选择器不匹配时所有高风险层自动跳过，回到原样式/原路径，不报可见错误，不丢功能。

### 7.2 性能指标与目标

| 层级 | 指标 | 当前诊断基线（rc.3 夹具） | 目标方向 |
|---|---|---|---|
| 用户动作主指标 | click → 首个可见帧、打开/关闭通知、切面板、侧栏开合 | 未在本补充方案完整采样；需按动作级合同补齐 | 与 A/A 噪声分离的稳定改善，且无任何负对照退化 |
| 流式帧 | 帧间隔 P50/P95/P99、>25ms/>50ms 帧数、长任务总时长 | 原样 P95 45 ms、>25ms 56.5 帧（180 次更新） | 接近无插件 CSS 噪声地板（本夹具 P95≈19–20 ms、>25ms≈0） |
| 样式失效 | `RecalcStyleCount`、`RecalcStyleDuration`、失效跟踪中的 BODY/大子树重算 | 3,649.9 ms Style；4 条 body:has 贡献约 64% | 热路径中 body/祖先 `:has` 规则 = 0；样式重算下降 ≥80–90%（诊断上限） |
| 布局同步 | `LayoutCount`、强制同步布局栈、每批读/写次数 | 消息折叠/标题测量逐项交错 | 稳定批次每批 1 次读 + 1 次写；无 O(rows) 强制刷新 |
| DOM/Portal | 换序/重挂时 body childList 记录、tooltip 增删数 | 24 次换序 96 条 body childList、48 删/48 增 | 由 tooltip 引起的 body 直接子节点增删 = 0；tooltip 节点只在 occurrence 真增删时变化 |
| 长会话 | 1k–5k 会话/长历史切换、摘要开关、图片长会话的 Task/长任务/内存 | 小夹具不足以证明长会话整机数值 | 结构计数先达标（O(turns) style→O(1)，能力扫描 token 路径→O(1) 或 HOLD），再以真实长会话 20 对随机样本判定 |
| 空闲/资源 | 1 个运行中会话/摘要/多图长会话的空闲 CPU、heap、observer/listener 数 | 空夹具空闲插件≈原生（Task 20.1 vs 19.4 ms/1.5s） | 不回归；真实空闲有显著成本时才引入共享时钟/预算 |

### 7.3 测量协议

- **二阶段：** 先做小样本（2～3 次）结构计数/失效 trace 定位；正式 GO 用 ≥20 对随机化顺序、A/A 对照、独立页面/进程（冷/热分层），报告中位数、MAD/bootstrap 95% 区间、原始 JSONL 与环境指纹（宿主 ASAR SHA-256、bundle SHA-256、Chrome、Node、locale、viewport、seed）。
- **主指标唯一：** 用户动作的 `click → firstVisibleFrame`（以及流式帧分布）；累计 CDP `TaskDuration/ScriptDuration/RecalcStyleDuration/LayoutDuration` 只作归因，不能单独决定保留一个优化。
- **正负对照都必须测：** 流式短/长消息、面板切换、通知打开/关闭、侧栏开合/拖宽、换序、菜单、输入、滚动、搜索、图片打开、摘要开关；任何负对照稳定退化即阻断该候选。
- **不挑选指标：** 不能从 76 个组合指标中挑最有利的一项；若只有计数下降而无用户可见/脚本收益，记录结果但不引入额外复杂度。

### 7.4 GO / HOLD / REJECT

- **GO：** 等价/动画/生命周期全部通过；主指标改善超过 A/A 噪声且负对照无退化；诊断计数能解释收益来源。
- **HOLD：** 结构计数降低但用户可见指标未分离；或只在特定夹具/采样顺序成立；保留报告，不合并产品复杂度。
- **REJECT：** 任何计算样式、几何、滚动、焦点、ARIA、动画时序、宿主调用或功能差异；立即恢复原路径。

### 7.5 分阶段实施顺序与依赖

| 阶段 | 内容 | 依赖/退出条件 | 复杂度/风险 |
|---|---|---|---|
| P0 | 4 条 `body:has` 改标记/按需规则；修 `host-windows` 条件加载 | 选择器等价 oracle、动画/焦点矩阵；rc.3 与 rc.2 分别验证 | 低～中；最高 ROI |
| P1 | `body.css` 15 条 + `style.css`/`header.css` 热 `:has` 清零；CSS 防回归检查 | P0 完成；每条规则匹配集合/特异性测试 | 中；状态标记契约 |
| P2 | Tooltip 稳定层 | P1 后测残余换序/重挂成本；保留过渡与可访问性测试 | 中；portal/层叠风险 |
| P3 | 消息折叠、标题测量读写批处理；导航同值写保护 | 滚动条/节点所有权回退路径与差分测试 | 中；语义时序风险 |
| P4 | 每轮 style→静态规则；摘要/排序/图片/跟踪器增量；bundle 评估 | 真实长会话样本；摘要 provenance 门禁 | 中～高；缓存/生命周期 |
| P5 | 条件 Host Sodium 桥接 | P0–P4 后 profile 仍显示宿主 CSS 主导；clean-room 与许可评估 | 高；版本适配/跨插件冲突，默认不做 |

---

## 8. 明确不采用的做法

| 做法 | 不采用原因 |
|---|---|
| 全局 patch React scheduler / rAF / setTimeout / MutationObserver | 影响宿主与其他插件；时序、焦点、动画、错误隔离全部外溢；难以归因与回退 |
| 给宿主聊天行做虚拟化/卸载/池化/`content-visibility` | 破坏 React reconciliation、选择/IME/焦点/查找/滚动锚定；超出插件所有权；严格约束不允许界面/行为变化 |
| 删除/缩短/降帧/暂停可见动画，或额外 `will-change`/`contain` 改绘制 | 直接违反约束；本次根因在失效图而非动画本身 |
| 全站 CSS 覆盖/全量 `:has` 自动重写器 | 无法保证每条规则语义、特异性、级联与宿主升级兼容；维护成本高于收益 |
| 用 `:not(*)` 直接中和规则上线 | 诊断手段；会破坏样式与可见功能 |
| 插件设置页新增 Sodium/性能开关 | 改变界面且非必需；本方案优化应默认零可见变化；宿主 Sodium 若做也应自动失配跳过/无 UI |
| 把首个可见内容放进 debounce/节流/空闲队列 | 用延迟掩盖卡顿，改变输入延迟与流式节奏 |
| 靠请求/传输压缩、bundle minify、点击懒加载解决当前卡顿 | 当前主成本是样式/布局/portal 失效；懒加载还会引入首次交互延迟与失败路径 |
| 复制 `dsh-claude-style` 的 Sodium 源码 | 该部分为 PolyForm Shield 1.0.0，与本插件 MIT 许可不同；只借鉴公开机制或 clean-room/上游修复 |
| 依据版本号猜宿主 CSS 并强行套用 rc.2 规则到 rc.3 | 当前 rc.3 无宿主窗口标记；强套会改变界面且可能破坏模态；需独立版本验收 |

---

## 9. 参考与证据索引

### 9.1 本地源码

- 4 条 `body:has`：`src/style.css:355`、`src/style.css:571–572`、`src/style.css:738`、`src/style.css:1878`
- 插件其余 `:has`：`src/body.css`（15 条）、`src/style.css`（其余 42 条）、`src/header.css`（3 条）、`src/host-windows.css`（32 条，版本门控）
- Tooltip portal：`src/client.js:1233–1260`、`src/client.js:2118–2119`
- 标题测量：`src/client.js:1139–1227`
- 消息折叠：`src/body.js:1439–1706`
- 正文平滑/字符定位：`src/body.js:295–317`、`src/body.js:463–1118`
- 每轮 `<style>`：`src/body.js:5–9,52`
- 宿主外部样式标记与 DSH rc.3 样式表：`dsh/node_modules/@deepseek-ai/dsh-client-ui-chat/src/client/chat/ChatView.module.css`（祖先 `:has()` 退化注释与间距规则）、`@deepseek-ai/dsh-client-ui-primitives/src/client/markdown/MarkdownText.module.css` 等
- 既有审计与门禁：`docs/performance-audit-2026-12-12.md`、`docs/performance-extended-audit-2026-12-13.md`、`docs/superpowers/specs/2026-12-11-codex-runtime-performance-governance-design.md`、`docs/superpowers/specs/2026-12-15-codex-local-rendering-design.md`、`docs/superpowers/specs/2026-12-17-codex-local-rendering-root-cause-solution-design.md`

### 9.2 外部参考

- [CaffeineMC Sodium](https://github.com/CaffeineMC/sodium)：Minecraft 渲染优化模组；本文只借鉴其“先重构渲染数据流/批处理/剔除，再谈微优化”的方法，与该项目无关联。
- [Nwflower/dsh-claude-style](https://github.com/Nwflower/dsh-claude-style)：另一 DSH 主题插件；其 Sodium 引擎 ADR D114（静默开关/原位改写）与 D117（缺席组件休眠规则）、D40（观察总线）、D90（行跳过/高度缓存）提供了机制参考；Sodium 引擎源码采用 PolyForm Shield 1.0.0，不能直接复制进 MIT 插件。
- 既有 DSH 客户端包（安装 ASAR 内）的 Tooltip/Markdown/ChatView 源码：用于确认宿主工具提示按可见性挂载、流式发布三 rAF 合批、宿主没有聊天行虚拟化、`ChatView` 自身注释指出祖先 `:has()` 会导致无关后代编辑使历史失效。

### 9.3 本轮诊断记录（临时、未纳入发行包）

- 安装 ASAR：DSH `0.3.0-rc.3`，真实客户端包运行于 Playwright Chrome 158 隔离夹具。
- 流式压力：180 次更新 × 20 字符、约 16 ms 间隔；2 次中位数。
- 交互：panel/sidebar/reorder/menu/inbox，每次新页；2～3 次中位数。
- 关键消融结果见 §0、§2.2、§2.3、§2.4；所有消融都修改了样式匹配语义，只用于归因，不是可发布改动。

---

## 10. 最终建议

**先做 P0 + P1，严格零界面变化，收益最大且绝对可回退。** 这比先做虚拟化、调度器、minify 或宿主 Sodium 都更接近本质原因：浏览器已经为插件提供了强大的选择器匹配引擎，但 4 条 `body:has()` 和一批聊天子树 `:has()` 让它把每次局部 DOM 变化都当成全页依赖变化来处理。把“由浏览器全树试探”改成“由知道状态的 owner 写最窄标记”，再把 tooltip 的 portal 所有权从易变列表行收拢到稳定层，最后把消息折叠/标题测量的读写交错拆开，就能在**不动任何动画、逻辑、功能、界面和样式声明**的前提下，拿掉本次实测中绝大多数样式重算、慢帧和交互卡顿。

宿主 CSS 的 `:has()` 与长会话增量算法是下一层收益；只有在 P0–P4 完成后，用真实 rc.3/rc.2 动作级 trace 证明宿主样式仍是主因时，才值得承担 Host Sodium 和增量缓存的长期维护成本。上游 DSH 直接修复热点 `:has()` 是比长期运行时改写更健康的终局。
