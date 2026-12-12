# Codex 性能审计后续改造设计

- **日期：** 2026-12-13（Asia/Singapore）。原审计日期为 2026-12-12。
- **状态：** 用户确认「总索引 + 四份独立计划」及以下设计边界；本轮仅生成文档，不实施、不自动提交、不安装、不发布。
- **设计输入：** [DSH Codex Style 性能审计与优化方案](../../performance-audit-2026-12-12.md)，以及已实施的 [0.5.17 性能治理规格](2026-12-11-codex-runtime-performance-governance-design.md)。
- **代码基线：** `2b64c3ce0dadd0e9831d21d52c45bc96037f793b` / `@anthony/dsh-codex-style@0.5.17`。生成计划时该 HEAD 未前进。

## 1. 目标与交付结构

把审计中的残余热点转换为可独立审查、独立回退的工作包。交付一份总执行索引和四份独立计划：思考标题生命周期、摘要能力扫描、图片长笔迹、侧栏原生导航。

不重复 0.5.17 已合入的 MutationBus、派生未读数、侧栏行级订阅、共享标题 ResizeObserver、摘要 facts 投影和图片按 key 失效。重点是现有 owner 内部的生命周期、工作量和无关失效，不引入新的全局调度或性能框架。

## 2. Global Constraints（所有计划逐字继承）

- 不修改任何 CSS 文件、CSS 文本、动画 keyframes、transition、时长、缓动或 `prefers-reduced-motion` 行为。
- 不修改可见 DOM 顺序、class、文案、ARIA、焦点顺序、滚动位置或快捷键。
- 不新增 loading、骨架屏、错误提示或任何用户可见状态。
- 不改变宿主动作调用次数、参数、顺序或错误路径。
- 不新增运行时依赖，不修改 DSH、profile、安装包、`engines.dsh` 或 `cordis.patch.yml`。
- 不修改 `useSummaryChanges` 的 Forge live follow、localDiff fallback、关闭/重连/stale-diff 清理语义。
- 保留未知/旧 target 的同引用能力降级检测，不删除、不弱化现有 fallback 回归。
- 保留手绘每次真实 down/move 的点序列、事件显示提交节奏、pointerup 不补采样、pointercancel 丢弃、不增加持久化写入。
- 不实现代码分块、压缩、虚拟化、`content-visibility`、CSSOM 重写或全局 React/timer/rAF/observer patch。
- `lib/client.js` 只能由 `npm run build` 重新生成，禁止手改。
- 浏览器用例必须在安装版 DSH ASAR 环境运行，不得把缺依赖造成的 skip 当作通过。
- 本轮仅生成文档；执行、提交、合并、推送、安装或发布须依据后续用户授权，不能从计划里的命令推定授权。

## 3. 必须修正审计建议的三个口径

### 3.1 摘要：官方 source 稳定 ≠ 可证明当前 target 是官方实现

官方安装包 `dsh-client-ui-chat/src/client/contract/snapshot.ts` 定义 immutable order / identity-stable keyed reader；`dsh-client-ui-conversation/src/client/contract/conversation.ts` 同样约定 Turn data reader 稳定。该依据足以解释官方实现为何不需要每 token 重验 API，但不能自动授予所有第三方 target 同样的信任。

现有 `createSummaryFactsProjector()` 的同引用能力降级回归是明确的兼容性要求（`scripts/test-client.mjs` 搜索 `same-reference capability downgrade`）。公开 `modules.manifest.release.version/commit` 可读，且 `src/client.js:2825` 已使用 release gate；但是 `uiConversation.views.entries()` 的 Definition 只有 `target/toolCallFocus/create/isActive`，没有 owner/provenance/capability 字段。宿主 release 等于 rc.5 不证明当前 `chat` Definition 由官方包提供。

**结论：**本轮摘要计划可执行交付是可重复计数、fallback/rebind 合同测试和 decision record；在找到公开的 provider 能力证明，或用户另行确认缩小兼容范围前，生产 fast path 是 **HOLD**。不能先在产品中放仅测试能启用的 option，不能删除同引用降级回归，也不能把未知 target 一次 duck typing 成功视为永久可信。阶段性被阻挡不是失败地改写为「已完成优化」。

仅在公开合同门禁解除后的新设计中，已订阅 projector 的同结构 root publication 路径才可把 O(1) 作为目标；`order`/`turnOrder` 变化后的现有 reconcile 仍会遍历，不能写成已实现 O(delta)。根因自检确认，当前安装宿主对部分 live chunk 采用跨三次 rAF 合批，另有 none/immediate 分类，不是每 token 必定 root publish；摘要 facts 仅在当前面板内容打开/有 display 时订阅。合成200次 root workload不代表实际流频率，关闭面板后的宿主 target projection也不等于摘要 listener常驻。见 [根因自检报告](../plans/2026-12-13-codex-performance-plan-self-check.md)。

### 3.2 图片：RAF 合帧不自动保证线性，也不满足零事件时序变化

当前 `endMarkupPointer()` 不读 pointerup event；最终 mark 只包含 down + move 事件点。`onPointerCancel` 清 pointer/drawing，不保存。关闭/切图/卸载不能新增笔迹提交。这些是要保留的行为，而不是借优化机会修正的产品语义。

主方案不引入 RAF。优先移除每 move 的 points.slice 和重复坐标 map：gesture buffer 唯一写入点，React state 保存不可变描述符（点数/坐标字符串快照而非共享可变数组）；完成时只复制原drawingRef.current snapshot的固定前缀，形成原mark schema，不能将pending move额外提交。活动坐标串按私有append-only buffer+base dimensions增量缓存，变尺寸失效重建。公开mark/points允许原地更新，静态stroke缓存HOLD，不以identity假定不可变。

即使 JS 不再逐事件遍历历史点，React 比较字符串、字符串 flatten/DOM `points` 解析、SVG tessellation/paint 仍可能与整笔长度有关。只承诺可计数的 JS 历史点复制/坐标格式化下降，不宣称整个绘制管线 O(P) 或固定 FPS 收益。若实现需要 RAF、路径分段、Canvas 或 DOM 结构变化才能进一步提速，停止并另开设计。

### 3.3 导航：nav 外 mutation 也可能改变 anchor 位置

当前 ResizeObserver 只观察 `target.current` 的尺寸，不观察位置。sidebar 上方内容增高会让 anchor 的 top 改变，但其 width/height 不变；因此「nav 外 mutation 一律忽略」会破坏现有定位。

本轮可执行路线是先量化、把结构/geometry依赖写成回归；未来只可跳过 **能证明布局与导航语义都不受影响的类别**。曾考虑nav外`aria-label`变更，但本项目已有部分`[aria-label]`与`attr(aria-label)`样式，宿主及其他扩展也可能依赖它，不能把该属性一概视为布局无关。本轮没有可直接启用的安全过滤类别，生产过滤HOLD。对characterData、childList、未知记录、无法分类节点、nav replacement和位置变化保持原schedule，不添加新observer，不重构整段sync。

若不能证明该类别无 geometry 影响，保留原实现，仅提交测试/测量和 HOLD 记录。低证据热点不得默认进行全局改动。

## 4. 模块边界

| 工作包 | 所有者 | 生产可改范围 | 独立交付 |
|---|---|---|---|
| 共用执行流程 | 总索引 | 不改生产文件 | 环境预检、基准 runner、证据格式、集成验证 |
| A 思考标题 | `mountBodyThinkingHeader` | `src/body.js` 该函数 | element-removal 批次清理 detached Set，token 不全扫 |
| B 摘要 | `createSummaryFactsProjector` | 门禁通过前不改生产实现 | 5k/300 workload、降级/rebind 回归、合同决策；可信 gate 另批 |
| C 长笔迹 | `ImageAnnotationViewer` | `src/image-annotations.js` 的 stroke gesture/serialization | 同事件语义去重复点复制与序列化、尺寸失效；静态缓存HOLD |
| D 导航 | `useNativeExtensionNavigation` | 量化/等价门禁通过后仅 record 分类 | 真实组件定位/替换/cleanup 回归、最小安全过滤或 HOLD |

测试尽量利用现有 `loadClientExports()`、`clientComponentFixture()`、图片 Mini React 和 installed ASAR 夹具，不在生产暴露 debug getter，不在 Node 全局打长期 prototype patch。测试 instrumentation 只在 VM 或夹具作用域、用 `finally` 恢复。

## 5. 二、三阶影响与控制

- **及时清理强 Set：**恢复 detached ARIA 可能生成新的 mutation，但 idempotent `forget` 在下一轮无 entry 可处理；只在有 Element removal 批次触发，不让 token 文字更新扫描全 Set。DOM 同批 move/reparent 后仍 connected 的 header 保留装饰。
- **摘要信任缓存：**CPU 收益以稳定 source 合同为前提；错误信任会生成长期 stale facts，破坏交付物/附件来源。没有 provider 证据就 HOLD，避免引入长期维护的私有签名白名单。
- **增量 stroke 字符串：**CPU换内存。只缓存私有append-only gesture buffer，采用viewer scoped WeakMap、按尺寸覆盖单entry，不建全局强key cache；gesture buffer不进入React state/undo schema，公开marks可变性保持原样、静态缓存HOLD。
- **导航过滤：**失效分类错误会造成图标位置漂移，用户通过 hover/focus 看见异常；保留所有布局可能受影响记录和 resize 链路，纳入 position-only shift 测试。
- **基础设施：**只增加开发/测试脚本，不写线上日志、不发网络遥测、不缓存用户对话内容；报告的计时是诊断而非绝对 CI 毫秒断言。

## 6. 成功标准与审批

1. A/C产品变更须有先红后绿的机制回归；B/D只做特征/合同测试，当前基线应直接通过，不虚构RED。原行为测试继续通过，不能调整旧断言掩盖差异。
2. detached entry 在一个 observer delivery 后清除；token-only 批次无全登记遍历。
3. 长笔迹 down/move points、SVG 字符串、最终 mark、撤销重做和导出绘制指令相等；仅对已计数 JS 成本给出改进结论。
4. 摘要及导航门禁不满足时清楚标记 HOLD，其他独立工作包可继续；不得假称全目标已实施。
5. 集成验收必须跑新鲜 `npm run build`、配置真实 ASAR 的全量 `npm test`、CSS/locale/manifest 差异审计和 lifecycle 检查。原审计 698/698 是历史依据，不替代新增计划执行后的结果。
6. 每项性能工作量使用确定性断言；计时至少五次记录 median/p95/max、场景规模和运行环境，不以固定机器毫秒数卡 CI。

## 7. 计划入口

见 [总索引与共用执行流程](../plans/2026-12-13-codex-performance-followup-index.md)。四个模块单独开 reviewer gate 和回退点；产品执行不包含在本次文档授权中。
