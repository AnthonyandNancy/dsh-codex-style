# 原生导航观察器过滤决策

日期：2026-12-13。当前状态：HOLD，src/chrome.js生产实现保持原样。

已量化whole-sidebar mutation可触发nav全量查询/anchor测量/四定位变量写入，burst已有RAF合帧。外部文字变化可能只改变anchor位置而不改尺寸；现target-only ResizeObserver不能作为替代信号。

未知记录、childList、characterData和未知样式对aria-label的依赖均不能一概忽略。没有具体scope的geometry-inert证明前，不启用nav外过滤、不新增observer、不拆sync为第二套真相。

本次交付为测量和位置/cleanup合同，不声称生产sync降低。未来若要解锁，须说明：被过滤的精确record类别及DOM scope、当前Host/插件样式依赖、nav替换与位置变化兜底，以及相同真实长侧栏负载的script/style/layout trace前后证据；另行审核再产生TDD修改计划。

## 实测证据与来源

- D1：[报告](../../../.investigation/perf-followup/sdd/task-D1-report.md)、[独立审查](../../../.investigation/perf-followup/sdd/review-D1.md)、[before 五次 JSON](../../../.investigation/perf-followup/nav-before.json)。D2：[报告及支持审计](../../../.investigation/perf-followup/sdd/task-D2-report.md)、[独立审查](../../../.investigation/perf-followup/sdd/review-D2.md)；既有实际结果为 native nav 3 pass / 0 fail / 0 skip，navigation/sidebar 89/0/0，client 回归 5/0/0，不是本决策重新执行的套件。
- D3：[after 五次 JSON](../../../.investigation/perf-followup/nav-after.json)、[运行输出](../../../.investigation/perf-followup/sdd/task-D3-after.log)、[逐次 counts 比对](../../../.investigation/perf-followup/sdd/task-D3-counts.log)。执行 `node scripts/bench-runtime-performance.mjs nav .investigation/perf-followup/nav-after.json` 成功；runner 五次分别启动真实 Chrome workload，拒绝失败、skip、无匹配或非唯一诊断。每次选中 1 个用例，总计 5 pass / 0 fail / 0 skip。

Counts 顺序为 `(syncs, geometryReads, styleWrites)`；每次使用 burst1000 与 per-frame30：

| Trial | Before burst | After burst | Before per-frame | After per-frame |
|---|---|---|---|---|
| 1 | (1,1,4) | (1,1,4) | (15,15,60) | (15,15,60) |
| 2 | (1,1,4) | (1,1,4) | (15,15,60) | (15,15,60) |
| 3 | (1,1,4) | (1,1,4) | (15,15,60) | (15,15,60) |
| 4 | (1,1,4) | (1,1,4) | (15,15,60) | (15,15,60) |
| 5 | (1,1,4) | (1,1,4) | (15,15,60) | (15,15,60) |

Before 记录 revision `e21d19e73c257ccf487908153c6d521e9d92bc53`（D1 测量先于测试提交，未提交测试随后成为 `0006d1a575996a7fb00aa18ba07bd8077659f1f5`）；after 记录 revision `1b3d0e0895f71d012c43287691992588a98ec761`，capturedAt `2026-12-12T21:41:39.292Z`，Node `v24.19.0`。两份 JSON 的 bundle SHA-256 均为 `147aacd9c0641b60750317242dfed0703d3f33f7372a54799564524ee8bdb5c6`。安装版 ASAR 为 `D:/Program Files/DeepSeekHarness/resources/app.asar`，浏览器为 `C:/Program Files/Google/Chrome/Application/chrome.exe`；Playwright 来自 `D:/Develop/playwright-mcp/node_modules/playwright`。

`git diff --exit-code 2b64c3ce0dadd0e9831d21d52c45bc96037f793b -- src/chrome.js` 与 `git diff --exit-code -- src/chrome.js` 均为空、exit 0；`git diff --check` 成功。生产基线和工作区的 chrome 实现都未改动，无默认过滤器。

## 支持合同与证据边界

- [现有 hook](../../../src/chrome.js#L113) 在 whole-sidebar subtree 观察 childList、characterData 和 aria-label，以单个 pending RAF 合帧；sync 重新查询 panellist、按标签/索引及歧义 fallback 匹配、重绑新 nav，再测 anchor 并写四变量。aria-label 同时参与身份/标题，不可用未知 Host 或插件样式假设来删除依赖。
- [实际插件规则](../../../src/style.css#L586) 将 nav 固定定位并使用四变量，控制 hidden/entry/row/label/glyph；现有 [fixture](../../../scripts/test-client.mjs#L9632) 只载入安装版 Host/vendor CSS 与真实内建 hook，不载入插件 CSS。此处样式阅读不是当前所有 Host/第三方样式 scope 的 geometry-inert 证明，也不是产品像素等价验证。
- D2 位置合同：外部文字换行可令 anchor 尺寸相同但 top 改变，nav top 跟随至 0.01px 内，焦点与滚动保留。目标 ResizeObserver 不足以替代这种位置变化信号。
- D2 cleanup 合同：排队 RAF 后卸载，恢复原 fixture 节点八个属性及四变量值/priority；排除恢复写入后，后续三帧计数全零。仅覆盖原始 fixture 节点，非所有动态节点的完整生命周期证明。
- aria-label rename、panellist 增删/整 nav 替换、resize/rail 展开折叠、同名面板/pin-unpin、disabled 转换仍按 D2 支持审计区分源代码阅读与既有回归；没有专门新增所有场景的 live-hook 自动化。现有 adapter 替换回归不能冒充动态 nav 替换浏览器合同。
- fixture 计数只包装特定 host query、anchor rect、nav style 对象；oracle 绕开计数，不 patch 全局/prototype/observer。单 nav 稳定结构的比例不是所有生产 DOM 的固定工作量；30 次逐帧更新不等于 30 次 sync。
- before/after combined elapsed 中位数分别为 `599.8999999985099` / `599.9000000059605` ms，p95/max 为 `600.0999999940395` / `600.0000000149012` ms。它们包含真实 RAF 等待，仅是 wall time，不是 script/style/layout CPU、FPS、产品延迟或性能收益证据；没有真实长侧栏 trace 前后对比。

结论：D 合同/诊断 PASS；生产优化 HOLD。后续须先满足上文解锁条件并另行审核，不以本次 counts 或 wall time 授权过滤。
