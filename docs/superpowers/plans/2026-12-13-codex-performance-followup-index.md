# Codex 性能审计后续改造总索引 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 0.5.17 性能审计中的四个残余热点按独立模块执行、审查和回退，在不改变用户体验与兼容承诺的前提下减少可证明的无效工作。

**Architecture:** 复用现有 MutationBus、facts projector、图片 Viewer 和原生导航 owner，不创建全局性能中间层。共用一个仅开发期的重复测量 runner；每模块有独立规格约束、TDD 和证据记录；摘要/导航的安全依据不足时停在 HOLD，不以放宽合同换取指标。

**Tech Stack:** Node.js ≥20（本机 v24.19.0）、React/Cordis 客户端工厂、MutationObserver/ResizeObserver、Node `node:test`/VM、现有 Playwright + Chrome + DSH ASAR。

## Global Constraints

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

---

## 1. 文档入口与状态

设计：[性能审计后续改造设计](../specs/2026-12-13-codex-performance-followup-design.md)。输入审计：[2026-12-12 性能审计](../../performance-audit-2026-12-12.md)。新计划日期为 2026-12-13，不改写原审计日期。

| 顺序 | 子计划 | 起始状态 | 生产变更门禁 | 独立验收 |
|---|---|---|---|---|
| A | [思考标题生命周期](2026-12-13-codex-thinking-header-lifecycle.md) | 可执行（仍需执行授权） | detached 复现红，token 不遍历集合 | 无 detached 登记；无新增 observer；ARIA 恢复 |
| B | [摘要能力扫描](2026-12-13-codex-summary-capability-scan.md) | 测量/合同测试可执行；产品快路 HOLD | 缺公开 provider provenance/capability | 保留同引用降级；量化 O(N+T)，出门禁结论 |
| C | [图片长笔迹](2026-12-13-codex-image-stroke-work.md) | 可执行（仍需执行授权） | 每事件语义与完整点保真 | 无每 move 全量 slice/map；cancel/up/undo/export 相同 |
| D | [侧栏导航观察范围](2026-12-13-codex-native-nav-observation.md) | 测量/合同测试可执行；过滤 HOLD | nav 外变化可引起纯位置移动，需真实证据 | anchor 定位/替换/cleanup 保持；测量记录 |

审计中的优先级是收益/影响排序，不等于执行顺序。A 风险低先做；B 若 HOLD 不阻挡 C。D 不为凑齐“四项完成”而必须修改产品。

**已完成的旧优化不在本次任务内：**MutationBus、通知惰性未读、侧栏状态隔离/共享 ResizeObserver、facts 投影、图片按 key 失效。**不纳入本次执行：**Sodium/CSSOM、minify、分块、Worker、主 Chat 虚拟化。

## 2. 文件结构与 ownership

| 文件 | 责任 | 修改策略 |
|---|---|---|
| `src/body.js` | 正文装饰及观察 | A 只改 `mountBodyThinkingHeader` |
| `src/session-summary.js` | facts projector/摘要 UI | B 的门禁通过前不改 |
| `src/image-annotations.js` | 图片编辑事件/纯函数 | C 只改 stroke buffer/serialization，不改 schema |
| `src/chrome.js` | 导航 owner | D 的门禁通过前不改 |
| `scripts/test-client.mjs` | VM 导出/真实 React 小夹具 | A/B/D 顺序编辑，避免并行写同文件 |
| `scripts/test-image-annotations.mjs` | Mini React/画笔/导出回归 | C 专属 |
| `scripts/test-body-reasoning.mjs` | installed Host 正文回归 | A 验证，不大规模搬夹具 |
| `scripts/bench-runtime-performance.mjs` | 重复运行各模块 `[dsc-perf]` workload | 总索引 Task 1 新建，仅开发工具 |
| `scripts/test-runtime-benchmark.mjs` | runner 统计纯函数测试 | 总索引 Task 1 新建 |
| `lib/client.js` | build 产物 | 所有生产改动后重新 build；集成者唯一 owner |
| `docs/superpowers/plans/2026-12-13-codex-performance-followup-evidence.md` | 执行期间登记真实证据 | 执行时创建，不预填通过结果 |

不把测试 helper 导出为产品 API；不把 diagnostics 打进产品 bundle；开发脚本不列入 npm `files`。

## 3. Task 0：执行隔离与基线（执行授权后）

**Files:** Read `package.json`、`.gitignore`、本套规格/计划；不改产品。

**Interfaces:** Consumes 用户执行授权与本机测试依赖；Produces 独立 worktree、实际 BASE 和 baseline 日志。

- [ ] **Step 1：用 `using-git-worktrees` 建隔离工作区。**本轮只生成文档，没有创建 worktree。原仓库内 `docs/performance-audit-2026-12-12.md` 在本次规划前已未跟踪，不能删除或替换。按用户确认把审计/本套文档提交到 docs 分支后再创建 worktree，或在不提交时显式拷贝文档到新 worktree；不要误以为未提交文件会跟随 `git worktree add`。不使用 `git reset --hard`/`git clean`。

- [ ] **Step 2：记录真实起点与文件差异。**从真实 repo 根执行；外层 `D:\code\ai\dsh-codex-style` 不是 Git。

```bash
pwd
git status --short --branch
git rev-parse HEAD
git log -5 --oneline
node --version
npm --version
```

预期起点的产品树对应 `2b64c3c`、0.5.17；若 HEAD 前进先 diff 本计划涉及函数和测试，更新 anchors/证据，不盲套代码。不修改 `engines.dsh: "*"`。

- [ ] **Step 3：设置完整测试环境（Git Bash）。**所有变量在同一 shell 或每个独立 shell 重设；PowerShell 不得照抄 `export`。

```bash
export DSH_ASAR='D:\Program Files\DeepSeekHarness\resources\app.asar'
export DSC_PLAYWRIGHT_PATH='D:\Develop\playwright-mcp\node_modules\playwright'
export CODEX_PLAYWRIGHT_MODULE="$DSC_PLAYWRIGHT_PATH"
export DSH_BROWSER_EXECUTABLE='C:\Program Files\Google\Chrome\Application\chrome.exe'
export DSC_BROWSER_CHANNEL=chrome
node --input-type=module -e 'import fs from "node:fs"; import {createRequire} from "node:module"; const r=createRequire(process.cwd()+"/package.json"); for(const k of ["DSH_ASAR","DSH_BROWSER_EXECUTABLE"]){if(!fs.existsSync(process.env[k]||""))throw Error(k+" missing");} r(process.env.DSC_PLAYWRIGHT_PATH); console.log("fixture prerequisites available")'
```

`CODEX_PLAYWRIGHT_MODULE` 必须同设：`test-body-reasoning.mjs` 与部分旧夹具不读取 `DSC_PLAYWRIGHT_PATH`。路径失效时报告具体依赖，不安装替代版本，不动全局 profile。

- [ ] **Step 4：build + fresh 全量 baseline。**日志落忽略目录；检查 exit code 并读取末尾，不隐藏 pipe 失败。

```bash
set -euo pipefail
mkdir -p .investigation/perf-followup
npm run build
npm test 2>&1 | tee .investigation/perf-followup/baseline-suite.log
git diff --check
git diff --stat
```

原审计在 2026-12-12 跑 698 pass/0 fail/0 skip，368.0 s；它只是参考。此轮实际计数必须另记，预期 0 fail/0 skipped。未配置 Host 的 438 pass/251 skipped 不算 gate 通过。

## 4. Task 1：只开发期的可复跑计数/计时 runner

**Files:** Create `scripts/bench-runtime-performance.mjs`、`scripts/test-runtime-benchmark.mjs`。不改 `package.json`；用显式 Node 命令运行。

**Interfaces:**
- Consumes 各子计划 workload 的 `t.diagnostic('[dsc-perf] '+JSON.stringify({case, elapsedMs, counts}))`；case 为 `body/summary/strokes/nav`。
- Produces `summarize(values: number[]) -> {samples, median, p95, max}` 和 CLI `node scripts/bench-runtime-performance.mjs <case> <output.json>`；每 case 五次，拒绝失败/跳过/无数据，不覆盖 baseline 到 candidate 同一路径。

- [ ] **Step 1：先写统计函数失败测试。**完整新建 `scripts/test-runtime-benchmark.mjs`：

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from './bench-runtime-performance.mjs';

test('runtime benchmark summary uses median and nearest-rank p95', () => {
  assert.deepEqual(summarize([9, 1, 5, 3, 7]),
    { samples: 5, median: 5, p95: 9, max: 9 });
  assert.deepEqual(summarize([4, 1, 3, 2]),
    { samples: 4, median: 2.5, p95: 4, max: 4 });
  assert.deepEqual(summarize(Array.from({ length: 20 }, (_, i) => i + 1)),
    { samples: 20, median: 10.5, p95: 19, max: 20 });
  assert.throws(() => summarize([]), /finite samples/);
  assert.throws(() => summarize([NaN]), /finite samples/);
  assert.throws(() => summarize([Infinity]), /finite samples/);
});
```

- [ ] **Step 2：运行看红。**

```bash
node --test scripts/test-runtime-benchmark.mjs
```

预期 `ERR_MODULE_NOT_FOUND`；确认失败原因来自新 runner 缺失，不是其他依赖。

- [ ] **Step 3：写最小完整 runner。**

```js
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function summarize(values) {
  if (!values.length || values.some(v => !Number.isFinite(v))) {
    throw new Error('finite samples required');
  }
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const median = n % 2 ? sorted[(n - 1) / 2] :
    (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  return { samples: n, median, p95: sorted[Math.ceil(n * 0.95) - 1], max: sorted[n - 1] };
}

const workloads = {
  body: ['scripts/test-client.mjs', 'thinking header workload records lifecycle cost'],
  summary: ['scripts/test-client.mjs', 'summary capability workload records root scan cost'],
  strokes: ['scripts/test-image-annotations.mjs', 'stroke workload records point processing cost'],
  nav: ['scripts/test-client.mjs', 'native nav workload records external mutations']
};

function main() {
  const [name, out] = process.argv.slice(2);
  if (!workloads[name] || !out) throw new Error('usage: node scripts/bench-runtime-performance.mjs <body|summary|strokes|nav> <new-output.json>');
  const [file, pattern] = workloads[name];
  const trials = [];
  for (let i = 0; i < 5; i++) {
    const result = spawnSync(process.execPath,
      ['--test', '--test-reporter=tap', '--test-name-pattern=' + pattern, file],
      { cwd: process.cwd(), env: process.env, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    const text = (result.stdout || '') + '\n' + (result.stderr || '');
    const skip = Number(text.match(/^# skipped (\d+)$/m)?.[1] ?? -1);
    const passed = Number(text.match(/^# pass (\d+)$/m)?.[1] ?? 0);
    if (result.error || result.status !== 0 || passed < 1 || skip !== 0) {
      throw new Error('workload failed, unmatched, or skipped:\n' + text);
    }
    const rows = [...text.matchAll(/\[dsc-perf\]\s+(\{[^\n]*\})/g)]
      .map(match => JSON.parse(match[1])).filter(row => row.case === name);
    if (rows.length !== 1 || !Number.isFinite(rows[0].elapsedMs)) {
      throw new Error('expected exactly one finite diagnostic for ' + name + '\n' + text);
    }
    trials.push(rows[0]);
  }
  const git = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' });
  if (git.status !== 0) throw new Error('record real Git revision before benchmarking');
  const bundle = readFileSync('lib/client.js');
  const report = {
    case: name, capturedAt: new Date().toISOString(), node: process.version,
    revision: git.stdout.trim(), asar: process.env.DSH_ASAR || null,
    browser: process.env.DSH_BROWSER_EXECUTABLE || null,
    bundleSha256: createHash('sha256').update(bundle).digest('hex'),
    trials, elapsedMs: summarize(trials.map(row => row.elapsedMs))
  };
  writeFileSync(resolve(out), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify(report, null, 2));
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
```

runner 的 elapsed 是各 workload 内测量范围，**不是整个子进程/套件启动时间**。同一 case 两次必须使用相同规模、CPU/Chrome/ASAR；从报告看 counts 而非仅看耗时。Workload 测试尚未按子计划加入时，runner 明确报 unmatched，不伪造 baseline。

- [ ] **Step 4：统计测试绿，并在对应子计划加入 workload 后测量。**

```bash
node --test scripts/test-runtime-benchmark.mjs
node scripts/bench-runtime-performance.mjs body .investigation/perf-followup/body-before.json
```

第二命令须在 A Task 1 workload 合入后、生产修复前执行。其他 case 同理，在各自 instrumentation 测试加入后、改产品前执行。输出文件已存在则 `EEXIST`，换新结果名，不删除旧证据。

- [ ] **Step 5：审查后提交工具。**只有执行授权包含提交时才运行：

```bash
git add scripts/bench-runtime-performance.mjs scripts/test-runtime-benchmark.mjs
git commit -m "test: add runtime performance workload runner"
```

## 5. 调度与审查

- 共用工具先完成；A/B/D 争用 `test-client.mjs`，应串行编辑或单独 worktree 后由集成者处理。
- C 的 source/test 独立，可与只读 B 取证并行；任何阶段都不能多 worker 同时生成 `lib/client.js`。
- 每 task 交付：实际 diff、红测失败原因、绿测数量/skip、机理计数、风险/局限。子代理工作完成仍需 lead 审 diff 和独立验证。
- spec reviewer 检查不变约束；quality reviewer 检查算法、可读性、生命周期与缓存边界。两者均通过才进入下一 task。
- 共用文件冲突不靠取一边解决；先集成 source/test，再由集成者 build。

## 6. Task 2：集成验收与证据归档

**Files:** Create 执行证据 `docs/superpowers/plans/2026-12-13-codex-performance-followup-evidence.md`；Read 所有变化；`lib/client.js` build 生成。

**Interfaces:** Consumes 四子计划结果（PASS/HOLD/REVERT）、runner JSON、实际 BASE；Produces 可复核的最终状态，不包含安装/发布。

- [ ] **Step 1：一次集成 build + 新鲜全量回归。**先在 shell 重设 Task 0 的全部环境。

```bash
set -euo pipefail
npm run build
npm test 2>&1 | tee .investigation/perf-followup/final-suite.log
node --test scripts/test-runtime-benchmark.mjs
git diff --check
```

预期 0 fail/0 skipped，新增用例后总数不再固定 698。若 skip、失败或环境变化，记录实际结果，不沿用旧通过数字。

- [ ] **Step 2：集成版本重新测量，保持 workload 内容相同。**各子计划已经创建 `*-after.json`；此处使用独立的 `*-integrated.json`，避免 runner 的 `{flag:'wx'}` 正确拒绝覆盖而中断集成。若再次执行，先确定新的运行目录并记录它，不删除或覆盖旧证据。

```bash
set -euo pipefail
node scripts/bench-runtime-performance.mjs body .investigation/perf-followup/body-integrated.json
node scripts/bench-runtime-performance.mjs summary .investigation/perf-followup/summary-integrated.json
node scripts/bench-runtime-performance.mjs strokes .investigation/perf-followup/strokes-integrated.json
node scripts/bench-runtime-performance.mjs nav .investigation/perf-followup/nav-integrated.json
```

将原 before、子模块 after 和本次 integrated 分列，分别记录 revision/bundle hash。B/D HOLD 时 counts 应仍与 before 一致，明确是诊断/合同交付，不声称性能下降。A/C 的确定性预算才是改进 gate；五次 elapsed 用作诊断，噪声或 SVG 浏览器成本不作固定收益保证。

- [ ] **Step 3：检查禁改范围。**把 `BASE` 设为执行证据中记录的真实起点，不用未设变量拼路径；这些命令只读。

```bash
BASE=2b64c3ce0dadd0e9831d21d52c45bc96037f793b
git diff "$BASE" -- 'src/*.css' 'assets/*.css' locale/ package.json cordis.patch.yml
git diff --name-only "$BASE"
git status --short --branch
```

CSS/locale/manifest 差异必须为空；若共用工具只显式运行、不进 npm script，package.json 也不需改。确认无 profile、Host 或安装文件变更。不声称整个 UI 通过只因为 CSS diff 空；仍需原浏览器回归与新增事件对照。

- [ ] **Step 4：写实际证据，不填预期当结果。**文件用以下栏目，执行者从命令输出拷贝真实数据：

```markdown
# Codex 性能后续执行证据
## 基线与环境
记录 BASE、候选 HEAD、Node、Chrome、ASAR版本/哈希和命令。
## 工作包结果
A/B/C/D分别记录 PASS/HOLD/REVERT，链接提交及精确门禁结论。
## 红绿测试
逐task记录红测错误、绿测pass/fail/skip与原始日志位置。
## 性能比较
附五次原始JSON、确定性counts与elapsed统计，不外推生产FPS。
## 不变约束
附CSS/locale/manifest diff及DOM/ARIA/焦点/滚动/Hostcall回归结果。
## 回退与未决条件
逐工作包列独立回退提交；B/D的HOLD依据及解锁所需公开证据。
```

这些是栏目的写作要求，不是已完成结果；文件只在执行时建立。

- [ ] **Step 5：最终人工审查与交接。**不自动 bump 版本、不发 npm、不安装、不合并。取得用户集成授权后才用 `finishing-a-development-branch` 决定 merge/PR/保留分支。若需要回退，用已确认的 task commit 做 `git revert <精确提交>`，逐项检查 diff 和重测，不执行通配回退、不删除用户文件。

## 7. 计划编写验证与执行状态

本套文件是计划，不是实现证据。生成阶段已核对链接、代码片段语法、约束覆盖、no-placeholder 和旧回归冲突；没有把未来 snippets 写进 source，也没有将前次698/698算成本次新变更通过。

初次生成阶段只做了部分内存验证。随后按用户「自检计划并查找根因」授权，追加了只读产品的根因复核，见 [四模块依据与根因自检报告](2026-12-13-codex-performance-plan-self-check.md)：A 真实 bus + fake observer 的原实现/计划回调内存对照；B root 与 node-only 配对及安装宿主发布链；C 原30项 + 计划6项在内存候选中通过，并对照 pending snapshot；D 原文三个新测试在安装 ASAR + Chrome 夹具中 3 pass/0 fail/0 skip，另测量真实 MO/RO/RAF 因果。共用 runner 原文亦在隔离的合成子进程夹具验证，发现并修正 after 证据路径碰撞与 shell fail-fast 缺口。

这些是诊断和计划可执行性证据：没有把候选写入产品、没有 build、没有新鲜全量集成回归，不能把内存 RED/GREEN 称为产品修复完成。正式执行仍需 Task 0 授权与各步骤验收；B/D 产品 HOLD 未解除。

执行前必须读各子计划的 HOLD/STOP 条款。整体完成的合法结论可以是「A/C 交付；B/D诊断和合同测试交付，产品优化 HOLD」，不能因为目标写了四模块就隐瞒两个门禁。
