# Codex 性能后续执行证据

## 执行授权与范围

2026-12-13（Asia/Singapore），用户明确选择：

- 在当前目录从现有分支新建并切换分支，不创建额外 worktree。
- 先执行已有详细计划：A/C 产品修改，B/D 测量、合同测试及 HOLD 决策。
- 允许本地分项提交；不合并、不推送、不安装、不发布、不改版本。
- E1–E4 尚未形成详细设计，不在本次实施；代码分块、压缩、共享缓存等仍不实施。

规格、各子计划中“本轮仅生成文档/实施须后续授权”是编写阶段的历史状态，本次明确执行授权取代该过程状态，不解除任何技术 HOLD 或不变约束。

入口：[执行总索引](2026-12-13-codex-performance-followup-index.md)。

## 基线与环境

- 产品 BASE：`2b64c3ce0dadd0e9831d21d52c45bc96037f793b`，原分支 `main`，v0.5.17。
- 实施分支：`codex-performance-followup`，当前仓库目录不变。
- 文档保存提交：`86f8908`（九份此前未跟踪的审计/规格/计划文档；原审计仅去掉一个末尾多余空行以通过 `git diff --check`；无产品改动）。
- Node：v24.19.0；npm：11.17.0；现有依赖可用，未运行 install。
- ASAR：`D:\Program Files\DeepSeekHarness\resources\app.asar`，209,083,007 bytes；SHA256 `83056cd15d2bd3d42c076362dfb07d2c4b920d579f1c374680dd34bbf2a2877d`。
- Chrome：`C:\Program Files\Google\Chrome\Application\chrome.exe`。
- Playwright：`D:\Develop\playwright-mcp\node_modules\playwright`。
- 基线 `lib/client.js` SHA256：`789f8af9e97b9e726c399fe35596d3d6df125f3a04ff348261929c44c21754fd`。
- 每次独立 shell 设置全部 ASAR/Playwright/Chrome 变量，包含 `CODEX_PLAYWRIGHT_MODULE`；本地可 source `.investigation/perf-followup/env.sh`。
- 本轮证据目录：`.investigation/perf-followup/`；任务 brief/report/逐项独立审查和持久 ledger 位于其 `sdd/` 子目录，不打包进产品。

### 基线命令与状态

```bash
set -euo pipefail
source .investigation/perf-followup/env.sh
npm run build
npm test
```

build 已完成且生成 bundle 与 BASE 一致；fresh 全量 baseline **698 pass / 0 fail / 0 skip**，381,436.4123ms（约381.4s）。实际日志：`baseline-build.log`、`baseline-suite.log`。npm 输出已有用户配置 `unsafe-perm`、`es5-ext`、`config` 的警告，未为消除警告改动 npmrc/profile；测试进程退出与 pass/fail/skip 另行记录。

## 工作包结果

| 工作包 | 当前状态 | 产品变更 | 验收/独立审查 |
|---|---|---|---|
| 共用 runner | 未开始 | 无 | 待 TDD 和独立审查 |
| A 思考标题 | 未开始 | 仅允许 lifecycle owner | 待红绿、工作量与真实宿主回归 |
| B 摘要 | 未开始 | fast path HOLD，source 必须不变 | 待测量/合同/公开证据决策 |
| C 长笔迹 | 未开始 | 仅活动 gesture/helper | 待红绿、快照/取消/导出与集成 |
| D 原生导航 | 未开始 | 过滤 HOLD，source 必须不变 | 待浏览器工作量/位置/清理合同 |

## 红绿测试

待各任务执行后记录真实命令、预期红原因、绿测 pass/fail/skip、对应日志与提交；不预填计划中的期望值为实际结果。

## 性能比较

待 before/after/integrated 五次原始 JSON；分别记录 revision、bundle hash、规模、确定性 counts 及 elapsed median/p95/max。计时仅对应 workload 定义，不外推生产 CPU/FPS 或整体提速百分比。B/D 的 HOLD 意味产品成本未优化，不能以自然波动宣称收益。

## 不变约束

待集成后核查 CSS、locale、manifest、Host/profile 无改动；生成 bundle 仅通过 build；记录 DOM/ARIA/焦点/滚动/Hostcall 既有回归。CSS diff 为空本身不是视觉等价证明。

## 回退与未决条件

待记录实际 task commits 与独立回退点；不执行自动 revert 或任何破坏性清理。B/D 技术 HOLD 不因本次执行授权而解除。真实生产 profile/heap/trace 采样不在本次范围。
