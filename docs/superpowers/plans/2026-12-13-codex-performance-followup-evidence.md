# Codex 性能后续执行证据

## 执行结论与授权范围

2026-12-13（Asia/Singapore），按用户授权在当前目录从 `main` / 产品 BASE `2b64c3ce0dadd0e9831d21d52c45bc96037f793b` 新建并切换 `codex-performance-followup`。允许本地分项提交，不创建额外 worktree；**不合并、不推送、不安装、不发布、不改版本**。

- **A 思考标题：PASS。** 仅补 removal-batch 的 disconnected 登记清理；不改变正文动画。
- **C 长笔迹：PASS（本计划预算与兼容回归）。** 仅对私有活动 gesture 做增量坐标序列化、固定 prefix snapshot；静态公开 mutable mark 不缓存。
- **B 摘要：诊断/合同 PASS，产品 fast path HOLD。** 当前 target 的公开 provider/provenance 门禁仍不足，`src/session-summary.js` 未改。
- **D 原生导航：诊断/合同 PASS，产品过滤 HOLD。** 位置变化不等于尺寸变化，尚无足够 geometry-inert/真实侧栏 trace 证据，`src/chrome.js` 未改。
- 新鲜集成 **build 成功；npm test 715 pass / 0 fail / 0 skip；独立 runner 测试 1/0/0**。四个 integrated 工作量各五次全部完成，确定性预算通过。
- 分项独立审查与最终全分支独立审查均已完成：**代码/合同 spec PASS、quality PASS；独立证据/范围 spec PASS、quality PASS；Critical 0 / Important 0 / Minor 0**。原三项 Minor 已处理并复核；此结论允许交接，不代表合并或发布授权。

规格/子计划中“仅生成文档、实施需后续授权”是编写阶段的历史状态，由本次明确执行授权取代，但**不解除任何技术 HOLD**。E1–E4、代码分块、压缩、共享缓存、虚拟化、CSS/动画改写及其他 HOLD 不在本次实施中。

入口：[总索引](2026-12-13-codex-performance-followup-index.md)；决策：[摘要](../specs/2026-12-13-codex-summary-contract-decision.md)、[导航](../specs/2026-12-13-codex-native-nav-observation-decision.md)。

## 基线、候选与环境

| 项目 | 实际记录 |
|---|---|
| 产品 BASE | `2b64c3ce0dadd0e9831d21d52c45bc96037f793b`，v0.5.17 |
| 测试/测量候选 | `b3751b5c8833d11ea45116bf4211a424051eb703`；其后仅允许归档/审查结果的文档提交，不把文档 HEAD 冒称另一次全量运行 |
| 实施分支 | `codex-performance-followup`，当前 checkout 保留 |
| Node / npm | v24.19.0 / 11.17.0 |
| Chrome | 158.0.8127.109，`C:\Program Files\Google\Chrome\Application\chrome.exe` |
| Playwright | `D:\Develop\playwright-mcp\node_modules\playwright`，使用现有依赖，未 install |
| 安装 ASAR | `D:\Program Files\DeepSeekHarness\resources\app.asar`，209,083,007 bytes；相关 package/runtime 0.2.2-rc.5 |
| ASAR SHA-256 | `83056cd15d2bd3d42c076362dfb07d2c4b920d579f1c374680dd34bbf2a2877d`，最终重新读取仍与基线一致 |
| 最终生成 bundle | `lib/client.js`，1,061,489 bytes；SHA-256 `147aacd9c0641b60750317242dfed0703d3f33f7372a54799564524ee8bdb5c6` |
| 证据目录 | `.investigation/perf-followup/`；任务 brief/report/review/逐项日志在 `sdd/`，不进入产品包 |

`86f8908` 保存此前九份审计/规格/计划文档；只去掉原审计末尾一个多余空行通过 whitespace check，无产品改动。`8d649dd` 记录授权与基线。基线 build 与 BASE bundle 一致；新鲜全量 baseline **698/0/0**，381,436.4123ms。最终 **715/0/0**，365,713.2836ms；测试总数增加17，不以总套件耗时差宣称性能提升。

基线日志 `baseline-{build,suite}.log`、身份 `baseline-environment.json`；最终日志 `final-{build,suite,runner-test}.log`、身份/哈希 `final-environment.json`、范围检查 `final-invariants.log`。npm 已有 `unsafe-perm`、`es5-ext`、`config` unknown-user-config 警告及 CRLF 提示，未修改 npmrc/profile 消除警告；它们与退出码/pass/fail/skip 分开记录。

## 实际集成命令与结果

每个执行 shell 重设完整环境（`env.sh` 还设置 `CODEX_PLAYWRIGHT_MODULE`，不修改用户配置）：

```bash
set -euo pipefail
source .investigation/perf-followup/env.sh
npm run build
npm test
node --test scripts/test-runtime-benchmark.mjs
node scripts/bench-runtime-performance.mjs body .investigation/perf-followup/body-integrated.json
node scripts/bench-runtime-performance.mjs summary .investigation/perf-followup/summary-integrated.json
node scripts/bench-runtime-performance.mjs strokes .investigation/perf-followup/strokes-integrated.json
node scripts/bench-runtime-performance.mjs nav .investigation/perf-followup/nav-integrated.json
git diff --check
```

实际输出均单独留存，捕获管道使用 pipefail。完整 `npm test` 在 Task0 与最终集成各执行一次；中间仅跑指定 focused/相关套件。最终 build 后 source/lib 对候选 HEAD diff 空；四次 integrated runner 后 source/lib/scripts 仍对候选 diff 空。独立统计测试为 **1/0/0**（140.2442ms），未为它改 package.json 的 npm script。

`verify-integrated.mjs` 对12份 JSON / 60 trials 检查有限 elapsed、median/nearest-rank p95、A/C 预算、B/D 保存计数和20次 integrated 的共同 revision/bundle hash；`integrated-validation.json` / `.log` 记录 **PASS**。该工具是本地证据核验脚本，不是产品 runtime 或新的 npm 依赖。

## 工作包、红绿与独立审查

下表数字为 pass/fail/skip；完整命令及细节以对应 `sdd/task-*-report.md` 和日志为准。

| 任务 | 本地提交 / 变更 | 实际验证 | 独立审查 |
|---|---|---|---|
| 共用 runner | `1e05bc8`，显式运行的开发工具 | 缺模块 `ERR_MODULE_NOT_FOUND` RED → 统计 1/0/0；真实无匹配诊断拒绝且不落 JSON | spec/quality PASS |
| A1 | `e81fb21`，VM 生命周期 fixture/workload | characterization 1/0/0；既有 bus/单 observer 2/0/0；before 五次 | PASS/PASS |
| A2 | `9d27acf`，body callback、回归、build bundle | detached ancestor 登记实际1预期0 RED → focused 5/0/0；after 五次 retained=0 | PASS/PASS |
| A3 | 无源修改 | 安装 Host 源码五文件 29/0/0（27,668.8102ms）；bundle reasoning 1/0/0（6,059.9647ms） | A2 review 同时核验所留证据 |
| B1 | `fb76c2c`，root/node-only 配对 fixture | 精确两项 2/0/0；before 五次线性扫描 | PASS/PASS |
| B2 | `c9b64a5`，降级/结构/订阅合同 | focused 4/0/0；兼容 11/0/0 | PASS，原 Minor 已由收尾提交解决 |
| B3 | `b3e6e1f`，公开来源 HOLD 文档 | 安装 ASAR identity/member hash/anchor 核验；after 五次 counts 不变 | PASS，原措辞 Minor 已解决 |
| C1 | `4ebb7b5`，VM opt-in 点/数组计数 | 原画笔+workload 2/0/0；before 五次 | PASS/PASS |
| C2 | `09d8dd7`，两内部 helper、VM 导出/测试、build | 缺 helper `ReferenceError` RED（0/1/0，非语法错误）→ 图片单元 32/0/0 | PASS/PASS |
| C3 | `509ee77`，私有活动 gesture 接入、build | 旧 Viewer 历史复制 `501500 !== 0` RED → 图片单元 33/0/0；after 五次 | PASS/PASS |
| C4 | `e21d19e`，三项 snapshot/mutable/export 边界 | characterization 3/0/0；build、图片 unit/host/integration 三文件 113/0/0 | PASS/PASS |
| D1 | `0006d1a`，Chrome observer/workload fixture | build；真实浏览器 1/0/0；before 五次 | PASS/PASS |
| D2 | `1b3d0e0`，位置/排队清理合同 | 真实 Chrome 3/0/0；navigation/sidebar 89/0/0；client pattern 5/0/0 | PASS/PASS；漏跑 build 已实际补齐 |
| D3 | `51daec2`，过滤 HOLD 文档 | after 五次；chrome source 对产品 BASE/工作区 diff 空 | PASS/PASS |
| Minor 收尾 | `b3751b5`，只改测试/摘要决策措辞 | 再订阅时 relevant keyed 源确实恢复、无关/已移除源仍0；focused 4/0/0、兼容 11/0/0 | `review-minors.md` PASS/PASS，无 finding |

B1/B2/C4/D1/D2 是现状或既有候选的 characterization，合法地直接 GREEN，不强造 RED。`task-B1-red.log` 名称误导，实际是单测试 GREEN；一次试改 expectation 因 Windows Python GBK 解码失败未改文件，**不算 RED**。lead 后以精确两项命令留 `task-B1-lead-green.log`（2/0/0），独立审查已确认。runner 的无匹配实际表现为 Node24 文件级 pass 后缺失有限 diagnostic 被拒绝，未声称进了另一个未发生的失败分支。

原 Minor 处置：B2 再订阅覆盖、B3 baseline 范围措辞由 `b3751b5` 修复并独立双 PASS；D2 漏 build 由 lead 实际执行补齐（`task-D2-lead-build.log`），src/lib 与 HEAD 仍相同，review-D2 已确认 resolved、不是豁免。汇总 `sdd/final-minor-triage.md`，供最终全分支审查重新裁决。

## 性能比较：counts 是 gate，计时仅诊断

四组均保存 **before / 子模块 after / integrated 各五次原始 JSON**，旧文件不覆盖。文件为 `{body,summary,strokes,nav}-{before,after,integrated}.json`。下表计时单位 ms，p95 采用 nearest-rank；五样本 p95 与 max 相同。

| 工作量 | 阶段 | median | p95 / max | JSON revision | bundle |
|---|---|---:|---:|---|---|
| A body | before | 2.5783 | 3.3539 | `1e05bc8` | H0 |
| A body | after | 2.0607 | 3.3299 | `e81fb21` | HA |
| A body | integrated | 2.0452 | 2.4275 | `b3751b5` | HAC |
| B summary | before | 45.3920 | 46.9863 | `9d27acf` | HA |
| B summary | after | 44.4880 | 47.9162 | `c9b64a5` | HA |
| B summary | integrated | 45.5345 | 46.1250 | `b3751b5` | HAC |
| C strokes | before | 1671.6400 | 1968.6384 | `b3e6e1f` | HA |
| C strokes | after | 301.9097 | 304.5641 | `09d8dd7` | HC2 |
| C strokes | integrated | 315.9110 | 328.1225 | `b3751b5` | HAC |
| D nav | before | 599.9000 | 600.1000 | `e21d19e` | HAC |
| D nav | after | 599.9000 | 600.0000 | `1b3d0e0` | HAC |
| D nav | integrated | 600.1000 | 601.8000 | `b3751b5` | HAC |

SHA-256：

- H0：`789f8af9e97b9e726c399fe35596d3d6df125f3a04ff348261929c44c21754fd`
- HA：`96ad86e679f2276237596fb2ff1a18e523f253f20c01a6396b34e0e55a5ba6e1`
- HC2：`db128ce8a89b2ffc2cdc997a25df601aba1a1d89f98c0943f675e9c5fc8bca5a`
- HAC：`147aacd9c0641b60750317242dfed0703d3f33f7372a54799564524ee8bdb5c6`

**换行表示限定：**HAC是实际本地build/测量产物的raw字节hash（1,061,489 bytes，含1,955处CRLF），不是Git归一化blob的字节hash。LF归一化后为1,059,534 bytes、SHA-256 `1541700d37b665dc1af9d7c79b33ae3f18ec62e8a3cef3a2a80260f141dc5899`，与候选Git blob逐字节相同。`final-bundle-newlines.json` 和两独立审查确认此表示差异，无额外生成代码；不为统一hash擅改配置或历史证据。

**Provenance 限定：**子任务常在代码/测试尚未提交时测量，revision 是当时 parent，不是把 parent 原代码当候选。A after 记录 parent `e81fb21`，HA 标识已 build 的 A2 候选。C after 按子计划顺序在 build 前跑 **source VM**，revision 是 C2 `09d8dd7`，bundle hash HC2 也是 C2产物，不能冒称 C3 bundle 性能。C3 随后 build；最终20次 integrated 全在重新 build 后记录同一候选 `b3751b5…` / HAC，补齐一致 provenance。各任务报告保留完整 SHA/执行顺序，不改写历史 JSON。

### A：登记释放，而非 heap/FPS 保证

1000 tokens 的所有阶段 `tokenScans=0`；removed-ancestor 后 retained 登记从 **1 → 0 → 0**（before/after/integrated）。仅存在 element removal 的批次做一次 disconnected Set sweep；Text-only removal、token 更新不扫，connected move 保留。候选处理、label/ARIA 还原、resume/dispose 原逻辑保留。VM owner fixture 不等于真实 DOM/heap；A3另以真实 Host 组件和合成流验证，无真实模型请求。

### B：root 线性成本未变，优化仍 HOLD

每次均5000 nodes / 300 turns / 200 root publications，`nodeGet=1000000`、`nodeSource=666600`、`nodeValues=0`、`turnGet=0`、`turnValues=200`、`turnSource=60000`、`notifications=0`。配对测试另证 assistant-node-only 能力读取0、相关 node-only 更新200次读取，不把 node-only 收益错算成 root fast path。Node/Turn 同引用能力降级、fallback、结构增删及 unsubscribe/re-subscribe/dispose 合同均保留。

公开 keyed-source 稳定合同不等于当前 target 的 provider 身份；Definition 无 owner/capability，Host graph `module.release` 不是 Definition owner；官方包存在/version/internal builder/duck typing 不能放行。决策记录实际 installed members 的 hashes/anchors，不提交官方源码副本。解锁必须有公开的当前 target 来源/能力保证或另行设计，不能以耗时自然波动称优化收益。

### C：私有活动 gesture 不再每 move 扫全历史

下表为 `(copied, mapped, coordinateReads)`；after 与 integrated 五次各自一致：

| moves | before during | before up 后 | after/integrated during | after/integrated up 后 |
|---:|---|---|---|---|
| 1000 | `(501500,501501,1003002)` | `(501500,502502,1005004)` | `(0,0,2002)` | `(0,0,4004)` |
| 2000 | `(2003000,2003001,4006002)` | `(2003000,2005002,4010004)` | `(0,0,4002)` | `(0,0,8004)` |

新增 snapshot 固定 count，旧渲染前缀不被 pending 私有 append 偷改；最终 copy 数组/点对象独立。WeakMap 每 points identity 只保留最近尺寸/prefix，倒退或换尺寸重建。只对私有 append-only gesture 使用；公开 marks 的 identity/length 不足以保证不可变，仍走原序列化。down/move 每事件 setDrawing 节奏、drawingRef 同步、capture、shape、up不补采样、cancel丢弃、持久化/schema均保持原状。零 copied/mapped 是 instrumentation 预算，不代表无最终逐点复制；up 的线性 copy 已计入 coordinateReads。

这些 elapsed 包含 Node VM/UI-stub 事件，不是浏览器帧、SVG/layout CPU或字符串底层分配复杂度保证。C4 三个图片文件 **113/0/0** 实际含 installed SDK 和 Mini/stubs，**没有启动 Chrome**。新 Canvas oracle比较调用次序/坐标，不等于 raster像素；不能据此宣称真实 React batching/effect/unmount 或 FPS 已验证。完整套件另外包含既有 Chrome 图片视窗/zoom/pan/focus 回归，但不把它们外推成新的 stroke pending/effect 边界证明。

### D：合帧已存在，过滤不放行

所有保存 trials 的 burst1000 观测 `(syncs,geometryReads,styleWrites)=(1,1,4)`，per-frame30 观测 `(15,15,60)`。不把精确15推广成固定生产调度次数；关键合同是正数 sync、1 rect read / sync、4定位变量写 / sync。elapsed 含等待 RAF 的 wall time，非 script/layout CPU，也不因自然变化称提速。

真实 Chrome 新测：同尺寸 anchor因其他文字换行只改top，nav仍匹配、focus/scroll不变；排队mutation后unmount还原原attributes和四CSS变量值/priority，后续sync/read/write皆0。fixture只包装具体host/anchor/nav对象，使用原rect reader为 oracle，不全局patch，**未加载插件CSS**。nav替换、aria-label、rail等支持表部分仅源码/既有adapter回归，不冒称全部新live-hook自动化。解锁需精确record/scope的geometry-inert证据、位置/替换兜底、真实长侧栏script/style/layout trace；不加第二份导航真相或新observer。

## 不变约束与实际回归范围

最终重新计算基线64个受保护文件：**62个字节相同，仅允许的 `src/body.js` / `src/image-annotations.js` 改动**；ASAR重新读取得到相同hash。`check-protected.mjs` 的 protected diff allowlist只有这两个源文件。

```bash
BASE=2b64c3ce0dadd0e9831d21d52c45bc96037f793b
git diff --exit-code "$BASE" -- 'src/*.css' 'assets/*.css' locale package.json package-lock.json cordis.patch.yml skin.json
node .investigation/perf-followup/check-protected.mjs
git diff --check
```

上述禁改范围 diff 空；runtime依赖、版本、manifest、所有CSS/locale、`src/chrome.js`、`src/session-summary.js`不变。产品差异未改CSS文本、keyframes/transition/时长/easing/reduced-motion、可见DOM顺序/class/文案/ARIA、快捷键、Host动作参数/顺序。`lib/client.js` 仅由 build生成，未手改；新增测试fixture中的隔离style和VM instrumentation不进入产品。

**不是仅靠 CSS diff 空宣称UI通过。** 最终 `final-suite.log` 包含真实浏览器/Host与既有单元合同，例如：

- 正文流式 reveal/clip、长队列、scroll/ResizeObserver、reasoning/markdown/work-step、message-fold；A3还额外验证源码与生成bundle入口。
- summary live Forge一次follow、不走localDiff、关闭/切换/结束清理stale diff；native路径/动作、focus/tab/Escape与cramped viewport。
- 原生导航位置变化、排队RAF清理；sidebar label/status/grouped/pins；单 MutationBus/body observer与hidden/resume原回归。
- Chrome window detail/frame/scroll/焦点、image window geometry/zoom/pan，真实native lightbox边界；图片单元/SDK/Mini集成的保存成功关闭、失败保草稿、undo/redo、shape/eraser/select、重开、附件carrier/upload/export、keyed通知等。

覆盖性质以各fixture为准；测试替身验证Hostcall次数/参数/错误路径，不是访问生产会话。未执行 DSH/profile/安装包写入、真实Host业务动作或网络会话；ASAR字节一致另有哈希，不把它夸称整个外部profile逐文件审计。没有新增运行时依赖/用户可见状态/全局React、timer、rAF、observer patch。真实生产长会话heap/trace与完整像素/FPS采样不在本次证据中。

## 回退点与未决条件

**仅记录，不执行自动 revert 或破坏性清理。** 后续若用户要求回退，用下列精确提交按依赖处理、检查diff、重新build和相关/完整回归；不能通配revert或删除用户文件。

| 工作包 | 产品回退点 / 相关提交 |
|---|---|
| A | 产品/回归 `9d27acf7bd5ea786dda4e08c57e7e4e97cf315d7`；测量fixture `e81fb21f92ed2bef6f1dd5c62adf7124ed105784` 独立 |
| C | 先处理接入 `509ee7755dfa640c4780eb59f358bb342c66170a`，再按需处理helper `09d8dd75639fefc1c5951873970620b97b03b05f`；C4 `e21d19e73c257ccf487908153c6d521e9d92bc53` 依赖helper，不能机械留着依赖测试撤helper |
| B | 无产品优化可回退；测试 `fb76c2c` / `c9b64a5`，决策 `b3e6e1f`；仍HOLD |
| D | 无产品过滤可回退；测试 `0006d1a` / `1b3d0e0`，决策 `51daec2`；仍HOLD |
| 工具/收尾 | `1e05bc8` runner、`b3751b5`测试/措辞，均无runtime独立行为 |

B/D的解锁条件见对应决策。C静态mark缓存、React pending边界修正、E1–E4、分块/压缩等不得借本次结果顺带实施。分支保留待用户下一步决定，没有merge/PR/push/install/publish授权。

## 证据归档与最终独立审查

原始证据保留在 `.investigation/perf-followup/`，含12份原始JSON、baseline/final身份与日志、每task的完整命令/report、review包/报告和Minor汇总；外部ASAR/官方源码/profile/真实会话数据不纳入归档。交付时提供独立zip及其文件清单/哈希，便于在本地 `.investigation` 不被Git跟踪的情况下复核。

最终全分支审查针对 immutable `2b64c3ce0dadd0e9831d21d52c45bc96037f793b` → `6322333d1d03e5ceb8398321b5135bd713f2b7af`（17项提交、完整review包4264行/294461bytes）。代码/合同审查 `sdd/review-final.md`：**spec PASS / quality PASS，C0/I0/M0**；独立证据/范围审查 `sdd/review-final-evidence.md`：**spec PASS / quality PASS，C0/I0/M0**。两者分别读取相关owner/新增测试、预算、12份JSON/60trials及保存日志；未重跑build/tests，未改tracked/index/HEAD，未用分项PASS替代全分支检查。

原B2/B3/D2 Minor已由最终审查独立确认 resolved、非豁免。C的Mini/SDK、Canvas调用与真实React/像素差距，A的VM登记与heap差距，D隔离CSS/支持表与真实侧栏trace差距均作为明确边界保留，无具体未满足的本次授权合同被发现。HOLD不解除。此后只有本文件的最终审查/换行表示说明文档更新；source/lib/scripts继续与已测候选相同，不伪称又跑了一次全量。

归档输出目录为 `.investigation/perf-followup-deliverables/`；zip采用最终文档HEAD短SHA命名，内含 `MANIFEST.json`（逐文件size/SHA-256）并附外部`.sha256`。`archive-evidence.py`只读取有界证据/文档和开发复现脚本，使用exclusive创建，完成后检查ZIP CRC、成员集合与全部manifest哈希。最终实际路径/hash由脚本输出及交接消息给出，不把未来文件/循环自hash写成已发生的结果。保留分支等待用户下一步决定，**不合并、不推送、不安装、不发布**。
